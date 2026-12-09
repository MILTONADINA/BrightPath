"""INV-VERIFY-001: disk-backed CLI proofs without changing canonical state."""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


REPO = Path(__file__).resolve().parents[2]


class CheckerCliProof(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp(prefix=".checker-cli-", dir=REPO / "scripts"))
        self.addCleanup(self.remove_fixture, self.root)

    @staticmethod
    def remove_fixture(root):
        # Custody proofs seal owned fixture directories. Unseal only this tree;
        # never follow a symlink into the repository or another worker's files.
        def unseal(path):
            if path.is_symlink() or not path.is_dir():
                return
            path.chmod(0o700)
            for child in path.iterdir():
                unseal(child)
        unseal(root)
        shutil.rmtree(root)

    def put(self, relative, payload):
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(payload if isinstance(payload, bytes) else payload.encode())
        return path

    def put_json(self, relative, value):
        return self.put(relative, json.dumps(value) + "\n")

    def copy_script(self, name):
        source = Path(os.environ.get("P100_CHECKER_SCRIPT_DIR", REPO / "scripts/masterpiece")) / name
        return self.put("scripts/masterpiece/" + name, source.read_bytes())

    def run_python(self, *arguments):
        environment = os.environ.copy()
        for key in tuple(environment):
            if key.startswith("MASTERPIECE_"):
                environment.pop(key)
        environment.update({
            "MASTERPIECE_ROOT": str(self.root),
            "MASTERPIECE_ROUNDS_DIR": str(self.root / "rounds"),
            "PYTHONPATH": os.pathsep.join((str(REPO), str(REPO / "scripts/masterpiece"))),
            "PYTHONDONTWRITEBYTECODE": "1",
            "TMPDIR": str(self.root),
        })
        return subprocess.run(
            [sys.executable, "-B", *map(str, arguments)], cwd=self.root,
            env=environment, text=True, stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT, timeout=600, check=False,
        )

    def expect(self, result, code, diagnostic):
        self.assertEqual(result.returncode, code, result.stdout)
        self.assertIn(diagnostic, result.stdout)
        return next(line for line in result.stdout.splitlines() if diagnostic in line)

    def cycle(self, label, execute, mutate, restore, *, failure, code=1, success):
        self.expect(execute(), 0, success)
        try:
            mutate()
            rejected = self.expect(execute(), code, failure)
        finally:
            restore()
        self.expect(execute(), 0, success)
        print(f"CLI-PROOF {label}: clean rc=0; planted rc={code}; restored rc=0; {rejected}")

    def blueprint_fixture(self):
        # Reuse the existing explicitly INCOMPLETE fixture, not an approval row.
        import runpy
        runpy.run_path(str(REPO / "scripts/g62-blueprint-fixture.py"))["prepare"](self.root)

    def status_fixture(self):
        self.put("src/a.py", "A = 1\n")
        self.put_json("scripts/masterpiece/reachable_files.json", ["src/a.py"])
        self.put_json("scripts/masterpiece/audited_files.json", {
            "version": 2, "audited": {}, "migration": {
                "from": "legacy_provenance_free_path_list",
                "legacy_sha256": "1" * 64,
                "reason": "Synthetic pre-bootstrap fixture is not audit evidence.",
            },
        })
        state = {
            "round": 1, "fixed_titles": [], "ledger": [], "cycles": {}, "redesigns": {},
            "unadjudicated_critical_category_hypotheses": 0,
            "next_round_plan": {"round": 2, "mode": "fresh_sweep", "status": "READY"},
        }
        path = self.put_json("scripts/masterpiece/state.json", state)
        return path, state


