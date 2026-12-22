from flask import Blueprint, abort, g, jsonify, request

from backend.auth import account_display_name, authenticated
from backend.db import db
from backend.routes.submissions import submission_status_counts


blueprint = Blueprint("admin_management", __name__, url_prefix="/admin-management")


@blueprint.before_request
@authenticated
def require_admin():
    if g.user["role"] != "Admin":
        abort(403, "Only administrators can access account management and monitoring.")


@blueprint.get("/accounts")
def accounts():
    with db().cursor() as cursor:
        cursor.execute(
            """SELECT id, email, first_name, last_name, role, is_enabled
               FROM tbl_users ORDER BY role, last_name, first_name, id"""
        )
        return jsonify(cursor.fetchall())


@blueprint.patch("/accounts/<account_id>")
def account_status(account_id):
    data = request.get_json(silent=True)
    enabled = data.get("enabled") if isinstance(data, dict) else None
    if not isinstance(enabled, bool):
        abort(400, "Choose whether to enable or disable this account.")
    if len(account_id) > 36:
        abort(404)
    actor = g.user["id"]
    if not enabled and str(actor) == account_id:
        abort(400, "You cannot disable your own account.")

    connection = db()
    with connection.cursor() as cursor:
        # Lock enabled admins in the same order so two admins cannot disable each other.
        cursor.execute("SELECT id FROM tbl_users WHERE role = 'Admin' AND is_enabled = 1 ORDER BY id FOR UPDATE")
        if actor not in {row["id"] for row in cursor.fetchall()}:
            abort(403)
        cursor.execute(
            "SELECT id FROM tbl_users WHERE id = %s FOR UPDATE",
            (account_id,),
        )
        account = cursor.fetchone()
        if not account or str(account["id"]) != account_id:
            abort(404, "Account not found.")
        if not enabled and account["id"] == actor:
            abort(400, "You cannot disable your own account.")
        cursor.execute("UPDATE tbl_users SET is_enabled = %s WHERE id = %s", (enabled, account["id"]))
        if not enabled:
            cursor.execute("DELETE FROM sessions WHERE user_id = %s", (account["id"],))
    connection.commit()
    return jsonify(id=account["id"], is_enabled=enabled)


@blueprint.get("/submission-status")
def submission_status():
    quarters, forms = submission_status_counts(request.args.get("quarter", ""))
    return jsonify(quarters=quarters, forms=forms)


@blueprint.get("/notifications")
def user_notifications():
    before = request.args.get("before", type=int)
    read = request.args.get("read", "")
    if read not in ("", "read", "unread"):
        abort(400, "Choose a valid read status.")
    filters, parameters = ["u.role <> 'Admin'"], []
    if before is not None:
        filters.append("n.id < %s")
        parameters.append(before)
    if read:
        filters.append("n.read_by_user = %s")
        parameters.append(read)
    with db().cursor() as cursor:
        cursor.execute(
            f"""SELECT n.id, n.submission_type, n.submission_id, n.status, n.reason,
                       n.read_by_user, n.created_at, u.email AS recipient_email, u.role AS recipient_role,
                       u.first_name, u.last_name
                FROM submission_notifications n JOIN tbl_users u ON u.id = n.notified_to
                WHERE {' AND '.join(filters)} ORDER BY n.id DESC LIMIT 51""",
            parameters,
        )
        rows = cursor.fetchall()
    items = rows[:50]
    for item in items:
        item["recipient_name"] = account_display_name(item)
        del item["first_name"], item["last_name"]
    return jsonify(items=items, next_before=items[-1]["id"] if len(rows) > 50 else None)
