import hmac
import ipaddress
import os
from collections import OrderedDict
from math import ceil
from threading import Lock
from time import monotonic

from flask import request

from backend.db import db

LOGIN_ATTEMPT_LIMIT = 5
LOGIN_WINDOW_MINUTES = 15
MAX_CACHED_BLOCKS = 4096
blocked_until = OrderedDict()
cache_lock = Lock()


def client_ip():
    secret = os.getenv("LOGIN_PROXY_SECRET")
    supplied_secret = request.headers.get("X-Capsu-Login-Proxy", "")
    raw_ip = request.remote_addr
    if secret and hmac.compare_digest(secret.encode(), supplied_secret.encode()):
        raw_ip = request.headers.get("X-Capsu-Client-IP") or raw_ip
    try:
        address = ipaddress.ip_address(raw_ip)
    except ValueError:
        return "unknown"
    if isinstance(address, ipaddress.IPv6Address) and address.ipv4_mapped:
        return str(address.ipv4_mapped)
    return address.compressed.split("%", 1)[0]


def reserve_login_attempt():
    """Reserve an attempt under a row lock and return seconds to wait if blocked."""
    address = client_ip()
    started = monotonic()
    with cache_lock:
        expires = blocked_until.get(address, 0)
        if started < expires:
            blocked_until.move_to_end(address)
            return ceil(expires - started)
        blocked_until.pop(address, None)

    connection = db()
    with connection.cursor() as cursor:
        cursor.execute(
            """INSERT INTO login_attempt_limits (ip_address, attempt_count, expires_at)
               VALUES (%s, 1, UTC_TIMESTAMP(6) + INTERVAL %s MINUTE)
               ON DUPLICATE KEY UPDATE
                 attempt_count = IF(expires_at <= UTC_TIMESTAMP(6), 1, LEAST(attempt_count + 1, %s)),
                 expires_at = IF(expires_at <= UTC_TIMESTAMP(6),
                                 UTC_TIMESTAMP(6) + INTERVAL %s MINUTE, expires_at)""",
            (address, LOGIN_WINDOW_MINUTES, LOGIN_ATTEMPT_LIMIT + 1, LOGIN_WINDOW_MINUTES),
        )
        cursor.execute(
            """SELECT attempt_count,
                      TIMESTAMPDIFF(MICROSECOND, UTC_TIMESTAMP(6), expires_at) AS microseconds
               FROM login_attempt_limits WHERE ip_address = %s""",
            (address,),
        )
        limit = cursor.fetchone()
    connection.commit()
    if limit["attempt_count"] > LOGIN_ATTEMPT_LIMIT:
        remaining = limit["microseconds"] / 1_000_000
        if remaining > 0:
            # Start before the database call so the cache cannot extend the database window.
            with cache_lock:
                blocked_until[address] = started + remaining
                blocked_until.move_to_end(address)
                if len(blocked_until) > MAX_CACHED_BLOCKS:
                    blocked_until.popitem(last=False)
        return max(1, ceil(remaining))
    return None
