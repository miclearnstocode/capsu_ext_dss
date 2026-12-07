from flask import Blueprint, jsonify

from backend.auth import authenticated
from backend.db import db


blueprint = Blueprint("lookups", __name__)


def campus_column(cursor):
    cursor.execute("SHOW COLUMNS FROM campus LIKE 'campus'")
    return "campus" if cursor.fetchone() else "name"


@blueprint.get("/campuses")
@authenticated
def campuses():
    with db().cursor() as cursor:
        column = campus_column(cursor)
        cursor.execute(f"SELECT id, {column} AS campus FROM campus ORDER BY campus")
        return jsonify(cursor.fetchall())


def quarter_options(cursor):
    cursor.execute("SELECT * FROM quarter ORDER BY id")
    rows = cursor.fetchall()
    if rows and "name" in rows[0]:
        return [{"id": row["id"], "label": row["name"]} for row in rows]
    return [
        {"id": row["id"], "quarter": row["quarter"], "year": row["year"]}
        for row in sorted(rows, key=lambda row: (row["year"], row["quarter"]), reverse=True)
    ]


@blueprint.get("/quarters")
@authenticated
def quarters():
    with db().cursor() as cursor:
        return jsonify(quarter_options(cursor))


@blueprint.get("/registration/campuses")
def registration_campuses():
    with db().cursor() as cursor:
        column = campus_column(cursor)
        cursor.execute(f"SELECT CAST(id AS CHAR) AS id, {column} AS campus FROM campus ORDER BY campus")
        return jsonify(cursor.fetchall())
