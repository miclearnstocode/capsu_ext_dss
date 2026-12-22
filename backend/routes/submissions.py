from datetime import date
from decimal import Decimal, InvalidOperation
import os
import re
from urllib.parse import urlsplit

from flask import Blueprint, abort, g, jsonify, request
from werkzeug.utils import secure_filename

from backend.auth import account_display_name, authenticated
from backend.db import db
from backend.drive import REFERENCE_PREFIX, trash_attachment, upload_attachments
from backend.routes.lookups import campus_column, quarter_options


blueprint = Blueprint("submissions", __name__)


def field(name, kind, *, required=False, nullable=True, max_length=None,
          choices=None, default=None, precision=None, scale=None):
    result = {
        "name": name,
        "kind": kind,
        "required": required,
        "nullable": nullable,
    }
    if max_length is not None:
        result["max_length"] = max_length
    if choices is not None:
        result["choices"] = choices
    if default is not None:
        result["default"] = default
    if precision is not None:
        result["precision"] = precision
        result["scale"] = scale
    return result


def text(name, max_length, *, required=False):
    return field(name, "text", required=required, nullable=not required, max_length=max_length)

def url_field(name, max_length, *, required=False):
    return field(name, "url", required=required, nullable=not required, max_length=max_length)


def textarea(name, *, required=False):
    return field(name, "textarea", required=required, nullable=not required)


def date_field(name):
    return field(name, "date")


def count(name, default=0):
    return field(name, "integer", nullable=False, default=default, precision=10, scale=0)


def decimal_field(name, precision, scale, *, default=None):
    return field(
        name, "decimal", nullable=default is None, default=default,
        precision=precision, scale=scale,
    )


def checkbox(name):
    return field(name, "checkbox", nullable=False, default=False)


def enum_field(name, choices):
    return field(name, "select", choices=choices)


FORM_FIELDS = {
    "adopters_engaged": [
        text("adopter_name", 255, required=True),
        text("training_name", 255),
        date_field("training_date"),
        text("is_profitable_enterprise", 255),
        decimal_field("net_income", 15, 2),
    ],
    "advisory_services": [
        text("title", 255, required=True),
        text("venue", 255),
        date_field("service_date"),
        count("clients_served"),
        count("clients_surveyed"),
        *(count(f"advisory_rating_{rating}") for rating in range(1, 6)),
        *(count(f"timeliness_rating_{rating}") for rating in range(1, 6)),
        textarea("remarks"),
        textarea("support_docs"),
    ],
    "awards_recognitions": [
        text("presenter_name", 255, required=True),
        textarea("authors"),
        text("event_title", 500, required=True),
        text("awarding_body", 255),
        date_field("award_date"),
        text("place", 255),
        text("award_title", 500, required=True),
        enum_field("scope", ["Local", "Regional", "National", "International"]),
        url_field("support_link", 2048),
    ],
    "extension_programs": [
        text("program_name", 255, required=True),
        date_field("date_started"),
        textarea("description"),
        enum_field("status", ["New", "Ongoing", "Completed"]),
        date_field("date_ended"),
    ],
    "extension_projects": [
        text("mandated_priority_program", 255),
        text("project_name", 255, required=True),
        textarea("partner_agencies"),
        count("num_partner_agencies"),
        enum_field("scope", ["International", "National", "Regional", "Local"]),
        date_field("start_date"),
        enum_field("status", ["New", "Ongoing", "Completed"]),
        date_field("date_ended"),
    ],
    "extension_publications": [
        text("title", 500, required=True),
        textarea("authors", required=True),
        checkbox("is_utilized"),
        checkbox("is_published"),
        date_field("date_published"),
    ],
    "faculty_involvement": [
        text("faculty_name", 255, required=True),
        text("department", 255),
        textarea("competency"),
        textarea("competency_area_level"),
        decimal_field("extension_hours", 6, 2, default=0),
    ],
    "seminars_attended": [
        text("title", 500, required=True),
        text("training_type", 100),
        textarea("participants"),
        date_field("date_attended"),
        text("place", 255),
    ],
    "student_involvement": [
        text("student_name", 255, required=True),
        text("department", 255),
        textarea("expertise_skill"),
        decimal_field("extension_hours", 6, 2, default=0),
    ],
    "trainings": [
        text("title", 255, required=True),
        text("venue", 255),
        date_field("date_from"),
        date_field("date_to"),
        decimal_field("duration", 3, 2),
        count("persons_trained"),
        decimal_field("persons_trained_weighted", 10, 2),
        count("trainees_surveyed"),
        *(count(f"course_rating_{rating}") for rating in range(1, 6)),
        *(count(f"timeliness_rating_{rating}") for rating in range(1, 6)),
        textarea("remarks"),
        textarea("support_docs"),
    ],
    "viable_demo_projects": [
        text("demo_project_name", 255, required=True),
        decimal_field("annual_roi", 8, 2),
        decimal_field("irr", 8, 2),
    ],
}

