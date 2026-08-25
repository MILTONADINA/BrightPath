#!/usr/bin/env python3
"""Regression proof for worktree-local masterpiece reachability."""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


HERE = Path(__file__).resolve().parent


class ReachabilityRootTest(unittest.TestCase):
    def test_copied_worktree_reads_and_writes_only_its_own_tree(self) -> None:
        with tempfile.TemporaryDirectory(prefix="brightpath-reachability-") as directory:
            root = Path(directory) / "detached-worktree"
            script_dir = root / "scripts" / "masterpiece"
            script_dir.mkdir(parents=True)
            shutil.copy2(HERE / "reachability.py", script_dir / "reachability.py")
            copied_script = script_dir / "reachability.py"
            copied_script.write_text(
                copied_script.read_text(encoding="utf-8").replace(
                    "MIN_REACHABLE_FILES = 4500",
                    "MIN_REACHABLE_FILES = 4",
                ),
                encoding="utf-8",
            )

            sources = {
                "apps/portal/src/main.tsx": "import './reachable';\n",
                "apps/portal/src/reachable.ts": "export const reachable = true;\n",
                "apps/marketing/src/app/layout.tsx": "export default function Layout() {}\n",
                "backend/src/main.ts": "export const backend = true;\n",
                "apps/flutter/lib/main.dart": "void main() {}\n",
            }
            for relative, contents in sources.items():
                path = root / relative
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(contents, encoding="utf-8")
            (root / "supabase" / "functions").mkdir(parents=True)

            outside = Path(directory) / "unrelated-cwd"
            outside.mkdir()
            result = subprocess.run(
                [sys.executable, str(script_dir / "reachability.py")],
                cwd=outside,
                check=False,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )

            self.assertEqual(result.returncode, 0, result.stderr)
            output = script_dir / "reachable_files.json"
            self.assertTrue(output.is_file())
            self.assertFalse((outside / "scripts/masterpiece/reachable_files.json").exists())
            self.assertEqual(
                json.loads(output.read_text(encoding="utf-8")),
                [
                    "apps/flutter/lib/main.dart",
                    "apps/marketing/src/app/layout.tsx",
                    "apps/portal/src/main.tsx",
                    "apps/portal/src/reachable.ts",
                    "backend/src/main.ts",
                ],
            )

    def test_missing_declared_entry_is_a_failure_not_a_smaller_denominator(self) -> None:
        with tempfile.TemporaryDirectory(prefix="brightpath-reachability-missing-") as directory:
            root = Path(directory) / "detached-worktree"
            script_dir = root / "scripts" / "masterpiece"
            script_dir.mkdir(parents=True)
            copied_script = script_dir / "reachability.py"
            shutil.copy2(HERE / "reachability.py", copied_script)
            copied_script.write_text(
                copied_script.read_text(encoding="utf-8").replace(
                    "MIN_REACHABLE_FILES = 4500",
                    "MIN_REACHABLE_FILES = 4",
                ),
                encoding="utf-8",
            )
            sources = {
                "apps/portal/src/main.tsx": "import './reachable';\n",
                "apps/portal/src/reachable.ts": "export const reachable = true;\n",
                "backend/src/main.ts": "export const backend = true;\n",
                "apps/flutter/lib/main.dart": "void main() {}\n",
                # apps/marketing/src/app/layout.tsx is deliberately absent.
            }
            for relative, contents in sources.items():
                path = root / relative
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(contents, encoding="utf-8")
            (root / "supabase" / "functions").mkdir(parents=True)

            result = subprocess.run(
                [sys.executable, str(copied_script)],
                cwd=root,
                check=False,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )

            self.assertNotEqual(result.returncode, 0)
            self.assertIn("declared production entry point", result.stderr)


if __name__ == "__main__":
    unittest.main()
