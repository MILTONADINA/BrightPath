#!/usr/bin/env python3
"""Offline/streaming log projection for opt-in, observation-only fail2ban jails.

Reads stdin only; never opens Docker, application config, credentials or sockets.
Only the fixed event name, UTC second and validated source address leave the parser.
"""
import argparse
import datetime as dt
import ipaddress
import json
import math
import re
import sys

UTC = dt.timezone.utc
ANSI = re.compile(r"\x1b\[[0-9;]*m")
NEST = re.compile(r"^\[Nest\] \d+\s+- .+?\s+WARN \[RolesGuard\] (\{.*\})$")
SCANNER = re.compile(r"^/(?:\.env(?:\.[a-zA-Z0-9_-]+)?|wp-login\.php|admin\.php|\.git(?:/.*)?|backup\.(?:zip|sql|tar\.gz))/?$")
LOGIN = "/api/v1/auth/web-session/login"
MAX_LINE = 262144


def address(value):
    if not isinstance(value, str) or "%" in value:
        raise ValueError("invalid address")
    ip = ipaddress.ip_address(value)
    return ip.ipv4_mapped if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped else ip


def stamp(value):
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if not math.isfinite(value):
            raise ValueError("invalid timestamp")
        return dt.datetime.fromtimestamp(value, UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    if isinstance(value, str):
        # Docker uses RFC3339 nanoseconds; Python 3.9 only accepts microseconds.
        iso = value.replace("Z", "+00:00")
        iso = re.sub(r"(\.\d{6})\d{1,3}(?=[+-])", r"\1", iso)
        parsed = dt.datetime.fromisoformat(iso)
        if parsed.tzinfo is not None:
            return parsed.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    raise ValueError("missing timestamp")


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON key")
        result[key] = value
    return result


def decode(line):
    return json.loads(line, object_pairs_hook=unique_object)


def unwrap(line):
    """Accept bare Caddy JSON, Docker json-file envelopes or docker logs -t lines."""
    timestamp = None
    if re.match(r"^\d{4}-\d\d-\d\dT", line):
        timestamp, line = line.split(" ", 1)
    try:
        entry = decode(line)
    except json.JSONDecodeError:
        entry = None
    if isinstance(entry, dict) and "log" in entry:
        timestamp = entry.get("time")
        line = entry["log"]
        if not isinstance(line, str):
            raise ValueError("invalid Docker envelope")
        try:
            entry = decode(line)
        except json.JSONDecodeError:
            entry = None
    if isinstance(entry, dict):
        return entry, timestamp
    match = NEST.fullmatch(ANSI.sub("", line).strip())
    if match:
        return decode(match[1]), timestamp
    return {}, timestamp


def source_ip(request, mode, trusted_peers):
    peer = address(request.get("remote_ip"))
    if mode == "peer":
        return peer
    if not any(peer in network for network in trusted_peers):
        raise ValueError("untrusted tunnel peer")
    headers = request.get("headers", {})
    if not isinstance(headers, dict):
        raise ValueError("invalid headers")
    values = [v for k, v in headers.items() if k.lower() == "cf-connecting-ip"]
    if len(values) != 1 or not isinstance(values[0], list) or len(values[0]) != 1:
        raise ValueError("missing or ambiguous Cloudflare address")
    return address(values[0][0])


def normalize(line, mode="peer", trusted_peers=()):
    """Return a safe line or None; unattributed backend events NEVER gain an IP."""
    if len(line) > MAX_LINE:
        return None
    try:
        entry, outer_time = unwrap(line)
        if entry.get("event") == "authz_denied":
            if set(entry) != {"event", "route", "reason", "request_id"}:
                return None
            if not all(isinstance(entry[k], str) for k in entry):
                return None
            return f"{stamp(outer_time)} bp_intrusion event=backend_authz_denied source=unattributed"
        logger = entry.get("logger", "")
        if not isinstance(logger, str) or not re.fullmatch(r"http\.log\.access(?:\.[a-zA-Z0-9_-]+)?", logger):
            return None
        request = entry.get("request")
        if not isinstance(request, dict):
            return None
        uri, method, status = request.get("uri"), request.get("method"), entry.get("status")
        if not isinstance(uri, str) or type(status) is not int:
            return None
        # Strip a query defensively; deployed Caddy already deletes it. Never echo it.
        path = uri.split("?", 1)[0]
        if path == LOGIN and method == "POST" and status in (401, 429):
            event = "login_failure"
        elif method in ("GET", "HEAD", "POST") and SCANNER.fullmatch(path):
            # SPA fallback often returns 200 for a scanner path. Status is immaterial.
            event = "scanner_path"
        elif path.startswith("/api/v1/") and path != LOGIN and status == 403 and method in ("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"):
            event = "api_forbidden"
        else:
            return None
        source = source_ip(request, mode, trusted_peers)
        return f"{stamp(entry.get('ts'))} bp_intrusion event={event} source={source}"
    except (ValueError, TypeError, OverflowError, OSError, RecursionError):
        # No raw content or exception text: either may contain a credential or PII.
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, choices=("peer", "cloudflare"))
    parser.add_argument("--trusted-peer", action="append", default=[], metavar="CIDR")
    args = parser.parse_args()
    try:
        peers = [ipaddress.ip_network(value, strict=True) for value in args.trusted_peer]
    except ValueError:
        parser.error("trusted peers must be canonical IP networks")
    if args.source == "cloudflare" and not peers:
        parser.error("cloudflare mode requires explicit trusted tunnel peers")
    matched = ignored = 0
    while True:
        line = sys.stdin.readline(MAX_LINE + 1)
        if not line:
            break
        if len(line) > MAX_LINE:
            while line and not line.endswith("\n"):
                line = sys.stdin.readline(MAX_LINE + 1)
            ignored += 1
            continue
        result = normalize(line, args.source, peers)
        if result is not None:
            print(result, flush=True)
            matched += 1
        else:
            ignored += 1
    print(f"intrusion-normalize matched={matched} ignored={ignored}", file=sys.stderr)


if __name__ == "__main__":
    main()
