#!/usr/bin/env python3
"""Refresh only PROFILE-R2's current-byte pins; never settle work or sign.

The canonical K14 writer is reconcile.py. Historical section-2/origin/dev
review bindings stay immutable. The inventory compares HEAD with the worktree.
"""
import argparse
import ast
import csv
import hashlib
from pathlib import Path
import re
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
RECEIPT = "docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md"
SIGNER = "scripts/sign-owner-receipt.py"
GATES = "scripts/ci-local-gates.sh"
STATUS_TEST = "backend/src/release-catalogue/release-catalogue-rows-views.repo-contract.test.ts"
TOOL = "docs/product/release-profiles/k14-tools/reconcile.py"
PIN = re.compile(r"(^\| [^|]+ \| `<set>:([^`]+)` \| `)([0-9a-f]{64})(` \|)", re.M)
SIGNER_PIN = re.compile(r'("pins": \{PROFILE_R2: ")([0-9a-f]{64})("\})')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def head(path):
    return subprocess.check_output(["git", "show", "HEAD:" + path], cwd=ROOT)


def inventory(receipt, signer, gates, status):
    spec = next(match.group(3) for match in PIN.finditer(receipt.decode())
                if match.group(2) == "docs/product/PRODUCT_SPEC.md")
    floor = re.search(r"scripts/sign-owner-receipt.test.mjs (\d+)", gates.decode()).group(1)
    return {"PRODUCT_SPEC": spec, "profile_receipt_digest": SIGNER_PIN.search(signer.decode()).group(2),
            "gate_floor": floor, "repo_contract_status_pin_test_sha256": sha(status)}


def evidence():
    """Source-bound evidence search on this branch and the local dev ref."""
    sources = [
        ("1", "docs/evidence/r2-applicability-drafts-independent-review.md", "acceptance evidence remains PARTIAL"),
        ("2", "docs/evidence/r2-locale-drafts-independent-review.md", "four canonical cells remain PENDING"),
        ("3", "docs/evidence/r2-existing-roster-http-proof.md", "item 3c remains PARTIAL"),
        ("4", RECEIPT, "Owner first decides"),
        ("5", "docs/evidence/profile-r2-packet-status-20261202.md", "the row stays PARTIAL with scope_gap until OWNER Q22"),
        ("6", "docs/evidence/r2-control-drafts-ac001-007-review.md", "exact artifact-set response/key evidence and competent review/receipt"),
        ("7", RECEIPT, "carry recommended answers awaiting the owner's"),
        ("8", RECEIPT, "commit. No merge, production approval or owner act was performed here."),
        ("9", RECEIPT, "## 9. Owner block (blank; completed only by the owner)"),
    ]
    for ref in ("origin/dev", "HEAD"):
        for item, path, needle in sources:
            text = subprocess.check_output(["git", "show", ref + ":" + path], cwd=ROOT).decode()
            found = [(number, line) for number, line in enumerate(text.splitlines(), 1) if needle in line]
            if len(found) != 1:
                raise RuntimeError("ambiguous evidence for item " + item + " at " + ref + ":" + path)
            commit = subprocess.check_output(["git", "log", "-1", "--format=%h", ref, "--", path], cwd=ROOT).decode().strip()
            number, line = found[0]
            print("ITEM " + item + " ref=" + ref + " commit=" + commit + " " + path + ":" + str(number) + " | " + line.strip())
    rows = csv.DictReader((ROOT / "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv").read_text().splitlines())
    for row in rows:
        if row["requirement_id"] in {"BP-ACADEMIC-LEVEL-001", "BP-ACADEMIC-SUBJECT-001",
                                     "BP-ENROLMENT-BATCH-001", "BP-LEARNER-ONBOARD-001",
                                     "BP-LEARNER-ONBOARD-BATCH-001", "BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001"}:
            cells = [value for name, value in row.items() if name.startswith("BP_GLOBAL_AC_")]
            print("REGISTER " + row["requirement_id"] + " PENDING=" + str(cells.count("PENDING")) + "/" + str(len(cells)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--evidence", action="store_true")
    args = parser.parse_args()
    if args.evidence:
        evidence()
        return
    before = inventory(*(head(path) for path in (RECEIPT, SIGNER, GATES, STATUS_TEST)))
    if args.write:
        subprocess.run([sys.executable, "-B", TOOL], cwd=ROOT, check=True)
        receipt = (ROOT / RECEIPT).read_text()
        matches = list(PIN.finditer(receipt))
        if len(matches) != 8:
            raise RuntimeError("expected exactly eight current <set> input pins")
        rebound = PIN.sub(lambda match: match.group(1) + sha((ROOT / match.group(2)).read_bytes())
                          + match.group(4), receipt)
        # Only digest values can change; no status, checklist or answer edit.
        if PIN.sub(lambda match: match.group(1) + "DIGEST" + match.group(4), receipt) != PIN.sub(
                lambda match: match.group(1) + "DIGEST" + match.group(4), rebound):
            raise RuntimeError("rebind would change non-digest text")
        signer = (ROOT / SIGNER).read_text()
        if len(SIGNER_PIN.findall(signer)) != 1:
            raise RuntimeError("expected one PROFILE-R2 signer pin")
        signer = SIGNER_PIN.sub(lambda match: match.group(1) + sha(rebound.encode()) + match.group(3), signer)
        ast.parse(signer)
        (ROOT / RECEIPT).write_text(rebound)
        (ROOT / SIGNER).write_text(signer)
        subprocess.run([sys.executable, "-B", TOOL, "--check"], cwd=ROOT, check=True)
        print("PIN WRITERS: reconcile.py regenerated K14 outputs; profile-r2-rebind.py refreshed eight <set> pins and the signer receipt digest only")
    after = inventory(*((ROOT / path).read_bytes() for path in (RECEIPT, SIGNER, GATES, STATUS_TEST)))
    for name in before:
        print("PIN " + name + " before=" + before[name] + " after=" + after[name])
    print("PROFILE CONTENT: " + sha(head("docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md"))
          + " -> " + sha((ROOT / "docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md").read_bytes()))
    for match in PIN.finditer((ROOT / RECEIPT).read_text()):
        path, pinned = match.group(2), match.group(3)
        actual = sha((ROOT / path).read_bytes())
        print("INPUT " + path + " pinned=" + pinned + " actual=" + actual)


if __name__ == "__main__":
    main()
