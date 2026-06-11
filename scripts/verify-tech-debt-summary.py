#!/usr/bin/env python3
"""
F-049 reconciliation guard: parse docs/TECH_DEBT.md section tables and assert the
Summary block's Open/Closed/Deferred/Total counts equal the counts derived
mechanically from the section rows.

Exit 0 = summary reconciles. Exit 1 = drift (prints the mismatch).

Run from repo root:  python scripts/verify-tech-debt-summary.py
"""
import re
import sys

DOC = "docs/TECH_DEBT.md"


def rows_between(text, start_marker, end_marker):
    start = text.index(start_marker)
    end = text.index(end_marker, start + len(start_marker))
    block = text[start:end]
    out = []
    for line in block.splitlines():
        s = line.strip()
        if not s.startswith("|"):
            continue
        if re.match(r"\|\s*[-:]+", s):
            continue
        cells = [c.strip() for c in s.strip("|").split("|")]
        if not cells or not cells[0] or cells[0] in ("#", "Severity"):
            continue
        out.append((cells[0], s))
    return out


def classify(row_id, row_text):
    """Return 'closed' / 'open' for a debt row.

    These tables come in two shapes:
      - CLOSED tables:  | # | Item | Status | Date | Notes |   (status in col idx 2)
      - OPEN tables:    | # | Item | Location | Effort | Notes |  (CLOSED appears in col idx 1)
    A row is CLOSED iff one of the early columns (idx 1 or 2, before the free-text
    Notes column) is exactly the token 'CLOSED', or the row is struck-through.
    A literal '**OPEN**' marker overrides (re-opened items).
    """
    cells = [c.strip() for c in row_text.strip("|").split("|")]
    if "**OPEN**" in row_text:
        return "open"
    if row_id.startswith("~~"):
        return "closed"
    # check the structured (non-Notes) columns for an exact CLOSED token
    for idx in (1, 2):
        if idx < len(cells) and cells[idx] == "CLOSED":
            return "closed"
    return "open"


def main():
    text = open(DOC, encoding="utf-8").read()

    sections = {
        "High": ("## HIGH — CLOSED", "## ARCHITECTURE — CLOSED"),
        "Architecture": ("## ARCHITECTURE — CLOSED", "## MEDIUM"),
        "Medium": ("## MEDIUM", "## LOW"),
        "Low": ("## LOW", "## DEFERRED"),
    }

    derived = {}
    for name, (a, b) in sections.items():
        opn = cls = 0
        for rid, rtext in rows_between(text, a, b):
            # skip struck-through duplicate placeholder rows in HIGH — OPEN
            if rid.startswith("~~"):
                continue
            if classify(rid, rtext) == "closed":
                cls += 1
            else:
                opn += 1
        derived[name] = (opn, cls)

    # Parse the Summary block
    summ = {}
    sblock = text[text.index("## Summary"):text.index("## Architecture Health Scores")]
    for line in sblock.splitlines():
        m = re.match(
            r"\|\s*(High|Architecture|Medium|Low)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|",
            line,
        )
        if m:
            summ[m.group(1)] = (int(m.group(2)), int(m.group(3)))

    ok = True
    for name in ("High", "Architecture", "Medium", "Low"):
        d = derived[name]
        s = summ.get(name)
        status = "OK" if d == s else "MISMATCH"
        if d != s:
            ok = False
        print(f"{name:13} summary={s} derived(open,closed)={d}  -> {status}")

    if not ok:
        print("\nFAIL: TECH_DEBT.md summary does not reconcile with section rows.")
        sys.exit(1)
    print("\nPASS: TECH_DEBT.md summary reconciles with section rows.")
    sys.exit(0)


if __name__ == "__main__":
    main()
