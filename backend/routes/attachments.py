from mimetypes import guess_type
from pathlib import Path
import re

from flask import Blueprint, abort, g, request, send_file, send_from_directory

from backend.auth import authenticated, campus_scope
from backend.db import db
from backend.drive import REFERENCE_PREFIX, download_attachment
from backend.storage import UPLOAD_DIR


blueprint = Blueprint("attachments", __name__)

def preview_content_type(filename, header):
    content_type = guess_type(filename)[0]
    if content_type == "application/pdf" and header.startswith(b"%PDF-"):
        return content_type
    if content_type == "image/jpeg" and header.startswith(b"\xff\xd8\xff"):
        return content_type
    if content_type == "image/png" and header.startswith(b"\x89PNG\r\n\x1a\n"):
        return content_type
    if content_type == "image/gif" and header[:6] in (b"GIF87a", b"GIF89a"):
        return content_type
    if content_type == "image/webp" and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return content_type
    if content_type in ("image/bmp", "image/x-ms-bmp") and header[:2] == b"BM":
        return content_type
    if content_type == "image/tiff" and header[:4] in (b"II*\x00", b"MM\x00*"):
        return content_type
    return None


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

    inline = request.args.get("inline") == "1"
    if attachment_id is None:
        stored_path = submission.get("drive_view_url")
    else:
        with db().cursor() as cursor:
            cursor.execute(
                """SELECT storage_reference, drive_id, drive_view_url FROM submission_attachments
                   WHERE submission_type = %s AND submission_id = %s AND id = %s""",
                (table_name, submission_id, attachment_id),
            )
            file = cursor.fetchone()
        stored_path = file["storage_reference"] if file else None
        if inline and file and file["drive_view_url"]:
            match = re.fullmatch(
                r"https://drive\.google\.com/file/d/([A-Za-z0-9_-]+)/(?:view|preview)/?(?:[?#].*)?",
                file["drive_view_url"],
            )
            if not match or match.group(1) != file["drive_id"]:
                abort(404, "The saved Google Drive view URL does not match this attachment.")
            stored_path = REFERENCE_PREFIX + match.group(1)
    if not stored_path or "://" in stored_path:
        abort(404)
    if stored_path.startswith(REFERENCE_PREFIX):
        content, filename = download_attachment(stored_path)
        content_type = "application/octet-stream"
        if inline:
            content_type = preview_content_type(filename, content.read(16))
            if content_type is None:
                abort(415, "Only PDFs and supported image files can be previewed.")
            content.seek(0)
        response = send_file(content, download_name=filename, as_attachment=not inline, mimetype=content_type)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.cache_control.private = True
        response.cache_control.no_store = True
        return response
    path = Path(stored_path)
    absolute_path = (UPLOAD_DIR / path).resolve()
    if not absolute_path.is_relative_to(UPLOAD_DIR) or not absolute_path.is_file():
        abort(404)
    content_type = "application/octet-stream"
    if inline:
        with absolute_path.open("rb") as file:
            content_type = preview_content_type(path.name, file.read(16))
        if content_type is None:
            abort(415, "Only PDFs and supported image files can be previewed.")
    response = send_from_directory(
        UPLOAD_DIR,
        path.as_posix(),
        as_attachment=not inline,
        mimetype=content_type,
    )
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.cache_control.private = True
    response.cache_control.no_store = True
    return response
