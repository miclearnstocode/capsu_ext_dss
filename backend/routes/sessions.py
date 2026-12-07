import re
import secrets
from uuid import uuid4

import pymysql
from flask import Blueprint, abort, g, jsonify, request
from werkzeug.security import generate_password_hash

from backend.auth import COOKIE, authenticated, token_hash, verify_password
from backend.db import db
from backend.login_rate_limit import reserve_login_attempt
from backend.password_policy import MAX_PASSWORD_LENGTH, PASSWORD_REQUIREMENTS, strong_password


blueprint = Blueprint("sessions", __name__)


def registration_details(data):
    fields = ("first_name", "middle_name", "last_name", "position")
    values = []
    for field in fields:
        value = data.get(field, "")
        if not isinstance(value, str) or len(value.strip()) > 255:
            abort(400, f"Enter a valid {field.replace('_', ' ')}.")
        value = value.strip()
        if field in ("first_name", "last_name") and not value:
            abort(400, f"Enter your {field.replace('_', ' ')}.")
        values.append(value or None)
    campus = data.get("requested_campus_id")
    if campus in (None, ""):
        return values, None
    if not isinstance(campus, str) or not re.fullmatch(r"[1-9][0-9]{0,19}", campus) or int(campus) > 2**64 - 1:
        abort(400, "Choose a valid campus.")
    return values, int(campus)


@blueprint.post("/session/<mode>")
def create_session(mode):
    if mode not in ("login", "signup"):
        abort(404)
    if mode == "login":
        retry_after = reserve_login_attempt()
        if retry_after is not None:
            minutes = (retry_after + 59) // 60
            unit = "minute" if minutes == 1 else "minutes"
            response = jsonify(error=f"Too many sign-in attempts. Try again in about {minutes} {unit}.")
            response.headers["Retry-After"] = str(retry_after)
            return response, 429
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "Enter an email and password.")
    email, password = data.get("email"), data.get("password")
    if not isinstance(email, str) or not isinstance(password, str):
        abort(400, "Enter an email and password.")
    email = email.strip().lower()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email) or len(email) > 254:
        abort(400, "Enter a valid email.")
    if mode == "signup" and not strong_password(password):
        abort(400, PASSWORD_REQUIREMENTS)
    if not 1 <= len(password) <= MAX_PASSWORD_LENGTH:
        abort(400, "Enter a valid password.")

    if mode == "signup":
        details, requested_campus = registration_details(data)

    connection = db()
    with connection.cursor() as cursor:
        if mode == "signup":
            user_id = str(uuid4())
            if requested_campus is not None:
                cursor.execute("SELECT id FROM campus WHERE id = %s", (requested_campus,))
                if cursor.fetchone() is None:
                    abort(400, "Choose a valid campus.")
            try:
                cursor.execute(
                    """INSERT INTO tbl_users
                       (id, email, password_hash, first_name, middle_name, last_name, position)
                       VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                    (user_id, email, generate_password_hash(password), *details),
                )
            except pymysql.IntegrityError as error:
                if error.args[0] != 1062:
                    raise
                abort(409, "Unable to register this email.")
            if requested_campus is not None:
                cursor.execute(
                    "INSERT INTO registration_campus_requests (user_id, campus_id) VALUES (%s, %s)",
                    (user_id, requested_campus),
                )
        else:
            cursor.execute("SELECT id, password_hash FROM tbl_users WHERE email = %s", (email,))
            user = cursor.fetchone()
            if not user or not verify_password(user["password_hash"], password):
                abort(401, "Invalid email or password.")
            cursor.execute("SELECT id FROM tbl_users WHERE id = %s AND is_enabled = 1 FOR UPDATE", (user["id"],))
            if not cursor.fetchone():
                abort(401, "Invalid email or password.")
            user_id = user["id"]
        previous = request.cookies.get(COOKIE)
        if previous:
            cursor.execute("DELETE FROM sessions WHERE token_hash = %s", (token_hash(previous),))
        token = secrets.token_urlsafe(32)
        cursor.execute(
            """INSERT INTO sessions (token_hash, user_id, expires_at)
               VALUES (%s, %s, UTC_TIMESTAMP() + INTERVAL 7 DAY)""",
            (token_hash(token), user_id),
        )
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