# Remove guards only in disposable copies; never mutate the canonical sources,
# state, gate wiring, floors, registers or lifecycle status. The expected
# failing unittest runs below must be followed by restored passing runs.
CASES = {
    "catalog": (
        "build_blueprint_task_catalog.py",
        "if not output.is_file() or output.is_symlink() or output.read_bytes() != expected:",
        "if False:",
        "test_build_blueprint_task_catalog.BlueprintCatalogCliProof",
    ),
    "structure": (
        "blueprint_reconciliation.py",
        'except BlueprintReconciliationError as error:\n        print(f"FAIL: {error}")\n        return 1',
        'except BlueprintReconciliationError as error:\n        print(f"FAIL: {error}")\n        return 0',
        "test_blueprint_reconciliation.BlueprintStructureCliProof",
    ),
    "reachability": (
        "reachability.py", "        check_manifest(reach)",
        '        print("reachable manifest: exact current-tree match")',
        "test_reachability.ReachabilityCliProof.test_check_rejects_missing_path_at_the_unchanged_production_floor",
    ),
    "reachability-inventory": (
        "reachability.py",
        '"git", "-C", ROOT, "--git-dir", os.path.join(ROOT, ".git"),\n         "--work-tree", ROOT, "ls-files"',
        '"git", "-C", ROOT, "ls-files"',
        "test_reachability.ReachabilityCliProof.test_inventory_rejects_broken_nested_git_metadata_without_using_the_parent",
    ),
    "self-test": (
        "loop.py", "return 0 if run_self_test() else 1",
        "return 0 if run_self_test() else 0",
        "test_loop_learning.LoopCliProof.test_selftest_failure_reaches_the_cli_exit_status",
    ),
    "status-plan": (
        "loop.py",
        'except (OSError, ValueError, KeyError) as error:\n        print(f"ERROR: {error}", file=sys.stderr)\n        return 2',
        'except (OSError, ValueError, KeyError) as error:\n        print(f"ERROR: {error}", file=sys.stderr)\n        return 0',
        "test_loop_learning.LoopCliProof.test_status_rejects_an_unsupported_plan_through_the_cli",
    ),
    "status-ledger": (
        "loop.py",
        '    if not verdict["passed"]:\n        raise ValueError("ledger integrity failed: " + "; ".join(verdict["reasons"]))\n',
        "",
        "test_loop_learning.LoopCliProof.test_status_rejects_a_failing_ledger_through_the_cli",
    ),
}


def run_case(name):
    filename, before, after, test = CASES[name]
    source = (REPO / "scripts/masterpiece" / filename).read_text()
    if source.count(before) != 1:
        raise ValueError(f"{name}: mutation no longer identifies exactly one guard")
    root = Path(tempfile.mkdtemp(prefix=".checker-mutant-", dir=REPO / "scripts"))
    try:
        subject = root / filename
        environment = os.environ.copy()
        environment.update({
            "P100_CHECKER_SCRIPT_DIR": str(root), "TMPDIR": str(root),
            "PYTHONPATH": os.pathsep.join((str(REPO), str(REPO / "scripts/masterpiece"))),
        })
        command = [sys.executable, "-B", "-m", "unittest", "-v", "scripts.masterpiece." + test]
        subject.write_text(source.replace(before, after))
        failed = subprocess.run(command, cwd=REPO, env=environment, text=True,
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                timeout=600, check=False)
        print(failed.stdout, end="", flush=True)
        print(f"MUTATION {name}: unittest rc={failed.returncode}", flush=True)
        # An import error, timeout, cleanup error or failure before the planted
        # violating run is not a killed guard. Require the precise false-green.
        expected_code = 2 if name.startswith("status-") else 1
        if failed.returncode != 1 or f"AssertionError: 0 != {expected_code}" not in failed.stdout:
            raise ValueError(f"{name}: guard mutation did not produce the expected false-green failure")
        subject.write_text(source)
        restored = subprocess.run(command, cwd=REPO, env=environment, text=True,
                                  stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                  timeout=600, check=False)
        print(restored.stdout, end="", flush=True)
        print(f"RESTORED {name}: unittest rc={restored.returncode}", flush=True)
        if restored.returncode != 0:
            raise ValueError(f"{name}: restored proof failed")
    finally:
        CheckerCliProof.remove_fixture(root)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--case", choices=["all", *CASES], default="all")
    args = parser.parse_args()
    names = list(CASES) if args.case == "all" else [args.case]
    for name in names:
        run_case(name)
    print(f"MUTATION-SUMMARY: {len(names)} guards killed; {len(names)} restored proofs passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