TABLE_FIELDS = {
    table: [
        field("quarter_id", "integer", required=True, nullable=False),
        *fields,
        *([] if table in {"adopters_engaged", "student_involvement", "viable_demo_projects"} else [field("attachment", "file")]),
    ]
    for table, fields in FORM_FIELDS.items()
}
EDITABLE_FIELDS = {
    table: {item["name"]: item for item in fields}
    for table, fields in TABLE_FIELDS.items()
}
REVIEW_DECISIONS = ("Hold", "Accepted", "Rejected")
DECISIONS = ("Pending", *REVIEW_DECISIONS)
EDITABLE_DECISIONS = ("Pending", "Hold", "Rejected")
MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024
ADVISORY_SUPPORT_TYPES = (
    "TNA/Request",
    "Program",
    "Pictures",
    "Certificate",
    "Attendance Sheet",
    "Evaluation",
    "Other",
)
EXTENSION_PROGRAM_ATTACHMENT_TYPES = ("MOA", "Board Resolution")
TRAINING_SUPPORT_TYPES = (
    "TNA/FGD/Brainstorming Request",
    "Program",
    "Pictures",
    "Certificate",
    "Attendance Sheet",
    "Evaluation",
)
ATTACHMENT_DOCUMENT_TYPES = {
    "advisory_services": ADVISORY_SUPPORT_TYPES,
    "extension_programs": EXTENSION_PROGRAM_ATTACHMENT_TYPES,
    "trainings": TRAINING_SUPPORT_TYPES,
}
ATTACHMENT_FOLDERS = {
    "adopters_engaged": ("Adopters", "adopter_name"),
    "advisory_services": ("Advisory", "title"),
    "awards_recognitions": ("Awards", "award_title"),
    "extension_programs": ("List of Extension Program", "program_name"),
    "extension_projects": ("Linkages", "project_name"),
    "extension_publications": ("IEC Materials", "title"),
    "faculty_involvement": ("Faculty Involvement", "faculty_name"),
    "seminars_attended": ("Training & Seminars", "title"),
    "student_involvement": ("Students Involvement", "student_name"),
    "trainings": ("Data on Trainings/ Extension", "title"),
    "viable_demo_projects": ("Viable Demo Project", "demo_project_name"),
}


PRIMARY_DRIVE_METADATA_TABLES = {
    "advisory_services",
    "awards_recognitions",
    "extension_programs",
    "extension_projects",
    "extension_publications",
    "faculty_involvement",
    "seminars_attended",
    "trainings",
}


def get_table(table_name):
    if table_name not in TABLE_FIELDS:
        abort(404, "Unknown submission table.")
    return table_name


