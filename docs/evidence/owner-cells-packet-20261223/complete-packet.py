#!/usr/bin/env python3
"""Name the degraded-network evidence and re-bind the row 17 draft (before the owner signs).

    python3 docs/evidence/owner-cells-packet-20261223/complete-packet.py \
        apps/portal/src/<path>.degraded.test.tsx

Engineering runs this, then commits the two files it changed for review:
  * the draft: its EVIDENCE-DEGRADED-PORTAL line names the test, and its
    register row takes the register's current bytes (refused unless cells.patch
    still applies, so both cells are still PENDING);
  * scripts/sign-owner-receipt.py: ROW17_DRAFT_SHA256 takes the new draft bytes.
Run it again with the same path after the register moves on dev. It never
touches the register, a receipt or a patch, reads no key and signs nothing.
"""
import hashlib
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[3]
PACKET = "docs/evidence/owner-cells-packet-20261223"
DRAFT = PACKET + "/OWNER-CELLS-ROW17.draft.md"
TOOL = "scripts/sign-owner-receipt.py"
REGISTER = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"


def refuse(reason: str) -> None:
    raise SystemExit("REFUSING: " + reason)


def replace_once(text: str, pattern: str, value: str, what: str) -> str:
    new, count = re.subn(pattern, lambda _: value, text, flags=re.M)
    if count != 1:
        refuse("expected exactly one " + what + ", found " + str(count))
    return new


def main() -> None:
    if len(sys.argv) != 2:
        refuse("usage: complete-packet.py apps/portal/src/<path>.degraded.test.tsx")
    path = sys.argv[1]
    if not re.fullmatch(r"apps/portal/src/[A-Za-z0-9_./-]+\.degraded\.test\.tsx", path) or ".." in path:
        refuse(path + " is not an apps/portal/src/**.degraded.test.tsx path")
    test = ROOT / path
    if not test.is_file() or not re.search(r"SubjectVersionsPage['\"]", test.read_text()):
        refuse(path + " does not exist or does not import SubjectVersionsPage")
    if subprocess.run(["git", "apply", "--check", PACKET + "/cells.patch"], cwd=ROOT).returncode != 0:
        refuse("cells.patch no longer applies: rebuild it and have it reviewed before re-binding")
    draft = (ROOT / DRAFT).read_text()
    draft = replace_once(draft, r"^- EVIDENCE-DEGRADED-PORTAL: .*$", "- EVIDENCE-DEGRADED-PORTAL: `" + path + "`",
                         "evidence line")
    register = hashlib.sha256((ROOT / REGISTER).read_bytes()).hexdigest()
    draft = replace_once(draft, r"^\| `" + re.escape(REGISTER) + r" \(before cells\.patch\)` \| `[0-9a-f]{64}` \|$",
                         "| `" + REGISTER + " (before cells.patch)` | `" + register + "` |", "register row")
    digest = hashlib.sha256(draft.encode()).hexdigest()
    tool = replace_once((ROOT / TOOL).read_text(), r'^ROW17_DRAFT_SHA256 = "[0-9a-f]{64}"$',
                        'ROW17_DRAFT_SHA256 = "' + digest + '"', "draft pin in " + TOOL)
    (ROOT / DRAFT).write_text(draft)
    (ROOT / TOOL).write_text(tool)
    print("BOUND: " + DRAFT + " sha256 " + digest + "; now run: python3 " + TOOL + " OWNER-CELLS-ROW17 show")


if __name__ == "__main__":
    main()
