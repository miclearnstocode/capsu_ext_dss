from pathlib import Path

from flask import Blueprint, abort, g, send_file, send_from_directory

from backend.auth import authenticated, campus_scope
from backend.db import db
from backend.drive import REFERENCE_PREFIX, download_pdf
from backend.storage import UPLOAD_DIR


blueprint = Blueprint("attachments", __name__)


@blueprint.get("/attachments/<path:path>")
@authenticated
def attachment(path):
    scope, params = campus_scope("f.campus_id")
    with db().cursor() as cursor:
        cursor.execute(
            f"""SELECT 1 FROM a1_tbl_trainings a
                JOIN form_training link ON link.training_id = a.id
                JOIN tbl_forms f ON f.id = link.form_id
                WHERE {scope} AND BINARY a.support_file_path = %s""",
            (*params, path),
        )
        if not cursor.fetchone():
            abort(404)
    response = send_from_directory(UPLOAD_DIR, path, as_attachment=True, mimetype="application/octet-stream")
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@blueprint.get("/submission-attachments/<table_name>/<int:submission_id>")
@blueprint.get("/submission-attachments/<table_name>/<int:submission_id>/<int:attachment_id>")
@authenticated
def submission_attachment(table_name, submission_id, attachment_id=None):
    from backend.routes.submissions import get_table

    get_table(table_name)
    with db().cursor() as cursor:
        cursor.execute(
            f"SELECT * FROM `{table_name}` WHERE submission_id = %s",
            (submission_id,),
        )
        submission = cursor.fetchone()
    if not submission:
        abort(404)
    if g.user["role"] == "Evaluator":
        with db().cursor() as cursor:
            cursor.execute("SELECT 1 FROM tbl_users WHERE id = %s AND role = 'Staff'", (submission["user_id"],))
            if not cursor.fetchone():
                abort(403)
    elif g.user["role"] != "Admin" and submission["user_id"] != g.user["id"]:
        abort(403)

    if attachment_id is None:
        stored_path = submission.get("drive_view_url")
    else:
        with db().cursor() as cursor:
            cursor.execute(
                """SELECT storage_reference FROM submission_attachments
                   WHERE submission_type = %s AND submission_id = %s AND id = %s""",
                (table_name, submission_id, attachment_id),
            )
            file = cursor.fetchone()
        stored_path = file["storage_reference"] if file else None
    if not stored_path or "://" in stored_path:
        abort(404)
    if stored_path.startswith(REFERENCE_PREFIX):
        content, filename = download_pdf(stored_path)
        response = send_file(content, download_name=filename, as_attachment=True, mimetype="application/pdf")
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.cache_control.private = True
        response.cache_control.no_store = True
        return response
    path = Path(stored_path)
    absolute_path = (UPLOAD_DIR / path).resolve()
    if not absolute_path.is_relative_to(UPLOAD_DIR) or not absolute_path.is_file():
        abort(404)
    response = send_from_directory(
        UPLOAD_DIR,
        path.as_posix(),
        as_attachment=True,
        mimetype="application/octet-stream",
    )
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response