def clean_payload(data, table_name, *, require_fields):
    if not isinstance(data, dict):
        abort(400, "Provide submission fields as a JSON object.")

    definitions = EDITABLE_FIELDS[table_name]
    unknown = set(data) - set(definitions)
    if unknown:
        abort(400, f"Unknown field: {sorted(unknown)[0]}.")

    cleaned = {}
    for item in TABLE_FIELDS[table_name]:
        if item["kind"] == "file":
            continue
        name = item["name"]
        if name not in data:
            if require_fields and item["required"]:
                abort(400, f"Enter {name}.")
            continue

        value = data[name]
        if value is None or value == "":
            if item["required"]:
                abort(400, f"Enter {name}.")
            if item["nullable"]:
                cleaned[name] = None
                continue
            if "default" in item:
                cleaned[name] = item["default"]
                continue

        if item["kind"] in ("text", "textarea"):
            if not isinstance(value, str):
                abort(400, f"Enter valid text for {name}.")
            value = value.strip()
            if item["required"] and not value:
                abort(400, f"Enter {name}.")
            if item["nullable"] and not value:
                value = None
            elif "max_length" in item and len(value) > item["max_length"]:
                abort(400, f"{name} must be {item['max_length']} characters or fewer.")
            elif item["kind"] == "textarea" and len(value.encode("utf-8")) > 65535:
                abort(400, f"{name} is too long.")
        elif item["kind"] == "url":
            if not isinstance(value, str):
                abort(400, f"Enter a valid link for {name}.")
            value = value.strip()
            try:
                parsed = urlsplit(value)
                parsed.port
            except ValueError:
                abort(400, f"Enter a valid HTTP or HTTPS link for {name}.")
            if (
                len(value) > item["max_length"]
                or any(char.isspace() for char in value)
                or parsed.scheme not in ("http", "https")
                or not parsed.hostname
                or parsed.username
                or parsed.password
            ):
                abort(400, f"Enter a valid HTTP or HTTPS link for {name}.")
        elif item["kind"] == "select":
            if value not in item["choices"]:
                abort(400, f"Choose a valid value for {name}.")
        elif item["kind"] == "date":
            if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
                abort(400, f"Enter a valid date for {name}.")
            try:
                date.fromisoformat(value)
            except ValueError:
                abort(400, f"Enter a valid date for {name}.")
        elif item["kind"] == "checkbox":
            if value in (True, 1, "1", "true"):
                value = 1
            elif value in (False, 0, "0", "false"):
                value = 0
            else:
                abort(400, f"Choose a valid value for {name}.")
        elif item["kind"] in ("integer", "decimal"):
            try:
                number = Decimal(str(value))
            except (InvalidOperation, ValueError):
                abort(400, f"Enter a valid number for {name}.")
            if not number.is_finite():
                abort(400, f"Enter a valid number for {name}.")
            if item["kind"] == "integer":
                if number != number.to_integral_value():
                    abort(400, f"Enter a whole number for {name}.")
                if number < 0 or number > 2147483647:
                    abort(400, f"Enter a valid whole number for {name}.")
                value = int(number)
            else:
                if number < 0:
                    abort(400, f"Enter a non-negative number for {name}.")
                scale = item["scale"]
                precision = item["precision"]
                parts = number.as_tuple()
                integer_digits = max(len(parts.digits) + parts.exponent, 0)
                fractional_digits = max(-parts.exponent, 0)
                if fractional_digits > scale or integer_digits > precision - scale:
                    abort(400, f"Enter a number with at most {precision - scale} integer and {scale} decimal digits for {name}.")
                value = number
        cleaned[name] = value
    return cleaned


def validate_quarter(cursor, quarter_id):
    if quarter_id is None:
        abort(400, "Choose a reporting quarter.")
    cursor.execute("SELECT * FROM quarter WHERE id = %s", (quarter_id,))
    quarter = cursor.fetchone()
    if quarter is None:
        abort(400, "Choose a valid reporting quarter.")
    return quarter


