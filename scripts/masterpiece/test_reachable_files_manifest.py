#!/usr/bin/env python3
"""Graph proof for scripts/masterpiece/reachable_files.json.

The manifest is generator output and is never hand-edited. This proof pins
the invariants the work-and-leave change relies on: the list is sorted and
unique, every entry is a tracked file, and the production-unreachable portal
files are not listed.
"""

# BRIGHTPATH-GRAPH-PROOF-TEST: scripts.masterpiece.test_reachable_files_manifest.ReachableFilesManifestTest.test_manifest_matches_work_and_leave_reachability

import json
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "scripts" / "masterpiece" / "reachable_files.json"

UNREACHABLE = (
    "apps/portal/src/hooks/queries/useLeave.ts",
    "apps/portal/src/hooks/useApprovals.ts",
    "apps/portal/src/lib/api/principal.ts",
)
LIVE = (
    "apps/portal/src/lib/api/leave.ts",
    "apps/portal/src/lib/api/leave-intent.ts",
    "apps/portal/src/hooks/useLeaveIntent.ts",
    "backend/src/common/leaf-scope.helper.ts",
)


class ReachableFilesManifestTest(unittest.TestCase):
    def test_manifest_matches_work_and_leave_reachability(self) -> None:
        entries = json.loads(MANIFEST.read_text(encoding="utf-8"))
        self.assertEqual(entries, sorted(set(entries)))
        tracked = set(
            subprocess.run(
                ["git", "ls-files", "-z"], cwd=ROOT, check=True, stdout=subprocess.PIPE
            ).stdout.decode().split("\0")
        )
        self.assertEqual([e for e in entries if e not in tracked], [])
        for path in UNREACHABLE:
            self.assertNotIn(path, entries)
        for path in LIVE:
            self.assertIn(path, entries)


if __name__ == "__main__":
    unittest.main()
