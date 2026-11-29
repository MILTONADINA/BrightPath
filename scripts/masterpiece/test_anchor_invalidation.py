#!/usr/bin/env python3
"""INV-VERIFY-053 / -077, preflight G8.3: a changed bound input invalidates the anchor.

The fixture is a real git repository. The source identity comes from the real
`control_plane.require_clean_snapshot` and `audit_input_fingerprint`; only the
state and anchor *documents* are supplied, because their own validators are
proven elsewhere (test_control_plane.py). Each test changes exactly one bound
input class (source, control, evidence, clause) and asserts that:

1. `graph_authorities.convergence` refuses the active anchor as historical;
2. evidence observed before the change is refused by `assert_current`; and
3. the graph scheduler then restarts at the earliest affected phase, ZERO,
   whose route begins with ANCHOR_INVALIDATION, instead of advancing.

A change to a mutable control output (state.json) is the negative control: it
is excluded from the audit fingerprint and must not invalidate the anchor.
"""

from __future__ import annotations

import functools
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts.masterpiece import control_plane as canonical
from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_authorities as authorities
from scripts.masterpiece import graph_lifecycle as lifecycle

BOUND = {
    "source": "backend/src/grades/grade-upsert.service.ts",
    "control": "scripts/check-fixture-gate.mjs",
    "evidence": "docs/evidence/gate66/proofs-fixture.json",
    "clause": "docs/architecture/specs/FIXTURE_SPEC.md",
}
MUTABLE = "scripts/masterpiece/state.json"
GATES = {"BLUEPRINT-SEMANTICS", "ZERO", "REPEAT-1", "REPEAT-2", "CENTRAL", "GIT-AUTHORITY", "R1"}


def git(root: Path, *arguments: str) -> str:
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    env.update({"GIT_CONFIG_NOSYSTEM": "1", "HOME": str(root)})
    return subprocess.run(
        ["git", "-c", "user.name=Anchor Test", "-c", "user.email=anchor@example.invalid",
         "-c", "commit.gpgsign=false", *arguments],
        cwd=root, env=env, check=True, capture_output=True, text=True,
    ).stdout


@functools.lru_cache(maxsize=1)
def checked_in_graph() -> dict:
    """Build the real engineering graph once; it is read-only for these tests."""
    return graph.build()


class AnchorInvalidationTests(unittest.TestCase):
    def setUp(self) -> None:
        temporary = tempfile.TemporaryDirectory(prefix="brightpath-anchor-invalidation-")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name).resolve()
        git(self.root, "init", "-q")
        for name, relative in BOUND.items():
            self.write(relative, f"{name} at anchor freeze\n")
        self.write(MUTABLE, '{"ledger": []}\n')
        self.commit("fixture at anchor freeze")
        self.anchor = self.freeze()

    def write(self, relative: str, text: str) -> None:
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)

    def commit(self, message: str) -> None:
        git(self.root, "add", "-A")
        git(self.root, "commit", "-qm", message)

    def freeze(self) -> dict:
        snapshot = canonical.require_clean_snapshot(self.root, explicit_paths=sorted(BOUND.values()))
        inputs = {item["path"]: item["sha256"] for item in snapshot["manifest"]}
        return {"anchor_id": "fixture-anchor",
                "tasks": [{"assigned_paths": sorted(BOUND.values())}],
                "origin": {"audit_input_fingerprint": canonical.audit_input_fingerprint(inputs)}}

    def convergence(self) -> dict:
        state = {"masterpiece_control": {"active_anchor": {"path": "fixture-anchor.json"},
                                         "qualified_repeats": []}}
        with patch.object(authorities.canonical, "validate_masterpiece_state", return_value=state), \
             patch.object(authorities.canonical, "validate_anchor", return_value=self.anchor):
            return authorities.convergence(self.root)

    def next_phase(self, evidence: dict) -> dict:
        value = checked_in_graph()
        nodes, _, _ = graph.validate(value)
        fixture = {"CENTRAL": {"authority": "fixture central"},
                   "GIT-AUTHORITY": {"authority": "fixture git"}}
        projection = authorities.project(value, {**fixture, **evidence}, [])
        available = authorities.compose_available(value, set(nodes) - GATES, projection)
        step = lifecycle.pending(value, available)
        self.assertIsNotNone(step, "the scheduler selected no lifecycle phase")
        assert step is not None
        return step

    def change(self, relative: str) -> None:
        self.write(relative, "changed after anchor freeze\n")
        self.commit(f"change {relative}")

    def test_current_inputs_admit_zero_and_advance_past_it(self) -> None:
        evidence = self.convergence()
        self.assertEqual(evidence["ZERO"]["anchor_id"], "fixture-anchor")
        authorities.assert_current(self.root, evidence)
        step = self.next_phase(evidence)
        self.assertEqual(step["node"], "REPEAT-1")

    def test_each_changed_bound_input_class_invalidates_the_anchor(self) -> None:
        for name, relative in BOUND.items():
            with self.subTest(input_class=name):
                self.setUp()
                self.change(relative)
                with self.assertRaisesRegex(graph.GraphError, "canonical anchor is historical"):
                    self.convergence()

    def test_evidence_observed_before_a_change_is_refused(self) -> None:
        for name, relative in BOUND.items():
            with self.subTest(input_class=name):
                self.setUp()
                evidence = self.convergence()
                self.change(relative)
                with self.assertRaisesRegex(graph.GraphError, "inputs changed"):
                    authorities.assert_current(self.root, evidence)

    def test_uncommitted_change_to_a_bound_input_is_refused(self) -> None:
        self.write(BOUND["control"], "edited in the working tree only\n")
        with self.assertRaisesRegex(canonical.ContractError, "not clean"):
            self.convergence()

    def test_invalidated_anchor_restarts_at_zero_with_anchor_invalidation(self) -> None:
        for name, relative in BOUND.items():
            with self.subTest(input_class=name):
                self.setUp()
                self.change(relative)
                try:
                    evidence = self.convergence()
                except graph.GraphError:
                    evidence = {}
                step = self.next_phase(evidence)
                self.assertEqual(step["node"], "ZERO")
                self.assertEqual(step["operations"][:2], ["BOOTSTRAP_LEDGER", "ANCHOR_INVALIDATION"])

    def test_mutable_state_change_does_not_invalidate_the_anchor(self) -> None:
        self.write(MUTABLE, '{"ledger": [{"status": "HYPOTHESIS"}]}\n')
        self.commit("settle mutable control output")
        evidence = self.convergence()
        self.assertEqual(evidence["ZERO"]["anchor_id"], "fixture-anchor")
        self.assertEqual(self.next_phase(evidence)["node"], "REPEAT-1")


if __name__ == "__main__":
    unittest.main()
