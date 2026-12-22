import sys
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path

import pymysql
from dotenv import load_dotenv
from flask import Flask, current_app, jsonify
from flask.json.provider import DefaultJSONProvider
from werkzeug.exceptions import HTTPException

# Support running python app.py from the backend directory.
if __name__ == "__main__" and not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend import commands
from backend.db import close_db
from backend.routes import admin_management, attachments, evaluators, forms, google_sign_in, lookups, notifications, profile, reports, sessions, submissions, training


class ISOJSONProvider(DefaultJSONProvider):
    @staticmethod
    def default(value):
        if isinstance(value, Decimal):
            return float(value)
        if isinstance(value, datetime):
            return value.replace(tzinfo=timezone.utc).isoformat()
        if isinstance(value, date):
            return value.isoformat()
        return DefaultJSONProvider.default(value)


def create_app():
    load_dotenv(Path(__file__).with_name(".env"))
    app = Flask(__name__)
    app.json = ISOJSONProvider(app)
    app.config["MAX_CONTENT_LENGTH"] = 20 * 1024 * 1024
    app.teardown_appcontext(close_db)
    app.register_error_handler(HTTPException, http_error)
    app.register_error_handler(pymysql.MySQLError, database_error)

    for module in (sessions, google_sign_in, profile, evaluators, admin_management, lookups, forms, training, attachments, notifications, reports, submissions):
        app.register_blueprint(module.blueprint)

    for command in (commands.init_db, commands.import_supabase, commands.purge_sessions, commands.purge_login_limits, commands.deliver_verification_emails):
        app.cli.add_command(command)

    return app


def http_error(error):
    return jsonify(error=error.description), error.code


def database_error(error):
    current_app.logger.exception("MySQL request failed")
    return jsonify(error="Database operation failed"), 503


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5400)
