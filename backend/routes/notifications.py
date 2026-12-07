from flask import Blueprint, g, jsonify, request

from backend.auth import authenticated
from backend.db import db


blueprint = Blueprint("notifications", __name__)


@blueprint.route("/notifications", methods=["GET", "PATCH"])
@authenticated
def notifications():
    with db().cursor() as cursor:
        if request.method == "PATCH":
            cursor.execute(
                "UPDATE submission_notifications SET read_by_user = 'read' WHERE notified_to = %s",
                (g.user["id"],),
            )
            db().commit()
            return "", 204
        limit = request.args.get("limit", type=int)
        cursor.execute(
            """SELECT id, submission_id, status, reason, created_at, read_by_user,
                      submission_type AS form, '' AS campus
               FROM submission_notifications WHERE notified_to = %s
               ORDER BY created_at DESC, id DESC""" + (" LIMIT %s" if limit is not None else ""),
            (g.user["id"], max(1, min(limit, 100))) if limit is not None else (g.user["id"],),
        )
        items = cursor.fetchall()
        cursor.execute(
            "SELECT COUNT(*) AS unread FROM submission_notifications WHERE notified_to = %s AND read_by_user = 'unread'",
            (g.user["id"],),
        )
        return jsonify(items=items, unread=cursor.fetchone()["unread"])
