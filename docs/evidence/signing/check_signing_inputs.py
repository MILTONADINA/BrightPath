#!/usr/bin/env python3
"""Read-only source checks for SIGNING-READINESS-20261207.md; not a release gate."""
import collections
import csv
import hashlib
import io
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[3]
RECEIPT = "docs/product/receipts/PENDING-CELLS-126-FIRST_SCHOOL_PORTAL_V1-DRAFT.md"
SHEET = "docs/product/owner-decisions/PENDING_CELLS_DISPOSITION_SHEET_20261129.md"
RECON = "docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json"
REGISTER = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
R2 = "docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md"
ANSWER = "docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md"


def digest(path):
    return hashlib.sha256((ROOT / path).read_bytes()).hexdigest()


def table(text):
    return [
        [cell.strip() for cell in line.strip("|").split("|")]
        for line in text.splitlines()
        if re.match(r"^\| \d+ \|", line)
    ]


def pending_cells():
    receipt = table((ROOT / RECEIPT).read_text())
    sheet = table((ROOT / SHEET).read_text())
    recon = json.loads((ROOT / RECON).read_text())
    pending = [cell for cell in recon["cells"] if cell["reconciled"].startswith("PENDING")]
    assert [int(row[0]) for row in receipt] == list(range(1, 127)), "receipt numbering"
    assert [int(row[0]) for row in sheet] == list(range(1, 127)), "sheet numbering"
    receipt_set = {(row[1], "BP-GLOBAL-" + row[2]) for row in receipt}
    sheet_set = {(row[1], row[2]) for row in sheet}
    recon_set = {(cell["row_or_control"], "BP-GLOBAL-" + cell["criterion"]) for cell in pending}
    assert len(receipt_set) == len(sheet_set) == len(recon_set) == 126
    assert receipt_set == sheet_set == recon_set, "receipt/sheet/reconciliation membership"
    assert all(row[3] == "APPLIES" for row in receipt), "receipt disposition"
    assert all(row[9] == "APPLIES" for row in sheet), "sheet disposition"
    assert all("#" + sheet_row[8] in receipt_row[5] for receipt_row, sheet_row in zip(receipt, sheet))
    by_id = collections.defaultdict(list)
    for row in csv.DictReader(io.StringIO((ROOT / REGISTER).read_text())):
        by_id[row["requirement_id"]].append(row)
    for requirement, criterion in receipt_set:
        rows = by_id[requirement]
        assert rows, requirement + " missing"
        assert all(row["BP_GLOBAL_AC_" + criterion[-3:]] == "PENDING" for row in rows)
    groups = collections.Counter(row[8] for row in sheet)
    assert list(groups.values()) == [2, 4, 1, 5, 16, 2, 8, 16, 8, 16, 24, 12, 12]
    statuses = collections.Counter(cell["status"] for cell in pending)
    assert statuses == {"DISAGREE": 78, "K14_ONLY": 48}
    return receipt, groups


def main():
    cells, groups = pending_cells()
    print("PENDING126: receipt=126 unique=126 sheet=126 reconciliation=126 APPLIES=126 N/A=0 nonpending=0")
    print("PENDING126 GROUPS: " + " ".join(f"{key}={value}" for key, value in groups.items()))
    print("PENDING126: 78 DISAGREE + 48 K14_ONLY; membership and group references match")
    for path, expected in [
        ("docs/evidence/fixq-pending-cells-126-20261129.md", "402fbe3140b1dbdd6a4fa6337f000adf2cb5a89a0ebf5e17f05162d2e47bb2ea"),
        (SHEET, "601b4c75dc46ecb9868d4ea2856e5835f942b91e0b6951c4d6935319311c939f"),
    ]:
        actual = digest(path)
        assert actual == expected, path + " binding drift"
        print(f"PENDING126 BINDING MATCH: {actual}  {path}")
    r2 = (ROOT / R2).read_text()
    section = r2.split("## 5. Exact digests", 1)[1].split("## 6.", 1)[0]
    inputs = re.findall(r"\| `(?:<set>|origin/dev):([^`]+)` \| `([0-9a-f]{64})` \|", section)
    assert len(inputs) == 23
    changed = [(path, bound, digest(path)) for path, bound in inputs if digest(path) != bound]
    print(f"PROFILE-R2: section 5 matches={len(inputs) - len(changed)}/{len(inputs)}")
    for path, bound, actual in changed:
        print(f"PROFILE-R2 STALE: {path} bound={bound} actual={actual}")
    answer_binding = re.search(r"\| `" + re.escape(ANSWER) + r"` \| `([0-9a-f]{64})` \|", r2)
    assert answer_binding is not None, "R2 answer-sheet binding missing"
    bound_answer = answer_binding[1]
    print(f"PROFILE-R2 ANSWER: bound={bound_answer} actual={digest(ANSWER)}")
    register = list(csv.DictReader(io.StringIO((ROOT / REGISTER).read_text())))
    for number in [5, 6, 790, 791, 792, 793]:
        row = register[number - 2]
        count = sum(value == "PENDING" for key, value in row.items() if key.startswith("BP_GLOBAL_AC_"))
        print(f"REGISTER line={number} {row['requirement_id']} PENDING={count}")
    for path in [
        "docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md",
        "docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md",
    ]:
        status = next(line for line in (ROOT / path).read_text().splitlines() if "**Status:**" in line)
        print(f"NATIVE STATUS: {path}: {status}")
    approval = "docs/architecture/native-release-profile-approval.json"
    print(f"NATIVE APPROVAL EXISTS: {(ROOT / approval).exists()}")
    print("SOURCE AUDIT COMPLETE: no test, signature, activation or production-readiness claim")


if __name__ == "__main__":
    main()
