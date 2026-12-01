import os

import pymysql
from flask import g
from pymysql.cursors import DictCursor


def db():
    if "db" not in g:
        g.db = pymysql.connect(
            host=os.getenv("MYSQL_HOST", "127.0.0.1"),
            port=int(os.getenv("MYSQL_PORT", "3306")),
            user=os.getenv("MYSQL_USER", "root"),
            password=os.getenv("MYSQL_PASSWORD", ""),
            database=os.getenv("MYSQL_DATABASE", "extension_dss"),
            charset="utf8mb4",
            cursorclass=DictCursor,
            init_command="SET time_zone = '+00:00'",
            ssl_ca=os.getenv("MYSQL_SSL_CA"),
            ssl_verify_identity=bool(os.getenv("MYSQL_SSL_CA")),
            connect_timeout=5,
        )
    return g.db


def close_db(_error):
    connection = g.pop("db", None)
    if connection:
        connection.close()
