"""Read-only checks for the PROFILE-R2 answer-sheet documentation packet."""
import hashlib
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SHEET = ROOT / "docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md"
RECEIPT = ROOT / "docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md"
sheet = SHEET.read_text()
receipt = RECEIPT.read_text()
headings = re.findall(r"^## (\d+)\. (.+)$", sheet, re.M)
assert [int(n) for n, _ in headings] == list(range(1, 28))
assert len(sheet.splitlines()[:10]) == 10
sections = re.split(r"^## \d+\. ", sheet, flags=re.M)[1:]
owner = [i for i, section in enumerate(sections, 1) if "\nOWNER-ONLY\n" in section]
# Committed sheet: 27 questions; 4 owner answers (1-4) and 3 platform defaults
# (14, 15, 17) are recorded, so only question 27 is still OWNER-ONLY and open.
assert owner == [27], owner
answered = [i for i, sec in enumerate(sections, 1) if "OWNER ANSWER (provenance, not a signature): APPLIES\n" in sec]
decided = [i for i, sec in enumerate(sections, 1) if "\nDECIDED AS PLATFORM DEFAULT (CTO under the owner's delegation; provenance above)\n" in sec]
assert answered == [1, 2, 3, 4] and decided == [14, 15, 17], (answered, decided)
assert sheet.count("\nRecommended answer: ") == 19
for i, section in enumerate(sections, 1):
    assert "Candidates:\n" in section and "What accepting it changes:" in section
    question = headings[i - 1][1].split(" [", 1)[0]
    assert "BP-" not in question and "K14" not in question and "F96" not in question
    if i in answered or i in decided:
        assert "\nAnswer: " in section, i
        continue
    recommendation = re.search(r"(?:Recommended answer|Default): (.+?)\n\n", section, re.S)
    assert recommendation and len(recommendation[1].splitlines()) <= 3, i
    if i in owner:
        assert "restrictive default until answered" in recommendation[1]
        assert "cost:" in section
print("ANSWER_SHEET_COUNTS questions=27 recommendations=19 provenance=4 platform_defaults=3 owner_only_open=1")

quotes = 0
for match in re.finditer(r"([\w./-]+):(\d+)(?:-(\d+))?: “([^”]+)”", sheet):
    path, first, last, quote = match.groups()
    lines = (ROOT / path).read_text().splitlines()
    span = " ".join(lines[int(first) - 1:int(last or first)])
    assert " ".join(quote.split()) in " ".join(span.split()), match.group(0)
    quotes += 1
assert quotes == 72
print(f"QUOTE_CHECK checked={quotes} mismatches=0")

old = subprocess.check_output(["git", "show", "8057c24eb6:" + str(RECEIPT.relative_to(ROOT))], cwd=ROOT, text=True)
def questions(text):
    return re.findall(r"^\d+\. .+$", text.split("## For the owner, at signing\n", 1)[1].split("## 9. Owner block", 1)[0], re.M)
# The receipt now lists 27 numbered questions; the first 24 are those of the old
# 24-question receipt, word for word (25-27 are the row 50 additions).
assert len(questions(receipt)) == 27 and questions(receipt)[:24] == questions(old)
assert "Status: DRAFT — NOT SIGNED\n" in receipt
assert "| Owner name | |\n| Date | |" in receipt
print("RECEIPT_CHECK numbered_questions=27 (first 24 unchanged); status=DRAFT — NOT SIGNED; owner_block=blank")

section5 = receipt.split("## 5. Exact digests", 1)[1].split("## 6.", 1)[0]
pins = re.findall(r"\| `(?:<set>|origin/dev):([^`]+)` \| `([0-9a-f]{64})` \|", section5)
assert len(pins) == 23
for path, expected in pins:
    assert hashlib.sha256((ROOT / path).read_bytes()).hexdigest() == expected, path
assert pins == re.findall(r"\| `(?:<set>|origin/dev):([^`]+)` \| `([0-9a-f]{64})` \|", old.split("## 5. Exact digests", 1)[1].split("## 6.", 1)[0])
print("BOUND_INPUT_CHECK existing_pins=23 unchanged_and_matching=23")
digest = hashlib.sha256(SHEET.read_bytes()).hexdigest()
assert f"| `{SHEET.relative_to(ROOT)}` | `{digest}` |" in receipt
assert "accepts the recommended answers exactly as written" in receipt
print(f"ANSWER_SHEET_DIGEST {digest} receipt_binding=MATCH")
print("DOC_PACKET_CHECK OK; no implementation, signature readiness or activation claim")
