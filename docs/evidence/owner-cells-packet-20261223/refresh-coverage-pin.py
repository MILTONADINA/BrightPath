#!/usr/bin/env python3
"""Refresh the register digest in backend/src/common/full-platform-coverage-register.ts.

The pin value only, taken from the register's current bytes; no family state
changes. Local only: reads and writes two files under --root, no network.
"""
import argparse
import hashlib
from pathlib import Path
import re
import sys

REGISTER = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
TARGET = "backend/src/common/full-platform-coverage-register.ts"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    root = Path(parser.parse_args().root).resolve()
    new = hashlib.sha256((root / REGISTER).read_bytes()).hexdigest()
    path = root / TARGET
    text, count = re.subn(r"(FULL_PLATFORM_REGISTER_SOURCE_SHA256 =\s*')[0-9a-f]{64}(')",
                          lambda m: m.group(1) + new + m.group(2), path.read_text(encoding="utf-8"))
    if count != 1:
        print(f"REFUSING: expected one register pin in {TARGET}, found {count}")
        return 1
    path.write_text(text, encoding="utf-8")
    print(f"coverage register pin -> {new[:12]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
