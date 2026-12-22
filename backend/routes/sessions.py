import re
import secrets

from flask import Blueprint, abort, g, jsonify, request

from backend.auth import COOKIE, authenticated, token_hash, verify_password
from backend.db import db
from backend.login_rate_limit import (
    check_account_lock,
    check_ip_lock,
    clear_account_failures,
    record_account_failure,
    record_ip_failure,
)
from backend.password_policy import MAX_PASSWORD_LENGTH


blueprint = Blueprint("sessions", __name__)
REGISTRATION_ROLES = ("Staff", "Extension Chair", "Implementer")


def registration_campus(data):
    campus = data.get("requested_campus_id")
    if not isinstance(campus, str) or not re.fullmatch(r"[1-9][0-9]{0,19}", campus) or int(campus) > 2**64 - 1:
        abort(400, "Choose a valid campus.")
    return int(campus)


def registration_role(data):
    role = data.get("requested_role", "Staff")
    if role not in REGISTRATION_ROLES:
        abort(400, "Choose a valid account role.")
    return role


def check_registration_campus(cursor, campus):
    cursor.execute("SELECT id FROM campus WHERE id = %s", (campus,))
    if cursor.fetchone() is None:
        abort(400, "Choose a valid campus.")


def issue_session(cursor, user_id):
    previous = request.cookies.get(COOKIE)
    if previous:
        cursor.execute("DELETE FROM sessions WHERE token_hash = %s", (token_hash(previous),))
    token = secrets.token_urlsafe(32)
    cursor.execute(
        """INSERT INTO sessions (token_hash, user_id, expires_at)
           VALUES (%s, %s, UTC_TIMESTAMP() + INTERVAL 7 DAY)""",
        (token_hash(token), user_id),
    )
    return token


def too_many_attempts_response(retry_after):
    minutes = (retry_after + 59) // 60
    unit = "minute" if minutes == 1 else "minutes"
    response = jsonify(error=f"Too many sign-in attempts. Try again in about {minutes} {unit}.")
    response.headers["Retry-After"] = str(retry_after)
    return response, 429


@blueprint.post("/session/login")
def create_session():
    retry_after = check_ip_lock()
    if retry_after is not None:
        return too_many_attempts_response(retry_after)
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "Enter an email and password.")
    email, password = data.get("email"), data.get("password")
    if not isinstance(email, str) or not isinstance(password, str):
        abort(400, "Enter an email and password.")
    email = email.strip().lower()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email) or len(email) > 254:
        abort(400, "Enter a valid email.")
    if not 1 <= len(password) <= MAX_PASSWORD_LENGTH:
        abort(400, "Enter a valid password.")

    account_retry_after = check_account_lock(email)
    if account_retry_after is not None:
        return too_many_attempts_response(account_retry_after)

    connection = db()
    with connection.cursor() as cursor:
        cursor.execute("SELECT id, password_hash FROM tbl_users WHERE email = %s", (email,))
        user = cursor.fetchone()
        if not user or not verify_password(user["password_hash"], password):
            record_ip_failure()
            record_account_failure(email)
            abort(401, "Invalid email or password.")
        cursor.execute("SELECT id FROM tbl_users WHERE id = %s AND is_enabled = 1 FOR UPDATE", (user["id"],))
        if not cursor.fetchone():
            record_ip_failure()
            record_account_failure(email)
            abort(401, "Invalid email or password.")
        clear_account_failures(cursor, email)
        token = issue_session(cursor, user["id"])
    connection.commit()
    return jsonify(token=token), 201


@blueprint.delete("/session")
def delete_session():
    token = request.cookies.get(COOKIE)
    if token:
        with db().cursor() as cursor:
            cursor.execute("DELETE FROM sessions WHERE token_hash = %s", (token_hash(token),))
        db().commit()
    return "", 204


@blueprint.get("/session")
@authenticated
def session():
    return jsonify(g.user)
