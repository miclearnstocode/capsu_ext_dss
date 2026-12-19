import os
from hashlib import sha256
from io import BytesIO
from mimetypes import guess_type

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


def drive_folder(files, root, names, submission_folder, submission_key):
    lock = "capsu-drive-" + sha256(root.encode()).hexdigest()[:48]
    with db().cursor() as cursor:
        cursor.execute("SELECT GET_LOCK(%s, 30) AS acquired", (lock,))
        if cursor.fetchone()["acquired"] != 1:
            raise RuntimeError("Drive folder lookup timed out")
        try:
            for name in names:
                root = child_folder(files, root, name)
            return child_folder(files, root, submission_folder, submission_key=submission_key)
        finally:
            cursor.execute("SELECT RELEASE_LOCK(%s)", (lock,))


def child_folder(files, parent, name, *, submission_key=None):
    escaped_name = name.replace("\\", "\\\\").replace("'", "\\'")
    body = {"name": name, "mimeType": FOLDER_MIME, "parents": [parent]}
    if submission_key is None:
        match = f"name = '{escaped_name}'"
    else:
        body["appProperties"] = {"capsuSubmission": submission_key}
        match = f"appProperties has {{ key='capsuSubmission' and value='{submission_key}' }}"
    query = f"'{parent}' in parents and {match} and mimeType = '{FOLDER_MIME}' and trashed = false"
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
                body=body,
                fields="id", supportsAllDrives=True,
            ).execute()["id"]


def upload_attachments(uploads, folders, submission_folder, submission_key):
    folder_id = os.environ.get("GOOGLE_DRIVE_FOLDER_ID", "").strip()
    if not folder_id:
        current_app.logger.error("Google Drive uploads require GOOGLE_DRIVE_FOLDER_ID.")
        abort(503, "Attachment uploads are unavailable because the Google Drive folder is not configured.")

    try:
        from google.auth.exceptions import DefaultCredentialsError, RefreshError
        from googleapiclient.errors import HttpError
        from googleapiclient.http import MediaIoBaseUpload
    except ImportError:
        current_app.logger.exception("Google Drive upload dependencies are missing")
        abort(503, "Attachment uploads are unavailable because the server's Google Drive integration is not installed.")

    try:
        files = drive_service().files()
        parent = drive_folder(files, folder_id, folders, submission_folder, submission_key)
        for stream, filename in uploads:
            result = files.create(
                body={"name": filename, "parents": [parent]},
                media_body=MediaIoBaseUpload(stream, mimetype=guess_type(filename)[0] or "application/octet-stream", resumable=True),
                fields="id",
                supportsAllDrives=True,
            ).execute()
            yield REFERENCE_PREFIX + result["id"]
    except (DefaultCredentialsError, RefreshError):
        current_app.logger.exception("Google Drive upload credentials could not be loaded or refreshed")
        abort(503, "Attachment uploads are unavailable because the server's Google Drive credentials are missing or invalid.")
    except HttpError as error:
        current_app.logger.exception("Google Drive rejected the attachment upload")
        if error.resp.status in (403, 404):
            abort(503, "Google Drive could not access or write to the upload folder. Ask an administrator to check the folder permissions and storage.")
        if error.resp.status == 401:
            abort(503, "Google Drive rejected the server's upload credentials.")
        abort(503, "Google Drive could not upload the attachments. Try again later.")
    except Exception:
        current_app.logger.exception("Google Drive attachment upload failed")
        abort(503, "Google Drive could not upload the attachments. Try again later.")


def download_attachment(reference):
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


def trash_attachment(reference):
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
