"""Read-only checks for the PROFILE-R2 row 50 addendum (questions 25-27)."""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SHEET = ROOT / "docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md"
RECEIPT = ROOT / "docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md"
sheet = SHEET.read_text()
receipt = RECEIPT.read_text()
headings = re.findall(r"^## (\d+)\. (.+)$", sheet, re.M)
assert [int(n) for n, _ in headings] == list(range(1, 28))
sections = re.split(r"^## \d+\. ", sheet, flags=re.M)[1:]
owner = [i for i, sec in enumerate(sections, 1) if "\nOWNER-ONLY\n" in sec]
assert owner == [1, 2, 3, 4, 14, 15, 17, 27], owner
assert sheet.count("\nRecommended answer: ") == 19
for i, sec in enumerate(sections, 1):
    assert "Candidates:\n" in sec and "What accepting it changes:" in sec
    rec = re.search(r"(?:Recommended answer|Default): (.+?)\n\n", sec, re.S)
    assert rec and len(rec[1].splitlines()) <= 3, i
    if i in owner:
        assert "restrictive default until answered" in rec[1] and "cost:" in sec
assert "Questions: 27" in sheet and "Recommended answers: 19" in sheet
assert "accepts these 19 recommendations" in sheet
assert "covers questions 1–27" in sheet
print("ANSWER_SHEET_COUNTS questions=27 recommendations=19 owner_only=8")
n = 0
for m in re.finditer(r"([\w./-]+):(\d+)(?:-(\d+))?: “([^”]+)”", sheet):
    path, a, b, q = m.groups()
    lines = Path(path if path.startswith("/") else ROOT / path).read_text().splitlines()
    span = " ".join(lines[int(a) - 1:int(b or a)])
    assert " ".join(q.split()) in " ".join(span.split()), m.group(0)
    n += 1
print(f"QUOTE_CHECK checked={n} mismatches=0")
assert "Status: DRAFT — NOT SIGNED\n" in receipt and "| Owner name | |\n| Date | |" in receipt
sec8 = " ".join(receipt.split("## 8.", 1)[1].split("## For the owner", 1)[0].split())
for k in ("questions 25 (the enrolment date", "26 (the durable replay", "27 (OWNER-ONLY"):
    assert k in sec8, k
digest = hashlib.sha256(SHEET.read_bytes()).hexdigest()
assert f"| `{SHEET.relative_to(ROOT)}` | `{digest}` |" in receipt
print(f"RECEIPT_CHECK DRAFT—NOT SIGNED; section8 names 25,26,27; sheet digest {digest} MATCH")
print("ADDENDUM_CHECK OK")
