import csv
from datetime import datetime, timezone

import click

from backend.training import ACTIVITY_FIELDS, insert_training, training_values

TABLES = {
    "campus": ("id", "campus"),
    "tbl_users": (
        "id", "email", "password_hash", "username", "first_name", "middle_name",
        "last_name", "avatar_url", "campus_id", "role", "position", "updated_at",
    ),
    "tbl_forms": (
        "id", "form", "status", "document_status", "campus_id", "submitted_by",
        "created_at", "latest_change",
    ),
    "training_activities": ("id", "form_id", "details", "support_file_path"),
    "tbl_activity_log": ("id", "form_id", "action", "document_status", "done_by", "done_at", "created_at"),
    "tbl_notifications": (
        "id", "form_id", "status", "reason", "notified_to", "notified_by", "read_by_user", "created_at",
    ),
}
TIMESTAMPS = {"created_at", "updated_at", "latest_change", "done_at"}


def import_exports(connection, directory, upload_dir):
    """Import CSV exports into a freshly initialized schema in one transaction."""
    try:
        with connection.cursor() as cursor:
            for table, columns in TABLES.items():
                destination = "a1_tbl_trainings" if table == "training_activities" else table
                cursor.execute(f"SELECT 1 FROM {destination} LIMIT 1")
                if cursor.fetchone():
                    raise click.ClickException(f"{destination} already contains data. Use an empty database.")
                filename = "tbl_campus.csv" if table == "campus" else f"{table}.csv"
                file = directory / filename
                placeholders = ", ".join(["%s"] * len(columns))
                query = f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({placeholders})"
                with file.open(encoding="utf-8-sig", newline="") as source:
                    rows = csv.DictReader(source)
                    required = set(columns) - ({"details"} if table == "training_activities" else set())
                    if not required <= set(rows.fieldnames or []):
                        raise click.ClickException(f"Missing columns in {file.name}.")
                    for row in rows:
                        try:
                            if table == "training_activities":
                                import_training(cursor, row, upload_dir)
                                continue
                            if table == "tbl_users":
                                row["email"] = row["email"].strip().lower()
                                if not row["email"] or not row["password_hash"].startswith(("$2a$", "$2b$", "$2y$")):
                                    raise ValueError("User requires an email and a bcrypt password hash.")
                            cursor.execute(query, tuple(convert(column, row[column]) for column in columns))
                        except (ValueError, TypeError, KeyError) as error:
                            raise click.ClickException(f"{file.name}, row {rows.line_num}: {error}") from error
        connection.commit()
    except Exception:
        connection.rollback()
        raise


def import_training(cursor, row, upload_dir):
    path = row["support_file_path"] or None
    if path:
        attachment = (upload_dir / path).resolve()
        if not attachment.is_relative_to(upload_dir) or not attachment.is_file():
            raise ValueError("Supporting file is missing or outside UPLOAD_DIR.")
    details = {field: row[field] for field in ACTIVITY_FIELDS if row.get(field)}
    values, ratings = training_values(details)
    cursor.execute("SELECT campus_id, created_at FROM tbl_forms WHERE id = %s", (row["form_id"],))
    form = cursor.fetchone()
    if not form:
        raise ValueError("Training references a missing form.")
    quarter_id = details.get("quarter_id")
    if quarter_id:
        cursor.execute("SELECT id FROM quarter WHERE id = %s", (quarter_id,))
        if not cursor.fetchone():
            raise ValueError(f"Quarter {quarter_id} is missing. Seed the original quarter IDs before import.")
    else:
        reporting_date = values["date_from"] or form["created_at"].date()
        reporting_quarter = (reporting_date.month - 1) // 3 + 1
        cursor.execute(
            """INSERT INTO quarter (`quarter`, `year`) VALUES (%s, %s)
               ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)""",
            (reporting_quarter, reporting_date.year),
        )
        quarter_id = cursor.lastrowid
    insert_training(cursor, row["form_id"], form["campus_id"], quarter_id, values, ratings, path, row["id"])


def convert(column, value):
    if value and column in TIMESTAMPS:
        value = datetime.fromisoformat(value)
        if value.tzinfo is not None:
            value = value.astimezone(timezone.utc).replace(tzinfo=None)
    return value if value != "" else None
