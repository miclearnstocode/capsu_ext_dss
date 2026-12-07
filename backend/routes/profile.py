from flask import Blueprint, abort, g, jsonify, request

from backend.auth import authenticated
from backend.db import db
from backend.routes.lookups import campus_column


blueprint = Blueprint("profile", __name__)


PROFILE_FIELDS = ("first_name", "middle_name", "last_name", "avatar_url", "position")


@blueprint.route("/profile", methods=["GET", "PATCH"])
@authenticated
def profile():
    with db().cursor() as cursor:
        if request.method == "PATCH":
            data = request.get_json(silent=True)
            if not isinstance(data, dict) or any(
                data.get(field) is not None and (
                    not isinstance(data[field], str) or len(data[field]) > (2048 if field == "avatar_url" else 255)
                ) for field in PROFILE_FIELDS
            ):
                abort(400, "Invalid profile details.")
            fields = [field for field in PROFILE_FIELDS if field in data]
            if fields:
                assignments = ", ".join(f"{field} = %s" for field in fields)
                cursor.execute(
                    f"UPDATE tbl_users SET {assignments} WHERE id = %s",
                    (*(data[field] for field in fields), g.user["id"]),
                )
                db().commit()
        campus = campus_column(cursor)
        cursor.execute(
            f"""SELECT u.id, u.username, u.first_name, u.middle_name, u.last_name,
                      u.avatar_url, u.campus_id, c.{campus} AS campus, u.role, u.position
               FROM tbl_users u LEFT JOIN campus c ON c.id = u.campus_id
               WHERE u.id = %s""", (g.user["id"],),
        )
        return jsonify(cursor.fetchone())
