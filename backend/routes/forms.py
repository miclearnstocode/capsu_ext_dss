from flask import Blueprint, abort, g, jsonify, request

from backend.auth import authenticated, campus_scope
from backend.db import db


blueprint = Blueprint("forms", __name__)


@blueprint.get("/forms")
@authenticated
def forms():
    scope, params = campus_scope("campus_id")
    with db().cursor() as cursor:
        cursor.execute(f"SELECT * FROM tbl_forms WHERE {scope} ORDER BY created_at DESC, id DESC", params)
        return jsonify(cursor.fetchall())


@blueprint.post("/forms/<int:form_id>/review")
@authenticated
def review(form_id):
    if g.user["role"] != "Admin":
        abort(403)
    data = request.get_json(silent=True)
    status = data.get("status") if isinstance(data, dict) else None
    if status not in ("Approved", "Rejected"):
        abort(400, "Invalid review decision.")
    with db().cursor() as cursor:
        cursor.execute("SELECT submitted_by, status FROM tbl_forms WHERE id = %s FOR UPDATE", (form_id,))
        form = cursor.fetchone()
        if not form:
            abort(404)
        if form["status"] != "Pending":
            abort(409, "This form has already been reviewed.")
        cursor.execute(
            """UPDATE tbl_forms SET status = %s, document_status = %s, latest_change = UTC_TIMESTAMP()
               WHERE id = %s""", (status, status, form_id),
        )
        cursor.execute(
            """INSERT INTO tbl_activity_log (form_id, action, document_status, done_by)
               VALUES (%s, %s, %s, %s)""", (form_id, f"{status} by Approver", status, g.user["id"]),
        )
        cursor.execute(
            """INSERT INTO tbl_notifications (form_id, status, notified_to, notified_by)
               VALUES (%s, %s, %s, %s)""", (form_id, status, form["submitted_by"], g.user["id"]),
        )
    db().commit()
    return "", 204
