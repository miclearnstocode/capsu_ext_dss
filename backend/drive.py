import os
from hashlib import sha256
from io import BytesIO

from flask import abort, current_app


from backend.db import db


REFERENCE_PREFIX = "gdrive:"
FOLDER_MIME = "application/vnd.google-apps.folder"


def drive_service():
    import google.auth
    from googleapiclient.discovery import build

    credentials, _ = google.auth.default(
        scopes=["https://www.googleapis.com/auth/drive"],
    )
    return build("drive", "v3", credentials=credentials, cache_discovery=False)


def drive_folder(files, root, names):
    lock = "capsu-drive-" + sha256(root.encode()).hexdigest()[:48]
    with db().cursor() as cursor:
        cursor.execute("SELECT GET_LOCK(%s, 30) AS acquired", (lock,))
        if cursor.fetchone()["acquired"] != 1:
            raise RuntimeError("Drive folder lookup timed out")
        try:
            for name in names:
                root = child_folder(files, root, name)
            return root
        finally:
            cursor.execute("SELECT RELEASE_LOCK(%s)", (lock,))


def child_folder(files, parent, name):
    escaped_name = name.replace("\\", "\\\\").replace("'", "\\'")
    query = (
        f"'{parent}' in parents and name = '{escaped_name}' "
        f"and mimeType = '{FOLDER_MIME}' and trashed = false"
    )
    token = None
    while True:
        result = files.list(
            q=query, fields="nextPageToken,files(id)", pageToken=token,
            orderBy="createdTime", supportsAllDrives=True, includeItemsFromAllDrives=True,
        ).execute()
        if result["files"]:
            return result["files"][0]["id"]
        token = result.get("nextPageToken")
        if not token:
            return files.create(
                body={"name": name, "mimeType": FOLDER_MIME, "parents": [parent]},
                fields="id", supportsAllDrives=True,
            ).execute()["id"]


def upload_pdfs(uploads, folders):
    folder_id = os.environ.get("GOOGLE_DRIVE_FOLDER_ID")
    if not folder_id:
        abort(503, "Attachment storage is unavailable.")
    try:
        from googleapiclient.http import MediaIoBaseUpload

        files = drive_service().files()
        parent = drive_folder(files, folder_id, folders)
        for stream, filename in uploads:
            result = files.create(
                body={"name": filename, "parents": [parent]},
                media_body=MediaIoBaseUpload(stream, mimetype="application/pdf", resumable=True),
                fields="id",
                supportsAllDrives=True,
            ).execute()
            yield REFERENCE_PREFIX + result["id"]
    except Exception:
        current_app.logger.exception("Google Drive upload failed")
        abort(503, "Attachment storage is unavailable.")


def download_pdf(reference):
    from googleapiclient.errors import HttpError
    from googleapiclient.http import MediaIoBaseDownload

    file_id = reference.removeprefix(REFERENCE_PREFIX)
    try:
        files = drive_service().files()
        metadata = files.get(fileId=file_id, fields="name,trashed", supportsAllDrives=True).execute()
        if not metadata["trashed"]:
            buffer = BytesIO()
            download = MediaIoBaseDownload(
                buffer, files.get_media(fileId=file_id, supportsAllDrives=True),
            )
            done = False
            while not done:
                _, done = download.next_chunk(num_retries=2)
            buffer.seek(0)
            return buffer, metadata["name"]
    except HttpError as error:
        if error.resp.status != 404:
            current_app.logger.exception("Google Drive download failed")
            abort(503, "Attachment storage is unavailable.")
    except Exception:
        current_app.logger.exception("Google Drive download failed")
        abort(503, "Attachment storage is unavailable.")
    abort(404)


def trash_pdf(reference):
    if not reference or not reference.startswith(REFERENCE_PREFIX):
        return
    try:
        drive_service().files().update(
            fileId=reference.removeprefix(REFERENCE_PREFIX),
            body={"trashed": True},
            supportsAllDrives=True,
        ).execute(num_retries=2)
    except Exception:
        current_app.logger.exception("Google Drive attachment cleanup failed")