def submission_payload(table_name):
    if request.mimetype != "multipart/form-data":
        return request.get_json(silent=True), []
    # Allow space for the multipart headers and form fields above the attachment size limit.
    request.max_content_length = MAX_ATTACHMENT_BYTES + 1024 * 1024
    uploads = []
    if request.files and not any(
        item["kind"] == "file" for item in TABLE_FIELDS[table_name]
    ):
        abort(400, "Attachments are not supported for this submission type.")
    total_size = 0
    targets = set()
    attachment_index = 0
    data = request.form.to_dict()
    for field_name, upload in request.files.items(multi=True):
        if field_name == "attachment":
            target = None
            metadata_key = f"attachment_document_type_{attachment_index}"
            attachment_index += 1
        else:
            match = re.fullmatch(r"replace_attachment_(legacy|[1-9][0-9]{0,19})", field_name)
            if not match:
                abort(400, "Choose a valid attachment to replace.")
            value = match.group(1)
            target = value if value == "legacy" else int(value)
            if target in targets or (isinstance(target, int) and target > 2**64 - 1):
                abort(400, "Choose one replacement file per saved attachment.")
            targets.add(target)
            metadata_key = f"replace_attachment_document_type_{target}"

        document_type = data.pop(metadata_key, None)
        if not upload.filename:
            continue
        if table_name == "awards_recognitions":
            abort(400, "Provide a support link instead of uploading an attachment.")
        allowed_types = ATTACHMENT_DOCUMENT_TYPES.get(table_name)
        if allowed_types and document_type not in allowed_types:
            abort(400, "Choose a document type for each PDF.")
        if not allowed_types and document_type is not None:
            abort(400, "Document types are not supported for this submission type.")
        filename = secure_filename(upload.filename)
        if not filename:
            abort(400, "Choose a file with a valid name.")
        if table_name != "extension_publications":
            if not filename.lower().endswith(".pdf") or upload.stream.read(5) != b"%PDF-":
                abort(400, "Choose valid PDF attachments.")
            filename = f"{filename[:-4][:176]}.pdf"
        elif len(filename) > 255:
            stem, extension = os.path.splitext(filename)
            filename = f"{stem[:max(1, 255 - len(extension))]}{extension[:254]}"
        total_size += upload.stream.seek(0, 2)
        if total_size > MAX_ATTACHMENT_BYTES:
            abort(413, "Selected attachments must be 20 MB or smaller in total.")
        upload.stream.seek(0)
        uploads.append((target, upload.stream, filename, document_type))
    return data, uploads


