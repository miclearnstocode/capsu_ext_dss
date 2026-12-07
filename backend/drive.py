import os
from io import BytesIO

from flask import abort, current_app


REFERENCE_PREFIX = "gdrive:"


def drive_service():
    import google.auth
    from googleapiclient.discovery import build

    credentials, _ = google.auth.default(
        scopes=["https://www.googleapis.com/auth/drive"],
    )
    return build("drive", "v3", credentials=credentials, cache_discovery=False)


def upload_pdf(stream, filename):
    folder_id = os.environ.get("GOOGLE_DRIVE_FOLDER_ID")
    if not folder_id:
        abort(503, "Attachment storage is unavailable.")
    try:
        from googleapiclient.http import MediaIoBaseUpload

        result = drive_service().files().create(
            body={"name": filename, "parents": [folder_id]},
            media_body=MediaIoBaseUpload(stream, mimetype="application/pdf", resumable=True),
            fields="id",
            supportsAllDrives=True,
        ).execute()
        return REFERENCE_PREFIX + result["id"]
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
        ).execute()
    except Exception:
        current_app.logger.exception("Google Drive attachment cleanup failed")
