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
                "UPDATE tbl_notifications SET read_by_user = 'read' WHERE notified_to = %s",
                (g.user["id"],),
            )
            db().commit()
            return "", 204
        limit = request.args.get("limit", type=int)
        cursor.execute(
            """SELECT n.id, n.status, n.reason, n.created_at, n.read_by_user, f.form, c.campus
               FROM tbl_notifications n JOIN tbl_forms f ON f.id = n.form_id
               JOIN campus c ON c.id = f.campus_id WHERE n.notified_to = %s
               ORDER BY n.created_at DESC, n.id DESC""" + (" LIMIT %s" if limit is not None else ""),
            (g.user["id"], max(1, min(limit, 100))) if limit is not None else (g.user["id"],),
        )
        items = cursor.fetchall()
        cursor.execute(
            "SELECT COUNT(*) AS unread FROM tbl_notifications WHERE notified_to = %s AND read_by_user = 'unread'",
            (g.user["id"],),
        )
        return jsonify(items=items, unread=cursor.fetchone()["unread"])
