#!/usr/bin/env python3
"""Validate and normalize an exact Vercel deployment URL."""

from __future__ import annotations

import re
import sys
from urllib.parse import urlsplit


def normalize_vercel_deployment_url(raw_url: str) -> str:
    if raw_url != raw_url.strip() or any(
        character in raw_url for character in ("\r", "\n", "\x00")
    ):
        raise ValueError("deployment URL contains whitespace or control characters")

    try:
        parsed = urlsplit(raw_url)
        port = parsed.port
    except ValueError as error:
        raise ValueError(f"deployment URL is malformed: {error}") from error

    hostname = parsed.hostname or ""
    if (
        parsed.scheme != "https"
        or parsed.username is not None
        or parsed.password is not None
        or port is not None
        or re.fullmatch(
            r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app",
            hostname,
        )
        is None
        or parsed.path not in ("", "/")
        or parsed.query
        or parsed.fragment
    ):
        raise ValueError(
            "smoke target must be an exact HTTPS *.vercel.app deployment URL"
        )

    return f"https://{hostname}"


def main() -> int:
    if len(sys.argv) != 2:
        print(
            "usage: validate-vercel-deployment-url.py <deployment-url>",
            file=sys.stderr,
        )
        return 2

    try:
        print(normalize_vercel_deployment_url(sys.argv[1]))
    except ValueError as error:
        print(f"invalid Vercel deployment URL: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