def save_attachments(cursor, uploads, table_name, submission_id, submission, quarter, uploaded_refs):
    column = campus_column(cursor)
    cursor.execute(f"SELECT {column} AS campus FROM campus WHERE id = %s", (g.user["campus_id"],))
    campus = cursor.fetchone()
    if not campus:
        abort(400, "Your account needs a campus assignment before you can upload attachments.")
    label = quarter["name"] if "name" in quarter else f'Q{quarter["quarter"]} {quarter["year"]}'
    form_name, title_field = ATTACHMENT_FOLDERS[table_name]
    title = re.sub(r"[/\\\x00-\x1f\x7f]+", " ", submission.get(title_field) or "")
    title = " ".join(title.split())[:120].rstrip() or "Submission"
    folder_name = f"{title} (#{submission_id})"
    submission_key = f"{table_name}:{submission_id}"
    folders = (campus["campus"], label, form_name)

    files = [(stream, f"{submission_id} - {name}") for _, stream, name, _ in uploads]
    for (target, _, name, document_type), reference in zip(uploads, upload_attachments(files, folders, folder_name, submission_key), strict=True):
        uploaded_refs.append(reference)
        drive_id = reference.removeprefix(REFERENCE_PREFIX)
        drive_url = f"https://drive.google.com/file/d/{drive_id}/view"
        if isinstance(target, int):
            cursor.execute(
                """UPDATE submission_attachments SET filename = %s, document_type = %s,
                       storage_reference = %s, drive_id = %s, drive_view_url = %s
                   WHERE submission_type = %s AND submission_id = %s AND id = %s""",
                (name, document_type, reference, drive_id, drive_url, table_name, submission_id, target),
            )
        else:
            cursor.execute(
                """INSERT INTO submission_attachments
                       (submission_type, submission_id, filename, document_type, storage_reference, drive_id, drive_view_url)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (table_name, submission_id, name, document_type, reference, drive_id, drive_url),
            )


def primary_drive_metadata(cursor, table_name, submission_id):
    cursor.execute(
        """SELECT drive_id, drive_view_url FROM submission_attachments
           WHERE submission_type = %s AND submission_id = %s AND drive_id IS NOT NULL
           ORDER BY id LIMIT 1""",
        (table_name, submission_id),
    )
    return cursor.fetchone() or {}


def submission_rows(cursor, table_name, status):
    filters = []
    values = []
    if g.user["role"] == "Evaluator":
        filters.append("user_id IN (SELECT id FROM tbl_users WHERE role = 'Staff')")
    elif g.user["role"] != "Admin":
        filters.append("user_id = %s")
        values.append(g.user["id"])
    if status:
        if status not in DECISIONS:
            abort(400, "Choose a valid decision status.")
        filters.append("decision_status = %s")
        values.append(status)
    where = f" WHERE {' AND '.join(filters)}" if filters else ""
    cursor.execute(
        f"SELECT * FROM `{table_name}`{where} ORDER BY submission_id DESC",
        values,
    )
    rows = cursor.fetchall()
    if not rows:
        return rows

    cursor.execute(
        f"""SELECT a.id, a.submission_id, a.filename AS name, a.document_type, a.drive_view_url
            FROM submission_attachments a
            JOIN `{table_name}` s ON s.submission_id = a.submission_id
            WHERE a.submission_type = %s{where.replace(" WHERE ", " AND ", 1)}
            ORDER BY a.id""",
        (table_name, *values),
    )
    files_by_submission = {}
    for file in cursor.fetchall():
        files_by_submission.setdefault(file.pop("submission_id"), []).append(file)

    for row in rows:
        files = files_by_submission.get(row["submission_id"], [])
        row["attachments"] = files
        row.pop("drive_id", None)
        reference = row.get("drive_view_url")
        if reference and any(file["drive_view_url"] == reference for file in files):
            row["drive_view_url"] = None
        elif reference and reference.startswith(REFERENCE_PREFIX):
            row["drive_view_url"] = "available"
    return rows


@blueprint.get("/submission-tables")
@authenticated
def submission_tables():
    return jsonify([
        {"name": name, "fields": fields}
        for name, fields in TABLE_FIELDS.items()
    ])


@blueprint.get("/submission-quarters")
@authenticated
def submission_quarters():
    with db().cursor() as cursor:
        cursor.execute("SELECT * FROM quarter")
        quarters = cursor.fetchall()
    if quarters and "name" not in quarters[0]:
        quarters.sort(key=lambda row: (row["year"], row["quarter"], row["id"]), reverse=True)
    else:
        quarters.sort(key=lambda row: row["id"])
    return jsonify([
        {"id": row["id"], "label": row["name"] if "name" in row else f'Q{row["quarter"]} {row["year"]}'}
        for row in quarters
    ])


def submission_status_counts(quarter, *, campus_only=False):
    with db().cursor() as cursor:
        quarters = quarter_options(cursor)
        quarter_ids = {str(item["id"]): item["id"] for item in quarters}
        clause, parameters = "", ()
        if quarter == "unassigned":
            clause = " AND s.quarter_id IS NULL"
        elif quarter:
            if quarter not in quarter_ids:
                abort(400, "Choose a valid reporting quarter.")
            clause, parameters = " AND s.quarter_id = %s", (quarter_ids[quarter],)

        scope = "u.campus_id = %s" if campus_only else "u.role = 'Staff'"
        query_parameters = (g.user["campus_id"], *parameters) if campus_only else parameters
        forms = []
        for table in TABLE_FIELDS:
            cursor.execute(
                f"""SELECT s.decision_status, COUNT(*) AS total
                    FROM `{table}` s JOIN tbl_users u ON u.id = s.user_id
                    WHERE {scope}{clause}
                    GROUP BY s.decision_status""",
                query_parameters,
            )
            counts = dict.fromkeys(DECISIONS, 0)
            counts.update({row["decision_status"]: row["total"] for row in cursor.fetchall()})
            forms.append({"form": table, "counts": counts})
    return quarters, forms


@blueprint.get("/submissions/review-queue")
@authenticated
def review_queue():
    if g.user["role"] != "Evaluator":
        abort(403, "Only evaluators can view the review queue.")
    quarters, forms = submission_status_counts(request.args.get("quarter", ""))
    return jsonify(
        quarters=quarters,
        forms=[form for form in forms if any(form["counts"].values())],
    )


@blueprint.get("/dashboard/submission-summary")
@authenticated
def dashboard_submission_summary():
    role = g.user["role"]
    if role not in ("Admin", "Staff", "Extension Chair", "Implementer"):
        abort(403, "This dashboard summary is not available for your role.")
    _, forms = submission_status_counts(request.args.get("quarter", ""), campus_only=role != "Admin")
    return jsonify(forms=forms)


@blueprint.get("/submissions")
@authenticated
def all_submissions():
    table_filter = request.args.get("table")
    status = request.args.get("decision_status")
    if table_filter:
        get_table(table_filter)
    if status and status not in DECISIONS:
        abort(400, "Choose a valid decision status.")

    tables = [table_filter] if table_filter else TABLE_FIELDS
    rows = []
    with db().cursor() as cursor:
        for table_name in tables:
            for row in submission_rows(cursor, table_name, status):
                rows.append({"submission_type": table_name, **row})
        if rows and g.user["role"] == "Evaluator":
            owner_ids = tuple(dict.fromkeys(row["user_id"] for row in rows))
            placeholders = ", ".join(["%s"] * len(owner_ids))
            cursor.execute(
                f"SELECT id, first_name, last_name FROM tbl_users WHERE id IN ({placeholders})",
                owner_ids,
            )
            names = {owner["id"]: account_display_name(owner) for owner in cursor.fetchall()}
            for row in rows:
                row["submitter_name"] = names.get(row["user_id"])
    rows.sort(key=lambda row: (row["submission_type"], -row["submission_id"]))
    return jsonify(rows)


@blueprint.get("/submissions/<table_name>")
@authenticated
def table_submissions(table_name):
    if g.user["role"] != "Staff":
        abort(403, "Only Staff users can access submission forms.")
    get_table(table_name)
    status = request.args.get("decision_status")
    with db().cursor() as cursor:
        return jsonify(submission_rows(cursor, table_name, status))


@blueprint.post("/submissions/<table_name>")
@authenticated
def create_submission(table_name):
    get_table(table_name)
    if g.user["role"] != "Staff":
        abort(403, "Only Staff users can create submissions.")
    data, uploads = submission_payload(table_name)
    if any(target is not None for target, _, _, _ in uploads):
        abort(400, "Save the submission before replacing attachments.")
    payload = clean_payload(data, table_name, require_fields=True)
    columns = ["user_id", *payload]
    values = [g.user["id"], *payload.values()]
    connection = db()
    uploaded_refs = []
    try:
        with connection.cursor() as cursor:
            quarter = validate_quarter(cursor, payload["quarter_id"])
            names = ", ".join(f"`{column}`" for column in columns)
            placeholders = ", ".join(["%s"] * len(columns))
            cursor.execute(
                f"INSERT INTO `{table_name}` ({names}) VALUES ({placeholders})",
                values,
            )
            submission_id = cursor.lastrowid
            if uploads:
                save_attachments(cursor, uploads, table_name, submission_id, payload, quarter, uploaded_refs)
                if table_name in PRIMARY_DRIVE_METADATA_TABLES:
                    primary = primary_drive_metadata(cursor, table_name, submission_id)
                    cursor.execute(
                        f"UPDATE `{table_name}` SET drive_id = %s, drive_view_url = %s WHERE submission_id = %s",
                        (primary["drive_id"], primary["drive_view_url"], submission_id),
                    )
            notify_evaluators(cursor, table_name, submission_id)
        connection.commit()
    except Exception:
        connection.rollback()
        for reference in uploaded_refs:
            trash_attachment(reference)
        raise
    return jsonify(submission_id=submission_id), 201


def notify_evaluators(cursor, table_name, submission_id):
    cursor.execute(
        """INSERT INTO submission_notifications
               (submission_type, submission_id, status, notified_to)
           SELECT %s, %s, 'Pending', id FROM tbl_users WHERE role = 'Evaluator' AND is_enabled = 1""",
        (table_name, submission_id),
    )


@blueprint.patch("/submissions/<table_name>/<int:submission_id>")
@authenticated
def update_submission(table_name, submission_id):
    get_table(table_name)
    if g.user["role"] != "Staff":
        abort(403, "Only Staff users can edit submissions.")
    data, uploads = submission_payload(table_name)
    payload = clean_payload(data, table_name, require_fields=False)
    targets = {target for target, _, _, _ in uploads if target is not None}
    replaced_refs = []
    if not payload and not uploads:
        abort(400, "Provide at least one field to update.")
    end_date_only = table_name == "extension_programs" and payload.keys() == {"date_ended"} and not uploads

    connection = db()
    uploaded_refs = []
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                f"SELECT * FROM `{table_name}` "
                "WHERE submission_id = %s FOR UPDATE",
                (submission_id,),
            )
            row = cursor.fetchone()
            if not row:
                abort(404)
            if row["user_id"] != g.user["id"]:
                abort(403)
            if row["decision_status"] not in EDITABLE_DECISIONS:
                abort(409, "Only Pending, On hold, or Rejected submissions can be edited.")
            resubmitting = row["decision_status"] != "Pending"
            if resubmitting:
                payload["decision_status"] = "Pending"
            quarter_id = payload.get("quarter_id", row["quarter_id"])
            if quarter_id != row["quarter_id"]:
                cursor.execute(
                    "SELECT 1 FROM submission_attachments WHERE submission_type = %s AND submission_id = %s LIMIT 1",
                    (table_name, submission_id),
                )
                if cursor.fetchone() or (row.get("drive_view_url") or "").startswith(REFERENCE_PREFIX):
                    abort(400, "The reporting quarter cannot change while Drive attachments are linked.")
            legacy_ref = row.get("drive_view_url")
            if targets or (uploads and legacy_ref):
                cursor.execute(
                    """SELECT id, storage_reference, drive_view_url FROM submission_attachments
                       WHERE submission_type = %s AND submission_id = %s""",
                    (table_name, submission_id),
                )
                files = cursor.fetchall()
                existing = {file["id"]: file["storage_reference"] for file in files}
                if legacy_ref and any(legacy_ref in (file["drive_view_url"], file["storage_reference"]) for file in files):
                    legacy_ref = None
                if legacy_ref:
                    existing["legacy"] = legacy_ref
                if targets - existing.keys():
                    abort(404, "An attachment selected for replacement was not found on this submission.")
                replaced_refs = [existing[target] for target in targets]
            if "quarter_id" in payload or uploads:
                quarter = validate_quarter(cursor, quarter_id)
            if uploads:
                save_attachments(cursor, uploads, table_name, submission_id, {**row, **payload}, quarter, uploaded_refs)
                if table_name in PRIMARY_DRIVE_METADATA_TABLES and (not legacy_ref or "legacy" in targets):
                    payload.update(primary_drive_metadata(cursor, table_name, submission_id))
            if payload:
                assignments = ", ".join(f"`{column}` = %s" for column in payload)
                cursor.execute(
                    f"UPDATE `{table_name}` SET {assignments} WHERE submission_id = %s",
                    (*payload.values(), submission_id),
                )
            if resubmitting or not end_date_only:
                cursor.execute(
                    "DELETE FROM submission_reviews WHERE submission_type = %s AND submission_id = %s",
                    (table_name, submission_id),
                )
            if resubmitting:
                notify_evaluators(cursor, table_name, submission_id)
        connection.commit()
    except Exception:
        connection.rollback()
        for reference in uploaded_refs:
            trash_attachment(reference)
        raise
    for reference in replaced_refs:
        trash_attachment(reference)
    return "", 204


@blueprint.delete("/submissions/<table_name>/<int:submission_id>")
@authenticated
def delete_submission(table_name, submission_id):
    get_table(table_name)
    if g.user["role"] != "Staff":
        abort(403, "Only Staff users can delete submissions.")
    connection = db()
    with connection.cursor() as cursor:
        cursor.execute(
            f"SELECT * FROM `{table_name}` "
            "WHERE submission_id = %s FOR UPDATE",
            (submission_id,),
        )
        row = cursor.fetchone()
        if not row:
            abort(404)
        if row["user_id"] != g.user["id"]:
            abort(403)
        if row["decision_status"] != "Pending":
            abort(409, "Only Pending submissions can be deleted.")
        cursor.execute(
            "DELETE FROM submission_reviews WHERE submission_type = %s AND submission_id = %s",
            (table_name, submission_id),
        )
        cursor.execute(
            "SELECT storage_reference FROM submission_attachments WHERE submission_type = %s AND submission_id = %s",
            (table_name, submission_id),
        )
        attached_refs = [file["storage_reference"] for file in cursor.fetchall()]
        cursor.execute(
            "DELETE FROM submission_attachments WHERE submission_type = %s AND submission_id = %s",
            (table_name, submission_id),
        )
        cursor.execute(
            f"DELETE FROM `{table_name}` WHERE submission_id = %s",
            (submission_id,),
        )
    connection.commit()
    for reference in attached_refs:
        trash_attachment(reference)
    trash_attachment(row.get("drive_view_url"))
    return "", 204


@blueprint.post("/submissions/<table_name>/<int:submission_id>/review")
@authenticated
def review_submission(table_name, submission_id):
    get_table(table_name)
    if g.user["role"] != "Evaluator":
        abort(403, "Only evaluators can decide submissions.")

    data = request.get_json(silent=True)
    decision = data.get("decision") if isinstance(data, dict) else None
    remarks = data.get("remarks") if isinstance(data, dict) else None
    if decision not in REVIEW_DECISIONS:
        abort(400, "Choose Hold, Accept, or Reject.")
    if remarks is not None and (not isinstance(remarks, str) or len(remarks.strip()) > 2000):
        abort(400, "Remarks must be 2,000 characters or fewer.")
    remarks = (remarks or "").strip() or None
    if decision in ("Hold", "Rejected") and not remarks:
        abort(400, "Enter a reason before holding or rejecting this submission.")

    connection = db()
    with connection.cursor() as cursor:
        cursor.execute(
            f"""SELECT s.user_id, s.decision_status
                FROM `{table_name}` s
                JOIN tbl_users owner ON owner.id = s.user_id AND owner.role = 'Staff'
                WHERE s.submission_id = %s FOR UPDATE""",
            (submission_id,),
        )
        submission = cursor.fetchone()
        if not submission:
            abort(404, "Staff submission not found.")
        cursor.execute(
            """SELECT COALESCE(NULLIF(CONCAT_WS(' ', NULLIF(TRIM(first_name), ''),
                       NULLIF(TRIM(last_name), '')), ''), email) AS name
               FROM tbl_users WHERE id = %s""",
            (g.user["id"],),
        )
        name = cursor.fetchone()["name"]
        previous = submission["decision_status"]
        cursor.execute(
            f"UPDATE `{table_name}` SET decision_status = %s WHERE submission_id = %s",
            (decision, submission_id),
        )
        cursor.execute(
            """INSERT INTO evaluator_decision_log
               (evaluator_id, evaluator_name, submission_type, submission_id, previous_status, decision, remarks)
               VALUES (%s, %s, %s, %s, %s, %s, %s)""",
            (str(g.user["id"]), name, table_name, submission_id, previous, decision, remarks),
        )
        cursor.execute(
            """INSERT INTO submission_notifications
               (submission_type, submission_id, status, reason, notified_to)
               VALUES (%s, %s, %s, %s, %s)""",
            (table_name, submission_id, decision, remarks, submission["user_id"]),
        )
    connection.commit()
    return jsonify(decision_status=decision), 200
