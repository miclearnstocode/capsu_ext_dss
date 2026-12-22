import json
import os
import re
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import pymysql
from flask import Blueprint, abort, current_app, jsonify, request

from backend.auth import COOKIE, new_account_id, token_hash
from backend.db import db
from backend.routes.sessions import (
    check_registration_campus,
    issue_session,
    registration_campus,
    registration_role,
)


blueprint = Blueprint("google_sign_in", __name__)


def google_profile(code, verifier):
    client_id = os.getenv("GOOGLE_OAUTH_CLIENT_ID")
    client_secret = os.getenv("GOOGLE_OAUTH_CLIENT_SECRET")
    redirect_uri = os.getenv("GOOGLE_OAUTH_REDIRECT_URI")
    if not all((client_id, client_secret, redirect_uri)):
        abort(503, "Google sign-in is unavailable.")
    form = urlencode({
        "client_id": client_id,
        "client_secret": client_secret,
        "redirect_uri": redirect_uri,
        "grant_type": "authorization_code",
        "code": code,
        "code_verifier": verifier,
    }).encode()
    endpoint = "token"
    try:
        with urlopen(Request("https://oauth2.googleapis.com/token", data=form), timeout=10) as response:
            access_token = json.load(response)["access_token"]
        endpoint = "userinfo"
        profile_request = Request(
            "https://openidconnect.googleapis.com/v1/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        with urlopen(profile_request, timeout=10) as response:
            profile = json.load(response)
    except HTTPError as error:
        try:
            details = json.load(error)
            reason = details.get("error") if isinstance(details, dict) else None
        except (OSError, ValueError):
            reason = None
        finally:
            error.close()
        current_app.logger.warning("Google OAuth %s returned HTTP %s", endpoint, error.code)
        if endpoint == "token" and reason == "invalid_grant":
            abort(400, "Google sign-in could not complete. Start a new sign-in from the app.")
        if endpoint == "token" and reason in ("invalid_client", "redirect_uri_mismatch", "unauthorized_client"):
            abort(503, "Google rejected the app's sign-in configuration.")
        abort(502, "Unable to verify your Google account. Please try again.")
    except (URLError, TimeoutError) as error:
        cause = error.reason if isinstance(error, URLError) else error
        current_app.logger.warning("Google OAuth %s connection failed (%s)", endpoint, type(cause).__name__)
        abort(503, "The app server could not connect to Google. Please try again.")
    except (OSError, ValueError, KeyError, TypeError) as error:
        current_app.logger.warning("Google OAuth %s response could not be read (%s)", endpoint, type(error).__name__)
        abort(502, "Unable to verify your Google account. Please try again.")

    if not isinstance(profile, dict):
        abort(502, "Google did not return a valid account profile.")
    subject, email = profile.get("sub"), profile.get("email")
    if not isinstance(subject, str) or not re.fullmatch(r"[!-~]{1,255}", subject):
        abort(502, "Google did not return a valid account identifier.")
    if (
        profile.get("email_verified") is not True
        or not isinstance(email, str)
        or len(email) > 254
        or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email)
    ):
        abort(400, "Use a Google account with a verified email address.")
    return subject, email.lower(), profile


@blueprint.post("/session/google")
def google_session():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or data.get("mode") not in ("login", "register", "link"):
        abort(400, "Start Google sign-in again.")
    mode, code, verifier = data["mode"], data.get("code"), data.get("verifier")
    if (
        not isinstance(code, str) or not 1 <= len(code) <= 2048
        or not isinstance(verifier, str) or not re.fullmatch(r"[A-Za-z0-9_-]{43}", verifier)
    ):
        abort(400, "Start Google sign-in again.")

    campus = registration_campus(data) if mode == "register" else None
    selected_role = registration_role(data) if mode == "register" else None
    previous = request.cookies.get(COOKIE)
    if mode == "link" and not previous:
        abort(401, "Sign in before connecting your Google account.")
    subject, email, profile = google_profile(code, verifier)
    if mode == "register" and (
        profile.get("hd") != "capsu.edu.ph" or email.rsplit("@", 1)[-1] != "capsu.edu.ph"
    ):
        abort(403, "Register using your CAPSU Google account (@capsu.edu.ph).")

    connection = db()
    try:
        with connection.cursor() as cursor:
            if mode == "link":
                cursor.execute(
                    """SELECT u.id, u.role, u.email, u.google_sub FROM tbl_users u
                       JOIN sessions s ON s.user_id = u.id
                       WHERE s.token_hash = %s AND s.expires_at > UTC_TIMESTAMP()
                         AND u.is_enabled = 1 FOR UPDATE""",
                    (token_hash(previous),),
                )
                user = cursor.fetchone()
                if not user:
                    abort(401, "Sign in before connecting your Google account.")
                if user["email"].lower() != email:
                    abort(400, "Choose the Google account with the same email as your CAPSU account.")
                if user["google_sub"] and user["google_sub"] != subject:
                    abort(409, "A Google account is already connected to this CAPSU account.")
                cursor.execute("UPDATE tbl_users SET google_sub = %s WHERE id = %s", (subject, user["id"]))
            else:
                cursor.execute(
                    "SELECT id, role, is_enabled FROM tbl_users WHERE google_sub = %s FOR UPDATE",
                    (subject,),
                )
                user = cursor.fetchone()
                if user and not user["is_enabled"]:
                    abort(403, "This account is disabled.")
                if not user:
                    if mode == "login":
                        abort(404, "Google is not connected to an account. Register with Google or connect it from My Account.")
                    check_registration_campus(cursor, campus)
                    account_id = new_account_id(cursor)
                    first_name, last_name = profile.get("given_name"), profile.get("family_name")
                    cursor.execute(
                        """INSERT INTO tbl_users (id, email, google_sub, first_name, last_name, role, campus_id)
                           VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                        (account_id, email, subject,
                         first_name[:255] if isinstance(first_name, str) else None,
                         last_name[:255] if isinstance(last_name, str) else None, selected_role, campus),
                    )
                    user = {"id": cursor.lastrowid if account_id is None else account_id, "role": selected_role}
            token = issue_session(cursor, user["id"])
        connection.commit()
    except pymysql.IntegrityError as error:
        if error.args[0] != 1062:
            raise
        abort(409, "An account already uses this email or Google account. Sign in to your existing account first.")
    return jsonify(token=token, role=user["role"]), 201
