import hashlib
import hmac
import ipaddress
import os
from collections import OrderedDict
from math import ceil
from threading import Lock
from time import monotonic

from flask import request

from backend.db import db

LOGIN_ATTEMPT_LIMIT = 20
ACCOUNT_ATTEMPT_LIMIT = 5
LOGIN_WINDOW_MINUTES = 15
MAX_CACHED_BLOCKS = 4096
blocked_until = OrderedDict()
cache_lock = Lock()


def _account_key(email):
    return f"acct:{hashlib.sha256(email.encode('utf-8')).hexdigest()[:40]}"


def _cached_block_remaining(key, started):
    with cache_lock:
        expires = blocked_until.get(key, 0)
        if started < expires:
            blocked_until.move_to_end(key)
            return ceil(expires - started)
        blocked_until.pop(key, None)
    return None


def _cache_block(key, started, remaining):
    if remaining <= 0:
        return
    # Start before the database call so the cache cannot extend the database window.
    with cache_lock:
        blocked_until[key] = started + remaining
        blocked_until.move_to_end(key)
        if len(blocked_until) > MAX_CACHED_BLOCKS:
            blocked_until.popitem(last=False)


def _increment_attempts(key, limit):
    connection = db()
    with connection.cursor() as cursor:
        cursor.execute(
            """INSERT INTO login_attempt_limits (ip_address, attempt_count, expires_at)
               VALUES (%s, 1, UTC_TIMESTAMP(6) + INTERVAL %s MINUTE)
               ON DUPLICATE KEY UPDATE
                 attempt_count = IF(expires_at <= UTC_TIMESTAMP(6), 1, LEAST(attempt_count + 1, %s)),
                 expires_at = IF(expires_at <= UTC_TIMESTAMP(6),
                                 UTC_TIMESTAMP(6) + INTERVAL %s MINUTE, expires_at)""",
            (key, LOGIN_WINDOW_MINUTES, limit + 1, LOGIN_WINDOW_MINUTES),
        )
        cursor.execute(
            """SELECT attempt_count,
                      TIMESTAMPDIFF(MICROSECOND, UTC_TIMESTAMP(6), expires_at) AS microseconds
               FROM login_attempt_limits WHERE ip_address = %s""",
            (key,),
        )
        row = cursor.fetchone()
    connection.commit()
    return row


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


def _check_lock(key, limit):
    started = monotonic()
    cached = _cached_block_remaining(key, started)
    if cached is not None:
        return cached

    with db().cursor() as cursor:
        cursor.execute(
            """SELECT attempt_count,
                      TIMESTAMPDIFF(MICROSECOND, UTC_TIMESTAMP(6), expires_at) AS microseconds
               FROM login_attempt_limits
               WHERE ip_address = %s AND expires_at > UTC_TIMESTAMP(6)""",
            (key,),
        )
        row = cursor.fetchone()
    if row and row["attempt_count"] >= limit:
        remaining = row["microseconds"] / 1_000_000
        _cache_block(key, started, remaining)
        return max(1, ceil(remaining))
    return None


def _record_failure(key, limit):
    started = monotonic()
    row = _increment_attempts(key, limit)
    if row["attempt_count"] >= limit:
        _cache_block(key, started, row["microseconds"] / 1_000_000)


def check_ip_lock():
    """Return seconds to wait if the client IP is blocked due to failed login attempts."""
    return _check_lock(client_ip(), LOGIN_ATTEMPT_LIMIT)


def record_ip_failure():
    """Record a failed login attempt for the client IP."""
    _record_failure(client_ip(), LOGIN_ATTEMPT_LIMIT)


def check_account_lock(email):
    """Return seconds to wait if the account is locked due to failed login attempts."""
    return _check_lock(_account_key(email), ACCOUNT_ATTEMPT_LIMIT)


def record_account_failure(email):
    """Record a failed login attempt for the given account."""
    _record_failure(_account_key(email), ACCOUNT_ATTEMPT_LIMIT)


def clear_account_failures(cursor, email):
    """Clear failed login attempts for the given account after a successful login."""
    key = _account_key(email)
    with cache_lock:
        blocked_until.pop(key, None)
    cursor.execute("DELETE FROM login_attempt_limits WHERE ip_address = %s", (key,))
