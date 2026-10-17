#!/usr/bin/env python3
"""Select and strictly validate the target for the ZAP workflow."""

from __future__ import annotations

import os
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit


HOSTNAME = re.compile(
    r"(?=.{1,253}\Z)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)"
    r"(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*\Z"
)
SHELL_METACHARACTERS = frozenset(";&|`$<>(){}[]\\\"'*?!#")


def error(message: str) -> int:
    print(f"::error::{message}", file=sys.stderr)
    return 2


def contains_forbidden_text(value: str) -> str | None:
    decoded = unquote(value)
    if any(ord(character) < 32 or ord(character) == 127 for character in decoded):
        return "control characters (including CR/LF)"
    if any(character in SHELL_METACHARACTERS for character in decoded):
        return "shell metacharacters"
    if value != value.strip() or any(character.isspace() for character in value):
        return "whitespace"
    return None


def parse_allowed_hosts(raw_hosts: str) -> tuple[set[str] | None, str | None]:
    forbidden = contains_forbidden_text(raw_hosts)
    if forbidden:
        return None, f"DAST_ALLOWED_HOSTS contains forbidden {forbidden}"

    hosts = {host.strip().lower() for host in raw_hosts.split(",") if host.strip()}
    if not hosts:
        return None, "DAST_ALLOWED_HOSTS is empty; refusing an unallowlisted scan"
    invalid = sorted(host for host in hosts if not HOSTNAME.fullmatch(host))
    if invalid:
        return None, f"DAST_ALLOWED_HOSTS contains invalid hostname(s): {', '.join(invalid)}"
    return hosts, None


def validate_target(target: str, allowed_hosts: set[str]) -> str | None:
    forbidden = contains_forbidden_text(target)
    if forbidden:
        return f"target URL contains forbidden {forbidden}"

    try:
        parsed = urlsplit(target)
        port = parsed.port
    except ValueError as exception:
        return f"target URL is malformed: {exception}"

    if parsed.scheme != "https":
        return "target URL must use https"
    if not parsed.hostname or not HOSTNAME.fullmatch(parsed.hostname.lower()):
        return "target URL must contain a valid DNS hostname"
    if parsed.username is not None or parsed.password is not None:
        return "target URL must not contain user information"
    if port not in (None, 443):
        return "target URL may only use the default HTTPS port"
    if parsed.query or parsed.fragment:
        return "target URL must not contain a query or fragment"
    if parsed.hostname.lower() not in allowed_hosts:
        return f"target hostname {parsed.hostname.lower()} is not allowlisted"
    return None


def main() -> int:
    dispatch_target = os.environ.get("DISPATCH_TARGET_URL", "")
    configured_target = os.environ.get("CONFIGURED_TARGET_URL", "")
    target = dispatch_target or configured_target
    if not target:
        return error(
            "No scan target. Pass target_url or configure DAST_TARGET_URL; "
            "refusing to report success without scanning."
        )

    allowed_hosts, allowlist_error = parse_allowed_hosts(
        os.environ.get("DAST_ALLOWED_HOSTS", "")
    )
    if allowlist_error or allowed_hosts is None:
        return error(allowlist_error or "invalid DAST_ALLOWED_HOSTS")

    target_error = validate_target(target, allowed_hosts)
    if target_error:
        return error(target_error)

    output_path = os.environ.get("GITHUB_OUTPUT", "")
    if not output_path:
        return error("GITHUB_OUTPUT is unavailable; cannot publish a safe target")

    with Path(output_path).open("a", encoding="utf-8", newline="\n") as output:
        output.write(f"url={target}\n")
    print(f"Scanning allowlisted target: {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
