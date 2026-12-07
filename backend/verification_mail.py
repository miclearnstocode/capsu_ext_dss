import os
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import parseaddr

from flask import current_app

from backend.db import db


def email_configured():
    return bool(os.getenv("SMTP_HOST") and os.getenv("SMTP_FROM"))


def send_email(job):
    sender = os.environ["SMTP_FROM"]
    security = os.getenv("SMTP_SECURITY", "starttls")
    if security not in ("starttls", "ssl", "plain"):
        raise ValueError("Invalid SMTP_SECURITY.")
    default_port = {"starttls": 587, "ssl": 465, "plain": 25}[security]
    port = int(os.getenv("SMTP_PORT", str(default_port)))
    host = os.environ["SMTP_HOST"]
    message = EmailMessage()
    message["From"] = sender
    message["To"] = job["recipient"]
    message["Subject"] = job["subject"]
    domain = parseaddr(sender)[1].partition("@")[2] or "localhost"
    message["Message-ID"] = f"<capsu-verification-{job['id']}@{domain}>"
    message.set_content(job["body"])
    context = ssl.create_default_context()
    smtp = smtplib.SMTP_SSL(host, port, timeout=8, context=context) if security == "ssl" else (
        smtplib.SMTP(host, port, timeout=8)
    )
    with smtp as connection:
        if security == "starttls":
            connection.starttls(context=context)
        username = os.getenv("SMTP_USERNAME")
        if username:
            connection.login(username, os.getenv("SMTP_PASSWORD", ""))
        connection.send_message(message)


def deliver_one(notification_id=None):
    if not email_configured():
        return False

    connection = db()
    with connection.cursor() as cursor:
        cursor.execute(
            """SELECT id, recipient, subject, body, attempts FROM verification_email_outbox
               WHERE sent_at IS NULL AND next_attempt_at <= UTC_TIMESTAMP()"""
            + (" AND notification_id = %s" if notification_id is not None else "")
            + " ORDER BY next_attempt_at, id LIMIT 1 FOR UPDATE",
            (notification_id,) if notification_id is not None else (),
        )
        job = cursor.fetchone()
        if job:
            cursor.execute(
                """UPDATE verification_email_outbox
                   SET attempts = attempts + 1, next_attempt_at = UTC_TIMESTAMP() + INTERVAL 5 MINUTE
                   WHERE id = %s""",
                (job["id"],),
            )
    connection.commit()
    if not job:
        return False

    try:
        send_email(job)
    except (OSError, smtplib.SMTPException, ValueError) as error:
        current_app.logger.warning("Verification email %s could not be sent (%s)", job["id"], type(error).__name__)
        delay = min(60 * 2 ** min(job["attempts"], 6), 3600)
        with connection.cursor() as cursor:
            cursor.execute(
                """UPDATE verification_email_outbox SET next_attempt_at = UTC_TIMESTAMP() + INTERVAL %s SECOND
                   WHERE id = %s AND sent_at IS NULL AND attempts = %s""",
                (delay, job["id"], job["attempts"] + 1),
            )
    else:
        with connection.cursor() as cursor:
            cursor.execute(
                "UPDATE verification_email_outbox SET sent_at = UTC_TIMESTAMP() WHERE id = %s",
                (job["id"],),
            )
    connection.commit()
    return True
