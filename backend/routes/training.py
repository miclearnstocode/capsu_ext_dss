import json
from uuid import uuid4

from flask import Blueprint, abort, g, jsonify, request
from werkzeug.utils import secure_filename

from backend.auth import authenticated, campus_scope
from backend.db import db
from backend.storage import UPLOAD_DIR
from backend.training import RATING_COLUMNS, apply_submission_calculations, insert_training, positive_integer, training_values


blueprint = Blueprint("training", __name__)


def activity_rows(condition, values):
    scope, params = campus_scope("f.campus_id")
    ratings = ", ".join(
        f"{alias}.{column} AS `{score}_{metric}`"
        for alias, metric in (("r", "rate"), ("t", "timeliness"))
        for score, column in enumerate(RATING_COLUMNS, 1)
    )
    with db().cursor() as cursor:
        cursor.execute(
            f"""SELECT a.*, f.id AS form_id, f.submitted_by, f.created_at, {ratings}
                FROM a1_tbl_trainings a
                JOIN form_training link ON link.training_id = a.id
                JOIN tbl_forms f ON f.id = link.form_id
                LEFT JOIN a3_tbl_program_rate r ON r.id = a.id
                LEFT JOIN a3a_tbl_program_rate_timeliness t ON t.id = a.id
                WHERE {scope} AND {condition} ORDER BY f.id DESC""",
            (*params, *values),
        )
        return cursor.fetchall()


@blueprint.get("/forms/<int:form_id>/activity")
@authenticated
def activity(form_id):
    rows = activity_rows("f.id = %s", (form_id,))
    if not rows:
        abort(404)
    return jsonify(rows[0])


@blueprint.get("/records")
@authenticated
def records():
    campus_id = request.args.get("campus", type=int)
    if campus_id is None:
        abort(400, "Choose a campus.")
    return jsonify(activity_rows("f.campus_id = %s AND f.status = 'Approved'", (campus_id,)))


@blueprint.post("/forms/training")
@authenticated
def submit_training():
    if g.user["role"] != "Staff" or g.user["campus_id"] is None:
        abort(403, "A campus must be assigned before you can submit a form.")
    try:
        details = json.loads(request.form.get("details", ""))
        # Duration and weighted counts are computed from the source fields.
        for derived in ("duration", "weight_persons_trained"):
            if isinstance(details, dict):
                details.pop(derived, None)
        values, ratings = training_values(details)
        apply_submission_calculations(values)
        quarter_id = positive_integer(details.get("quarter_id"), "Reporting quarter", 2**64 - 1)
    except (TypeError, ValueError) as error:
        abort(400, str(error))
    for metric in ("rate", "timeliness"):
        total = sum(ratings[f"{score}_{metric}"] for score in range(1, 6))
        if total != (values[f"num_clients_{metric}"] or 0):
            abort(400, f"The {metric} ratings must add up to the number of clients.")
    attachment = request.files.get("file")
    if not attachment or not attachment.filename:
        abort(400, "Attach a supporting document before submitting.")
    path = None
    saved_file = None
    connection = db()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT id FROM quarter WHERE id = %s", (quarter_id,))
            if not cursor.fetchone():
                abort(400, "Choose a valid reporting quarter.")
            cursor.execute(
                """INSERT INTO tbl_forms (form, status, document_status, campus_id, submitted_by)
                   VALUES ('A1 A2 A3', 'Pending', 'Pending', %s, %s)""",
                (g.user["campus_id"], g.user["id"]),
            )
            form_id = cursor.lastrowid
            if attachment and attachment.filename:
                filename = secure_filename(attachment.filename)[:180] or "document"
                path = f"{g.user['id']}/{form_id}_{uuid4().hex}_{filename}"
                saved_file = UPLOAD_DIR / path
                saved_file.parent.mkdir(parents=True, exist_ok=True)
                with saved_file.open("xb") as destination:
                    attachment.save(destination)
            insert_training(cursor, form_id, g.user["campus_id"], quarter_id, values, ratings, path)
            cursor.execute(
                """INSERT INTO tbl_activity_log (form_id, action, document_status, done_by)
                   VALUES (%s, 'Submitted A1 A2 A3 Form', 'Pending', %s)""",
                (form_id, g.user["id"]),
            )
            cursor.execute(
                """INSERT INTO tbl_notifications (form_id, status, reason, notified_to, notified_by)
                   SELECT %s, 'Pending', 'First Submission', id, %s FROM tbl_users
                   WHERE role = 'Admin' OR id = %s""",
                (form_id, g.user["id"], g.user["id"]),
            )
        connection.commit()
    except Exception:
        if saved_file:
            saved_file.unlink(missing_ok=True)
        raise
    return jsonify(id=form_id), 201
