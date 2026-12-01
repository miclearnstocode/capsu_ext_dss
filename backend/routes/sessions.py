import re
import secrets
from uuid import uuid4

import pymysql
from flask import Blueprint, abort, g, jsonify, request
from werkzeug.security import generate_password_hash

from backend.auth import COOKIE, authenticated, token_hash, verify_password
from backend.db import db


blueprint = Blueprint("sessions", __name__)


@blueprint.post("/session/<mode>")
def create_session(mode):
    if mode not in ("login", "signup"):
        abort(404)
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "Enter an email and password.")
    email, password = data.get("email"), data.get("password")
    if not isinstance(email, str) or not isinstance(password, str):
        abort(400, "Enter an email and password.")
    email = email.strip().lower()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email) or len(email) > 254:
        abort(400, "Enter a valid email.")
    if not 1 <= len(password) <= 128 or (mode == "signup" and len(password) < 8):
        abort(400, "Use a password between 8 and 128 characters.")

    connection = db()
    with connection.cursor() as cursor:
        if mode == "signup":
            user_id = str(uuid4())
            try:
                cursor.execute(
                    "INSERT INTO tbl_users (id, email, password_hash) VALUES (%s, %s, %s)",
                    (user_id, email, generate_password_hash(password)),
                )
            except pymysql.IntegrityError as error:
                if error.args[0] != 1062:
                    raise
                abort(409, "Unable to register this email.")
        else:
            cursor.execute("SELECT id, password_hash FROM tbl_users WHERE email = %s", (email,))
            user = cursor.fetchone()
            if not user or not verify_password(user["password_hash"], password):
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
