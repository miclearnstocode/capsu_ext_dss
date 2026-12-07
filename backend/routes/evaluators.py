import re
from uuid import uuid4

from flask import Blueprint, abort, g, jsonify, request
from pymysql import IntegrityError
from werkzeug.security import generate_password_hash

from backend.auth import authenticated
from backend.db import db
from backend.password_policy import PASSWORD_REQUIREMENTS, strong_password


blueprint = Blueprint("evaluators", __name__)


@blueprint.route("/evaluators", methods=["GET", "POST"])
@authenticated
def evaluators():
    if g.user["role"] != "Admin":
        abort(403)
    connection = db()
    with connection.cursor() as cursor:
        if request.method == "GET":
            cursor.execute(
                """SELECT id, first_name, last_name, email FROM tbl_users
                   WHERE role = 'Evaluator' ORDER BY last_name, first_name, id"""
            )
            return jsonify(cursor.fetchall())

        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            abort(400, "Provide evaluator account details.")
        first, last, email = (data.get(key) for key in ("first_name", "last_name", "email"))
        password = data.get("password")
        if not all(isinstance(value, str) and value.strip() for value in (first, last, email)):
            abort(400, "Enter the evaluator's first name, last name, and email.")
        first, last, email = first.strip(), last.strip(), email.strip().lower()
        if len(first) > 255 or len(last) > 255:
            abort(400, "Names must be 255 characters or fewer.")
        if len(email) > 254 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            abort(400, "Enter a valid email.")
        if not isinstance(password, str) or not strong_password(password):
            abort(400, PASSWORD_REQUIREMENTS)

        password_hash = generate_password_hash(password)
        cursor.execute("SHOW COLUMNS FROM tbl_users LIKE 'id'")
        auto_id = "auto_increment" in cursor.fetchone()["Extra"]
        account_id = None if auto_id else str(uuid4())
        try:
            cursor.execute(
                """INSERT INTO tbl_users (id, first_name, last_name, email, password_hash, role)
                   VALUES (%s, %s, %s, %s, %s, 'Evaluator')""",
                (account_id, first, last, email, password_hash),
            )
        except IntegrityError as error:
            if error.args[0] != 1062:
                raise
            abort(409, "An account already uses that email.")
        account_id = cursor.lastrowid if auto_id else account_id
    connection.commit()
    return jsonify(id=account_id, first_name=first, last_name=last, email=email), 201


@blueprint.get("/evaluators/decisions")
@authenticated
def evaluator_decisions():
    if g.user["role"] != "Admin":
        abort(403)
    before = request.args.get("before", type=int)
    with db().cursor() as cursor:
        cursor.execute(
            """SELECT id, evaluator_name, submission_type, submission_id,
                      previous_status, decision, remarks, decided_at
               FROM evaluator_decision_log"""
            + (" WHERE id < %s" if before is not None else "")
            + " ORDER BY id DESC LIMIT 51",
            (before,) if before is not None else (),
        )
        rows = cursor.fetchall()
    return jsonify(items=rows[:50], next_before=rows[49]["id"] if len(rows) > 50 else None)
