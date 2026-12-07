from flask import Blueprint, abort, current_app, g, jsonify, request
from pymysql import MySQLError

from backend.auth import authenticated, campus_scope
from backend.db import db
from backend.verification_mail import deliver_one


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
    reason = data.get("reason", "")
    if not isinstance(reason, str) or len(reason.strip()) > 2000:
        abort(400, "Enter a reason of up to 2,000 characters.")
    reason = reason.strip()
    if status == "Rejected" and not reason:
        abort(400, "Enter a reason for rejecting this submission.")

    connection = db()
    with connection.cursor() as cursor:
        cursor.execute(
            """SELECT f.submitted_by, f.status, u.email, a.training FROM tbl_forms f
               JOIN tbl_users u ON u.id = f.submitted_by
               LEFT JOIN form_training l ON l.form_id = f.id
               LEFT JOIN a1_tbl_trainings a ON a.id = l.training_id
               WHERE f.id = %s FOR UPDATE""", (form_id,),
        )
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
            """INSERT INTO tbl_notifications (form_id, status, reason, notified_to, notified_by)
               VALUES (%s, %s, %s, %s, %s)""", (form_id, status, reason or None, form["submitted_by"], g.user["id"]),
        )
        notification_id = cursor.lastrowid
        body = f"Training submission #{form_id} ({form['training'] or 'Training activity'}) was {status.lower()}."
        if reason:
            body += f"\n\nReview note: {reason}"
        cursor.execute(
            """INSERT INTO verification_email_outbox (notification_id, recipient, subject, body)
               VALUES (%s, %s, %s, %s)""",
            (notification_id, form["email"], f"CAPSU training submission #{form_id}: {status}", body),
        )
    connection.commit()
    try:
        deliver_one(notification_id)
    except MySQLError:
        connection.rollback()
        current_app.logger.exception("Unable to process verification email for notification %s", notification_id)
    return "", 204
