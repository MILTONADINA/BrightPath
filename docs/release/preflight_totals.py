"""Report-only V1 preflight totals; never grants release or lifecycle authority.

Run from the repository root with a dated measurement JSON, or --selftest.
The embedded tests exercise the same acceptance function used by the CLI.
"""

import copy
import json
import re
import sys
import unittest
from hashlib import sha256
from pathlib import Path

STATUSES = ("MET", "PARTIAL", "NOT MET", "NOT APPLICABLE")
CHECKLIST = Path("docs/architecture/PREFLIGHT_CHECKLIST.md")
INVENTORY = Path("docs/release/V1_PREFLIGHT_EVIDENCE.md")


def checklist_ids(text):
    ids = []
    gate = None
    ordinal = 0
    for line in text.splitlines():
        match = re.match(r"## Gate (\d+) ", line)
        if match:
            gate, ordinal = match[1], 0
        if line.startswith("- [ ] "):
            if gate is None:
                raise ValueError("checkbox without a gate")
            ordinal += 1
            ids.append(f"G{gate}.{ordinal}")
    return ids


def validate(rows, expected_ids, declared, table):
    if [row["id"] for row in rows] != expected_ids:
        raise ValueError("row identities differ from the checklist")
    counts = {status: 0 for status in STATUSES}
    for row in rows:
        if row["status"] not in counts:
            raise ValueError(f"invalid status: {row['status']}")
        counts[row["status"]] += 1
    if counts != declared:
        raise ValueError(
            f"declared counts differ: measured={counts}, declared={declared}"
        )
    entries = re.findall(
        r"^\|[ \t]*(G\d+\.\d+)(?: / \d+)?[ \t]*\|[^|\n]+\|[ \t]*(MET|PARTIAL|NOT MET|NOT APPLICABLE)(?: \([^|\n]*\))?[ \t]*\|",
        table,
        re.MULTILINE,
    )
    if [entry[0] for entry in entries] != expected_ids:
        raise ValueError("table identities differ from the checklist")
    if [entry[1] for entry in entries] != [row["status"] for row in rows]:
        raise ValueError("table statuses differ from the dated JSON")
    return counts


def measure(path):
    record = json.loads(path.read_text())
    ids = checklist_ids(CHECKLIST.read_text())
    if len(ids) != 58:
        raise ValueError(f"checklist changed: expected 58 rows, found {len(ids)}")
    counts = validate(record["rows"], ids, record["counts"], INVENTORY.read_text())
    report = Path(record["report"]).read_text()
    validate(record["rows"], ids, counts, report)
    summary = (
        "58 rows: "
        + ", ".join(f"{status} {counts[status]}" for status in STATUSES)
        + "."
    )
    if summary not in report or summary not in INVENTORY.read_text():
        raise ValueError("printed totals differ from the measured counts")
    for source in record["sources"]:
        source_path = Path(source["path"])
        if (
            source_path.is_absolute()
            or ".." in source_path.parts
            or source_path.name.startswith(".env")
        ):
            raise ValueError("invalid source evidence path")
        actual = "sha256:" + sha256(source_path.read_bytes()).hexdigest()
        if actual != source["sha256"]:
            raise ValueError(f"stale source evidence: {source_path}")
    print(summary)
    old_counts = record["old_counts_20261129"]
    if sum(old_counts.values()) != len(ids):
        raise ValueError("historical totals differ from the checklist row count")
    print(
        "Old 2026-11-29 report: "
        + ", ".join(f"{status} {count}" for status, count in old_counts.items())
        + "."
    )
    for label in ("a", "b", "c"):
        selected = [row["id"] for row in record["rows"] if row["bucket"] == label]
        print(f"Bucket {label}: {len(selected)} rows: " + ", ".join(selected))
    print("Rows closed in this job: " + ", ".join(record["closed_rows"]))
    print(
        f"PASS: checklist, inventory, dated report and JSON agree; {len(record['sources'])} source hashes verified"
    )


class TotalsTests(unittest.TestCase):
    def setUp(self):
        self.ids = ["G0.1", "G0.2"]
        self.rows = [
            {"id": "G0.1", "status": "PARTIAL"},
            {"id": "G0.2", "status": "NOT MET"},
        ]
        self.counts = {status: 0 for status in STATUSES}
        self.counts.update({"PARTIAL": 1, "NOT MET": 1})
        self.table = "| G0.1 / 20 | one | PARTIAL | proof |\n| G0.2 / 22 | two | NOT MET | proof |"

    def test_valid_counts(self):
        self.assertEqual(
            validate(self.rows, self.ids, self.counts, self.table), self.counts
        )

    def test_duplicate_row(self):
        with self.assertRaisesRegex(ValueError, "row identities"):
            validate([self.rows[0], self.rows[0]], self.ids, self.counts, self.table)

    def test_missing_row(self):
        with self.assertRaisesRegex(ValueError, "row identities"):
            validate(self.rows[:1], self.ids, self.counts, self.table)

    def test_invalid_status(self):
        rows = copy.deepcopy(self.rows)
        rows[0]["status"] = "NEEDS_DEVICE"
        with self.assertRaisesRegex(ValueError, "status"):
            validate(rows, self.ids, self.counts, self.table)

    def test_incorrect_declared_total(self):
        counts = dict(self.counts, MET=1)
        with self.assertRaisesRegex(ValueError, "declared counts"):
            validate(self.rows, self.ids, counts, self.table)

    def test_table_status_disagreement(self):
        with self.assertRaisesRegex(ValueError, "table statuses"):
            validate(
                self.rows, self.ids, self.counts, self.table.replace("PARTIAL", "MET")
            )

    def test_table_missing_row(self):
        with self.assertRaisesRegex(ValueError, "table identities"):
            validate(self.rows, self.ids, self.counts, self.table.splitlines()[0])

    def test_checklist_enumeration(self):
        text = "## Gate 0 — Ground truth\n- [ ] One\n      continuation\n- [ ] Two\n## Gate 1 — Product\n- [ ] Three\n"
        self.assertEqual(checklist_ids(text), ["G0.1", "G0.2", "G1.1"])


if __name__ == "__main__":
    if sys.argv[1:] == ["--selftest"]:
        unittest.main(argv=[sys.argv[0]])
    else:
        if len(sys.argv) != 2:
            raise SystemExit(
                "usage: preflight_totals.py <dated-record.json> | --selftest"
            )
        try:
            measure(Path(sys.argv[1]))
        except (ValueError, KeyError, OSError) as error:
            raise SystemExit(f"FAIL: {error}") from error
