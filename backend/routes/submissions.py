from datetime import date
from decimal import Decimal, InvalidOperation
import re

from flask import Blueprint, abort, g, jsonify, request
from werkzeug.utils import secure_filename

from backend.auth import authenticated
from backend.db import db
from backend.drive import REFERENCE_PREFIX, trash_pdf, upload_pdf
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
        checkbox("is_profitable_enterprise"),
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
        field("attachment", "file"),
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
        field("attachment", "file"),
    ],
    "extension_programs": [
        text("program_name", 255, required=True),
        date_field("date_started"),
        textarea("description"),
        text("status", 50),
        date_field("date_ended"),
        field("attachment", "file"),
    ],
    "extension_projects": [
        text("mandated_priority_program", 255),
        text("project_name", 255, required=True),
        textarea("partner_agencies"),
        enum_field("scope", ["International", "National", "Regional", "Local"]),
        date_field("start_date"),
        text("status", 50),
        date_field("date_ended"),
        field("attachment", "file"),
    ],
    "extension_publications": [
        text("title", 500, required=True),
        textarea("authors", required=True),
        checkbox("is_utilized"),
        checkbox("is_published"),
        date_field("date_published"),
        field("attachment", "file"),
    ],
    "faculty_involvement": [
        text("faculty_name", 255, required=True),
        text("department", 255),
        textarea("competency"),
        textarea("competency_area_level"),
        decimal_field("extension_hours", 6, 2, default=0),
        field("attachment", "file"),
    ],
    "seminars_attended": [
        text("title", 500, required=True),
        text("training_type", 100),
        textarea("participants"),
        date_field("date_attended"),
        text("place", 255),
        field("attachment", "file"),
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
        count("trainees_surveyed"),
        *(count(f"course_rating_{rating}") for rating in range(1, 6)),
        *(count(f"timeliness_rating_{rating}") for rating in range(1, 6)),
        textarea("remarks"),
        textarea("support_docs"),
        field("attachment", "file"),
    ],
    "viable_demo_projects": [
        text("demo_project_name", 255, required=True),
        decimal_field("annual_roi", 8, 2),
        decimal_field("irr", 8, 2),
    ],
}

