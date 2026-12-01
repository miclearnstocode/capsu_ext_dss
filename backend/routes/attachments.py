from flask import Blueprint, abort, send_from_directory

from backend.auth import authenticated, campus_scope
from backend.db import db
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
