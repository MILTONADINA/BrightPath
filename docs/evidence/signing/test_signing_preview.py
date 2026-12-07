#!/usr/bin/env python3
"""Preview-only proofs. Never invoke SIGN, a signer, a private key or a network."""
import contextlib
import datetime
import hashlib
import io
from pathlib import Path
import subprocess
import sys
import unittest
from unittest import mock

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import sign_pending_cells_126 as preview
import sign_owner_decisions_20261119 as direction


class PreviewTests(unittest.TestCase):
    def test_all_input_digests_and_126_memberships(self):
        old = preview.checked_inputs()
        self.assertIn("Status: DRAFT — NOT SIGNED", old)
        self.assertEqual(len(preview.pending_cells()[0]), 126)

    def test_render_preserves_all_cell_decisions_and_limits(self):
        old = preview.checked_inputs()
        new = preview.proposed(old, "2026-12-07")
        self.assertEqual([line for line in old.splitlines() if line.startswith("| ")],
                         [line for line in new.splitlines() if line.startswith("| ")])
        self.assertEqual(old.split("## What the owner would be accepting", 1)[1],
                         new.split("## What the owner would be accepting", 1)[1])
        self.assertIn("no satisfaction or activation", new)
        self.assertNotIn("________", new)

    def test_ambiguous_draft_field_is_refused(self):
        old = preview.checked_inputs()
        with self.assertRaisesRegex(RuntimeError, "missing or ambiguous"):
            preview.proposed(old + "\nStatus: DRAFT — NOT SIGNED\n", "2026-12-07")

    def test_changed_digest_is_refused_without_changing_a_file(self):
        read_bytes = Path.read_bytes
        def substitute(path):
            data = read_bytes(path)
            return data + b"tampered" if path == preview.ROOT / preview.RECEIPT else data
        with mock.patch.object(Path, "read_bytes", substitute):
            with self.assertRaisesRegex(RuntimeError, "reviewed digest changed"):
                preview.checked_inputs()

    def test_commit_message_binds_original_and_resulting_receipt(self):
        old = preview.checked_inputs()
        new = preview.proposed(old, "2026-12-07")
        before = hashlib.sha256(old.encode()).hexdigest()
        after = hashlib.sha256(new.encode()).hexdigest()
        message = preview.message(before, after)
        self.assertIn(before, message)
        self.assertIn(after, message)
        self.assertIn("settles no canonical cell", message)
        self.assertIn("including G06 and G13 as obligations, not N/A exclusions", message)

    def test_show_is_read_only_and_reproduces_exact_diff(self):
        root = preview.ROOT
        def snapshot():
            status = subprocess.run(["git", "status", "--porcelain=v1", "--untracked-files=all"],
                                    cwd=root, check=True, capture_output=True).stdout
            hashes = {p: hashlib.sha256((root / p).read_bytes()).hexdigest() for p in preview.INPUTS}
            entries = sorted(str(p) for p in HERE.iterdir())
            return status, hashes, entries
        before = snapshot()
        result = subprocess.run([sys.executable, "-B", str(HERE / "sign_pending_cells_126.py"), "show"],
                                cwd=root, text=True, capture_output=True, check=True)
        self.assertEqual(before, snapshot())
        self.assertIn("SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network", result.stdout)
        self.assertIn("Intended pull request: MILTONADINA/BrightPath " + preview.BRANCH + " -> dev", result.stdout)
        old = preview.checked_inputs()
        date = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
        new = preview.proposed(old, date)
        expected = io.StringIO()
        with contextlib.redirect_stdout(expected):
            preview.preview(old, new, preview.message(preview.INPUTS[preview.RECEIPT], hashlib.sha256(new.encode()).hexdigest()))
        self.assertTrue(result.stdout.startswith(expected.getvalue()))


class DirectionTests(unittest.TestCase):
    def test_decision_render_preserves_all_three_entries_and_limits(self):
        old = direction.checked_inputs()
        new = direction.proposed(old, "2026-12-07")
        self.assertEqual(old.split("### OWNER-", 1)[1], new.split("### OWNER-", 1)[1])
        self.assertIn("SIGNED — owner decision record; no release approval", new)
        self.assertIn("No plan, price, spend cap, ship-ready date", direction.message("before", "after"))
        self.assertIn("No ADR or earlier signed receipt is changed.", direction.message("before", "after"))

    def test_decision_digest_drift_is_refused(self):
        read_bytes = Path.read_bytes
        def substitute(path):
            data = read_bytes(path)
            return data + b"tampered" if path == direction.ROOT / direction.RECEIPT else data
        with mock.patch.object(Path, "read_bytes", substitute):
            with self.assertRaisesRegex(RuntimeError, "reviewed digest changed"):
                direction.checked_inputs()

    def test_decision_show_is_read_only(self):
        def snapshot():
            status = subprocess.run(["git", "status", "--porcelain=v1", "--untracked-files=all"],
                                    cwd=direction.ROOT, check=True, capture_output=True).stdout
            return status, {p: hashlib.sha256((direction.ROOT / p).read_bytes()).hexdigest() for p in direction.INPUTS}, sorted(str(p) for p in HERE.iterdir())
        before = snapshot()
        result = subprocess.run([sys.executable, "-B", str(HERE / "sign_owner_decisions_20261119.py"), "show"],
                                cwd=direction.ROOT, text=True, capture_output=True, check=True)
        self.assertEqual(before, snapshot())
        self.assertIn("SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network", result.stdout)
        self.assertIn("Intended pull request: MILTONADINA/BrightPath " + direction.BRANCH + " -> dev", result.stdout)


if __name__ == "__main__":
    suite = unittest.TestSuite(unittest.defaultTestLoader.loadTestsFromTestCase(case) for case in (PreviewTests, DirectionTests))
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    if result.wasSuccessful():
        print(f"SIGNING PREVIEW TESTS: {result.testsRun} passed; SIGN never invoked")
    sys.exit(0 if result.wasSuccessful() else 1)
