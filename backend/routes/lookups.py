from flask import Blueprint, jsonify

from backend.auth import authenticated
from backend.db import db


blueprint = Blueprint("lookups", __name__)


@blueprint.get("/campuses")
@authenticated
def campuses():
    with db().cursor() as cursor:
        cursor.execute("SELECT id, campus FROM campus ORDER BY campus")
        return jsonify(cursor.fetchall())


@blueprint.get("/quarters")
@authenticated
def quarters():
    with db().cursor() as cursor:
        cursor.execute("SELECT id, `quarter`, `year` FROM quarter ORDER BY `year` DESC, `quarter` DESC")
        return jsonify(cursor.fetchall())


@blueprint.get("/registration/campuses")
def registration_campuses():
    with db().cursor() as cursor:
        cursor.execute("SELECT CAST(id AS CHAR) AS id, campus FROM campus ORDER BY campus")
        return jsonify(cursor.fetchall())
