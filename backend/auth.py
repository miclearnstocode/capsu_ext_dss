import hashlib
from functools import wraps

import bcrypt
from flask import abort, g, request
from werkzeug.security import check_password_hash

from backend.db import db


COOKIE = "capsu_session"


def token_hash(token):
    return hashlib.sha256(token.encode()).digest()


def verify_password(password_hash, password):
    if password_hash.startswith(("$2a$", "$2b$", "$2y$")):
        try:
            return bcrypt.checkpw(password.encode()[:72], password_hash.encode())
        except ValueError:
            return False
    return check_password_hash(password_hash, password)


def authenticated(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        token = request.cookies.get(COOKIE)
        if not token:
            abort(401)
        with db().cursor() as cursor:
            cursor.execute(
                """SELECT u.id, u.email, u.role, u.campus_id FROM sessions s
                   JOIN tbl_users u ON u.id = s.user_id
                   WHERE s.token_hash = %s AND s.expires_at > UTC_TIMESTAMP() AND u.is_enabled = 1""",
                (token_hash(token),),
            )
            g.user = cursor.fetchone()
        if not g.user:
            abort(401)
        return view(*args, **kwargs)
    return wrapped


def campus_scope(column):
    if g.user["role"] == "Admin":
        return "1 = 1", ()
    return f"{column} = %s", (g.user["campus_id"],)
