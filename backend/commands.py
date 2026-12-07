from pathlib import Path
from time import sleep

import click

from flask import current_app
from pymysql import MySQLError

from backend.db import close_db, db
from backend.storage import UPLOAD_DIR


@click.command("init-db")
def init_db():
    """Create the application's tables in the configured MySQL database."""
    with db().cursor() as cursor:
        cursor.execute(
            """SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
               WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('tbl_users', 'tbl_forms')
               AND COLUMN_NAME = 'campus_id' AND REFERENCED_TABLE_NAME = 'tbl_campus'"""
        )
        if cursor.fetchone():
            raise click.ClickException("This database uses the previous schema. Initialize a separate database.")
        for statement in Path(__file__).with_name("schema.sql").read_text(encoding="utf-8").split(";"):
            if statement.strip():
                cursor.execute(statement)
    db().commit()
    click.echo("MySQL schema initialized.")


@click.command("import-supabase")
@click.argument("directory", type=click.Path(exists=True, file_okay=False, path_type=Path))
def import_supabase(directory):
    """Load exports from a Supabase deployment into an empty MySQL database."""
    from backend.import_exports import import_exports

    import_exports(db(), directory, UPLOAD_DIR)
    click.echo("Supabase records imported.")


@click.command("purge-sessions")
def purge_sessions():
    """Delete expired sessions."""
    with db().cursor() as cursor:
        removed = cursor.execute("DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP()")
    db().commit()
    click.echo(f"Deleted {removed} expired sessions.")


@click.command("purge-login-limits")
def purge_login_limits():
    """Delete expired login attempt counters."""
    connection = db()
    with connection.cursor() as cursor:
        removed = cursor.execute("DELETE FROM login_attempt_limits WHERE expires_at <= UTC_TIMESTAMP(6)")
    connection.commit()
    click.echo(f"Deleted {removed} expired login attempt counters.")


@click.command("deliver-verification-emails")
@click.option("--watch", is_flag=True, help="Keep checking for queued and retried emails.")
def deliver_verification_emails(watch):
    """Send queued training verification emails."""
    from backend.verification_mail import deliver_one, email_configured

    if not email_configured():
        raise click.ClickException("Set SMTP_HOST and SMTP_FROM before sending emails.")
    while True:
        try:
            if deliver_one():
                continue
        except MySQLError:
            if not watch:
                raise
            current_app.logger.exception("Verification email worker could not access the database")
        if not watch:
            break
        close_db(None)
        sleep(15)