TABLE_FIELDS = {
    table: [field("quarter_id", "integer", required=True, nullable=False), *fields]
    for table, fields in FORM_FIELDS.items()
}
EDITABLE_FIELDS = {
    table: {item["name"]: item for item in fields}
    for table, fields in TABLE_FIELDS.items()
}
REVIEW_DECISIONS = ("Hold", "Accepted", "Rejected")
DECISIONS = ("Pending", *REVIEW_DECISIONS)
MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024
ATTACHMENT_FORM_NAMES = {
    "advisory_services": "Advisory",
    "awards_recognitions": "Awards",
    "extension_programs": "List of Extension Program",
    "extension_projects": "Linkages",
    "extension_publications": "IEC Materials",
    "faculty_involvement": "Faculty Involvement",
    "seminars_attended": "Training & Seminars",
    "trainings": "Training Final",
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


def submission_payload():
    if request.mimetype == "multipart/form-data":
        upload = request.files.get("attachment")
        return request.form.to_dict(), upload if upload and upload.filename else None
    return request.get_json(silent=True), None


def validate_attachment_support(table_name, upload):
    supports_attachment = any(
        item["kind"] == "file" for item in TABLE_FIELDS[table_name]
    )
    if upload is not None and not supports_attachment:
        abort(400, "Attachments are not supported for this submission table.")


def save_attachment(cursor, upload, table_name, submission_id, quarter):
    filename = secure_filename(upload.filename)
    if not filename.lower().endswith(".pdf") or upload.stream.read(5) != b"%PDF-":
        abort(400, "Choose a valid PDF attachment.")
    if upload.stream.seek(0, 2) > MAX_ATTACHMENT_BYTES:
        abort(413, "Attachment must be 20 MB or smaller.")
    upload.stream.seek(0)
    column = campus_column(cursor)
    cursor.execute(f"SELECT {column} AS campus FROM campus WHERE id = %s", (g.user["campus_id"],))
    campus = cursor.fetchone()
    if not campus:
        abort(400, "Your account needs a campus assignment before you can upload an attachment.")
    label = quarter["name"] if "name" in quarter else f'Q{quarter["quarter"]} {quarter["year"]}'
    folders = (campus["campus"], label, ATTACHMENT_FORM_NAMES[table_name])
    return upload_pdf(upload.stream, f"{submission_id} - {filename[:-4][:176]}.pdf", folders)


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
    for row in rows:
        row.pop("drive_id", None)
        reference = row.get("drive_view_url")
        if reference and reference.startswith(REFERENCE_PREFIX):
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


def submission_status_counts(quarter):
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

        forms = []
        for table in TABLE_FIELDS:
            cursor.execute(
                f"""SELECT s.decision_status, COUNT(*) AS total
                    FROM `{table}` s JOIN tbl_users u ON u.id = s.user_id
                    WHERE u.role = 'Staff'{clause}
                    GROUP BY s.decision_status""",
                parameters,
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
    data, upload = submission_payload()
    validate_attachment_support(table_name, upload)
    payload = clean_payload(data, table_name, require_fields=True)
    columns = ["user_id", *payload]
    values = [g.user["id"], *payload.values()]
    connection = db()
    attachment_path = None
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
            if upload is not None:
                attachment_path = save_attachment(cursor, upload, table_name, submission_id, quarter)
                cursor.execute(
                    f"UPDATE `{table_name}` SET drive_view_url = %s WHERE submission_id = %s",
                    (attachment_path, submission_id),
                )
            cursor.execute(
                """INSERT INTO submission_notifications
                       (submission_type, submission_id, status, notified_to)
                   SELECT %s, %s, 'Pending', id FROM tbl_users WHERE role = 'Evaluator' AND is_enabled = 1""",
                (table_name, submission_id),
            )
        connection.commit()
    except Exception:
        connection.rollback()
        trash_pdf(attachment_path)
        raise
    return jsonify(submission_id=submission_id), 201


@blueprint.patch("/submissions/<table_name>/<int:submission_id>")
@authenticated
def update_submission(table_name, submission_id):
    get_table(table_name)
    if g.user["role"] != "Staff":
        abort(403, "Only Staff users can edit submissions.")
    data, upload = submission_payload()
    validate_attachment_support(table_name, upload)
    payload = clean_payload(data, table_name, require_fields=False)
    if not payload and upload is None:
        abort(400, "Provide at least one field to update.")

    connection = db()
    attachment_path = None
    previous_attachment = None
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
            if row["decision_status"] != "Pending":
                abort(409, "Only Pending submissions can be edited.")
            quarter_id = payload.get("quarter_id", row["quarter_id"])
            previous_reference = row.get("drive_view_url")
            if ("quarter_id" in payload and quarter_id != row["quarter_id"] and upload is None
                    and previous_reference and previous_reference.startswith(REFERENCE_PREFIX)):
                abort(400, "Upload a replacement PDF when changing the quarter for this attachment.")
            if "quarter_id" in payload or upload is not None:
                quarter = validate_quarter(cursor, quarter_id)
            if upload is not None:
                attachment_path = save_attachment(cursor, upload, table_name, submission_id, quarter)
                previous_attachment = previous_reference
                payload["drive_view_url"] = attachment_path
            assignments = ", ".join(f"`{column}` = %s" for column in payload)
            cursor.execute(
                f"UPDATE `{table_name}` SET {assignments} WHERE submission_id = %s",
                (*payload.values(), submission_id),
            )
            cursor.execute(
                "DELETE FROM submission_reviews WHERE submission_type = %s AND submission_id = %s",
                (table_name, submission_id),
            )
        connection.commit()
    except Exception:
        connection.rollback()
        trash_pdf(attachment_path)
        raise
    trash_pdf(previous_attachment)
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
            f"DELETE FROM `{table_name}` WHERE submission_id = %s",
            (submission_id,),
        )
    connection.commit()
    trash_pdf(row.get("drive_view_url"))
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
