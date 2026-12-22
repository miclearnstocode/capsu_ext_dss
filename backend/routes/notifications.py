from collections import defaultdict

from flask import Blueprint, g, jsonify, request

from backend.auth import account_display_name, authenticated
from backend.db import db
from backend.routes.submissions import TABLE_FIELDS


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
        items_by_form = defaultdict(list)
        for item in items:
            item["submitter_name"] = None
            if item["form"] in TABLE_FIELDS:
                items_by_form[item["form"]].append(item)

        for table, form_items in items_by_form.items():
            ids = tuple(dict.fromkeys(item["submission_id"] for item in form_items))
            placeholders = ", ".join(["%s"] * len(ids))
            cursor.execute(
                f"""SELECT s.submission_id, u.first_name, u.last_name
                    FROM `{table}` s JOIN tbl_users u ON u.id = s.user_id
                    WHERE s.submission_id IN ({placeholders})""",
                ids,
            )
            names = {row["submission_id"]: account_display_name(row) for row in cursor.fetchall()}
            for item in form_items:
                item["submitter_name"] = names.get(item["submission_id"])

        cursor.execute(
            "SELECT COUNT(*) AS unread FROM submission_notifications WHERE notified_to = %s AND read_by_user = 'unread'",
            (g.user["id"],),
        )
        return jsonify(items=items, unread=cursor.fetchone()["unread"])
