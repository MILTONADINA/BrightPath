#!/usr/bin/env python3
"""Refresh the register's single pin in docs/architecture/BLUEPRINT_RECONCILIATION.json.

Pin values only: the requirement path/sha256 entries naming
docs/product/PRODUCT_REQUIREMENT_REGISTER.csv take the register's current
bytes, and manifest_id is recomputed with the reconciliation tool's own
sha256_value. No candidate, classification or disposition changes. Local only:
reads and writes two files under --root, no network. Used to build cells.patch
in a scratch copy (procedure of commits 74603b1550 and a154a7bea2).
"""
import argparse
import hashlib
import importlib.util
import json
import re
import sys
from pathlib import Path

REGISTER = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
TARGET = "docs/architecture/BLUEPRINT_RECONCILIATION.json"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    root = Path(parser.parse_args().root).resolve()
    spec = importlib.util.spec_from_file_location(
        "bpr", root / "scripts/masterpiece/blueprint_reconciliation.py")
    module = importlib.util.module_from_spec(spec)
    sys.dont_write_bytecode = True
    spec.loader.exec_module(module)
    new = hashlib.sha256((root / REGISTER).read_bytes()).hexdigest()
    path = root / TARGET
    text = path.read_text(encoding="utf-8")
    pattern = re.compile(r'("path":"' + re.escape(REGISTER) + r'","sha256":")([0-9a-f]{64})(")')
    olds = {m.group(2) for m in pattern.finditer(text)}
    if len(olds) != 1:
        print(f"REFUSING: expected one register pin value, found {sorted(olds)}")
        return 1
    text = pattern.sub(lambda m: m.group(1) + new + m.group(3), text)
    manifest = json.loads(text)
    old_id = manifest["manifest_id"]
    new_id = module.sha256_value({k: v for k, v in manifest.items() if k != "manifest_id"})
    if text.count('"manifest_id":"' + old_id + '"') != 1:
        print("REFUSING: manifest_id not found exactly once")
        return 1
    text = text.replace('"manifest_id":"' + old_id + '"', '"manifest_id":"' + new_id + '"')
    path.write_text(text, encoding="utf-8")
    print(f"register pin {next(iter(olds))[:12]} -> {new[:12]}; manifest_id {old_id[:12]} -> {new_id[:12]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
