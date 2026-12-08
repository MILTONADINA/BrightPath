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

try:
    from .checker_cli_proof import CheckerCliProof
except ImportError:
    from checker_cli_proof import CheckerCliProof


class ReachabilityRootTest(unittest.TestCase):
    def create_complete_tree(self, root: Path) -> Path:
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
            "apps/marketing/src/app/layout.tsx": "export default function Layout() {}\n",
            "backend/src/main.ts": "export const backend = true;\n",
            "apps/flutter/lib/main.dart": "void main() {}\n",
        }
        for relative, contents in sources.items():
            path = root / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(contents, encoding="utf-8")
        (root / "supabase" / "functions").mkdir(parents=True)
        return copied_script

    def test_copied_worktree_reads_and_writes_only_its_own_tree(self) -> None:
        with tempfile.TemporaryDirectory(prefix="brightpath-reachability-") as directory:
            root = Path(directory) / "detached-worktree"
            copied_script = self.create_complete_tree(root)
            script_dir = copied_script.parent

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

    def test_check_is_non_writing_and_accepts_the_exact_generated_manifest(self) -> None:
        with tempfile.TemporaryDirectory(prefix="brightpath-reachability-check-") as directory:
            root = Path(directory) / "detached-worktree"
            copied_script = self.create_complete_tree(root)
            subprocess.run(
                [sys.executable, str(copied_script), "--write"],
                cwd=root,
                check=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
            output = copied_script.parent / "reachable_files.json"
            generated = output.read_bytes()

            result = subprocess.run(
                [sys.executable, str(copied_script), "--check"],
                cwd=root,
                check=False,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )

            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("exact current-tree match", result.stdout)
            self.assertEqual(output.read_bytes(), generated)

    def test_check_rejects_a_newly_reachable_path_missing_from_manifest(self) -> None:
        with tempfile.TemporaryDirectory(prefix="brightpath-reachability-new-") as directory:
            root = Path(directory) / "detached-worktree"
            copied_script = self.create_complete_tree(root)
            subprocess.run(
                [sys.executable, str(copied_script), "--write"],
                cwd=root,
                check=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
            output = copied_script.parent / "reachable_files.json"
            generated = output.read_bytes()
            (root / "apps/portal/src/newly-reachable.ts").write_text(
                "export const newlyReachable = true;\n",
                encoding="utf-8",
            )
            (root / "apps/portal/src/reachable.ts").write_text(
                "import './newly-reachable';\nexport const reachable = true;\n",
                encoding="utf-8",
            )

            result = subprocess.run(
                [sys.executable, str(copied_script), "--check"],
                cwd=root,
                check=False,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )

            self.assertNotEqual(result.returncode, 0)
            self.assertIn("missing 1", result.stderr)
            self.assertIn("apps/portal/src/newly-reachable.ts", result.stderr)
            self.assertEqual(output.read_bytes(), generated)

    def test_check_rejects_an_unreachable_extra_manifest_path(self) -> None:
        with tempfile.TemporaryDirectory(prefix="brightpath-reachability-extra-") as directory:
            root = Path(directory) / "detached-worktree"
            copied_script = self.create_complete_tree(root)
            subprocess.run(
                [sys.executable, str(copied_script), "--write"],
                cwd=root,
                check=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
            output = copied_script.parent / "reachable_files.json"
            recorded = json.loads(output.read_text(encoding="utf-8"))
            recorded.append("apps/portal/src/orphan.ts")
            output.write_text(json.dumps(recorded), encoding="utf-8")

            result = subprocess.run(
                [sys.executable, str(copied_script), "--check"],
                cwd=root,
                check=False,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )

            self.assertNotEqual(result.returncode, 0)
            self.assertIn("extra 1", result.stderr)
            self.assertIn("apps/portal/src/orphan.ts", result.stderr)

    def test_check_rejects_a_noncanonical_order_with_the_same_path_set(self) -> None:
        with tempfile.TemporaryDirectory(prefix="brightpath-reachability-order-") as directory:
            root = Path(directory) / "detached-worktree"
            copied_script = self.create_complete_tree(root)
            subprocess.run(
                [sys.executable, str(copied_script), "--write"],
                cwd=root,
                check=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
            output = copied_script.parent / "reachable_files.json"
            recorded = json.loads(output.read_text(encoding="utf-8"))
            output.write_text(json.dumps(list(reversed(recorded))), encoding="utf-8")

            result = subprocess.run(
                [sys.executable, str(copied_script), "--check"],
                cwd=root,
                check=False,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )

            self.assertNotEqual(result.returncode, 0)
            self.assertIn("order or duplicate entries are noncanonical", result.stderr)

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

    def git_tree(self, directory: str) -> tuple[Path, Path]:
        root = Path(directory) / "git-worktree"
        copied_script = self.create_complete_tree(root)
        (root / "apps/flutter/lib/main.dart").write_text(
            "part 'main.g.dart';\nvoid main() {}\n", encoding="utf-8"
        )
        (root / "apps/flutter/lib/main.g.dart").write_text(
            "part of 'main.dart';\n", encoding="utf-8"
        )
        (root / ".gitignore").write_text(
            "/apps/flutter/lib/**/*.g.dart\n", encoding="utf-8"
        )
        subprocess.run(
            ["git", "init", "-q", str(root)],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        return root, copied_script

    def test_gate_generated_ignored_files_are_not_in_the_denominator(self) -> None:
        with tempfile.TemporaryDirectory(prefix="brightpath-reachability-ignored-") as directory:
            root, copied_script = self.git_tree(directory)
            result = subprocess.run(
                [sys.executable, str(copied_script)],
                cwd=root,
                check=False,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )

            self.assertEqual(result.returncode, 0, result.stderr)
            recorded = json.loads(
                (copied_script.parent / "reachable_files.json").read_text(encoding="utf-8")
            )
            self.assertNotIn("apps/flutter/lib/main.g.dart", recorded)
            # Untracked but not ignored is still source and still counted.
            self.assertIn("apps/portal/src/reachable.ts", recorded)
            self.assertIn("apps/flutter/lib/main.dart", recorded)

    def test_unreadable_git_state_fails_closed_instead_of_widening_the_corpus(self) -> None:
        with tempfile.TemporaryDirectory(prefix="brightpath-reachability-nogit-") as directory:
            root, copied_script = self.git_tree(directory)
            (root / ".git" / "HEAD").unlink()
            (root / ".git" / "config").write_text("[broken\n", encoding="utf-8")
            result = subprocess.run(
                [sys.executable, str(copied_script)],
                cwd=root,
                check=False,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )

            self.assertNotEqual(result.returncode, 0)
            self.assertIn("cannot read the git source inventory", result.stderr)


class ReachabilityCliProof(CheckerCliProof):
    def test_inventory_rejects_broken_nested_git_metadata_without_using_the_parent(self):
        script = self.copy_script("reachability.py")
        subprocess.run(["git", "init", "-q", str(self.root)], check=True,
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        metadata = self.root / ".git"
        head = metadata / "HEAD"
        config = metadata / "config"
        original = (head.read_bytes(), config.read_bytes())
        driver = self.put("inventory-driver.py", """
import importlib.util
import sys
spec = importlib.util.spec_from_file_location('checker_reachability', sys.argv[1])
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
try:
    paths = module.source_inventory()
except RuntimeError as error:
    print(str(error))
    sys.exit(1)
assert 'scripts/masterpiece/reachability.py' in paths
print('SOURCE-INVENTORY OK: checkout-local inventory accepted')
""")

        def corrupt():
            head.unlink()
            config.write_text("[broken\n")

        def restore():
            head.write_bytes(original[0])
            config.write_bytes(original[1])

        self.cycle(
            "reachability-inventory", lambda: self.run_python(driver, script),
            corrupt, restore, failure="cannot read the git source inventory",
            success="SOURCE-INVENTORY OK: checkout-local inventory accepted",
        )
        gitfile_target = self.root / "metadata"
        metadata.rename(gitfile_target)
        self.put(".git", f"gitdir: {gitfile_target}\n")
        self.expect(self.run_python(driver, script), 0,
                    "SOURCE-INVENTORY OK: checkout-local inventory accepted")
        print("CLI-PROOF reachability-gitfile: checkout-local gitfile rc=0")

    def test_check_rejects_missing_path_at_the_unchanged_production_floor(self):
        script = self.copy_script("reachability.py")
        entries = [
            "apps/portal/src/main.tsx", "apps/marketing/src/app/layout.tsx",
            "apps/flutter/lib/main.dart", "backend/src/main.ts",
        ]
        for entry in entries:
            self.put(entry, "// synthetic production entry\n")
        (self.root / "supabase/functions").mkdir(parents=True)
        # Meet the real 4,500-file floor; never rewrite the copied checker floor.
        modules = [f"backend/src/fixture-{index}.module.ts" for index in range(4500)]
        for module in modules:
            self.put(module, "// independent Nest module entry\n")
        paths = sorted(entries + modules)
        manifest = self.put_json("scripts/masterpiece/reachable_files.json", paths)
        original = manifest.read_bytes()

        def execute():
            before = manifest.read_bytes()
            result = self.run_python(script, "--check")
            self.assertEqual(manifest.read_bytes(), before)
            return result

        self.cycle(
            "reachability", execute,
            lambda: manifest.write_text(json.dumps(paths[1:])),
            lambda: manifest.write_bytes(original),
            failure="reachable manifest is stale (expected 4504 paths but recorded 4503; missing 1",
            success="reachable manifest: exact current-tree match",
        )


if __name__ == "__main__":
    unittest.main()
