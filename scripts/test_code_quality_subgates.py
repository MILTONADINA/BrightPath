#!/usr/bin/env python3
"""Mutation-oriented regression tests for the dedicated workflow subgates."""

from __future__ import annotations

import importlib.util
from pathlib import Path
import sys
import tempfile
import unittest


MODULE_PATH = Path(__file__).with_name("code-quality-subgates.py")
ROOT = MODULE_PATH.parents[1]
WORKFLOW_PATH = ROOT / ".github" / "workflows" / "code-quality-gates.yml"
SPEC = importlib.util.spec_from_file_location("code_quality_subgates", MODULE_PATH)
assert SPEC and SPEC.loader
gate = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = gate
SPEC.loader.exec_module(gate)


class UnboundedQueryTests(unittest.TestCase):
    def test_top_level_take_passes(self) -> None:
        calls, violations = gate.unbounded_find_many(
            "await prisma.students.findMany({ where: { tenant_id }, take: 100 });"
        )
        self.assertEqual((calls, violations), (1, []))

    def test_nested_take_does_not_bound_parent(self) -> None:
        calls, violations = gate.unbounded_find_many(
            "await prisma.students.findMany({ include: { grades: { take: 5 } } });"
        )
        self.assertEqual(calls, 1)
        self.assertEqual(violations, [1])

    def test_shorthand_top_level_take_passes(self) -> None:
        self.assertEqual(
            gate.unbounded_find_many("await db.students.findMany({ where, take });"),
            (1, []),
        )

    def test_comments_and_strings_cannot_fake_take(self) -> None:
        source = "await db.students.findMany({ where: { note: 'take: 5' } /* take: 5 */ });"
        self.assertEqual(gate.unbounded_find_many(source), (1, [1]))

    def test_justified_domain_bound_is_explicit(self) -> None:
        source = (
            "await db.students.findMany({\n"
            "  // prisma-scan-allow-unbounded: one class roster\n"
            "  where: { class_id },\n"
            "});\n"
        )
        self.assertEqual(gate.unbounded_find_many(source), (1, []))

    def test_unmatched_query_fails_closed(self) -> None:
        self.assertEqual(gate.unbounded_find_many("db.x.findMany({ where: {}"), (1, [1]))

    def test_missing_backend_tree_is_not_clean(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaisesRegex(gate.GateFailure, "required source tree is missing"):
                gate.check_unbounded_queries(Path(directory), minimum_files=1, minimum_calls=1)

    def test_empty_backend_tree_is_not_clean(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            (Path(directory) / "backend/src").mkdir(parents=True)
            with self.assertRaisesRegex(gate.GateFailure, "scanned only 0 files"):
                gate.check_unbounded_queries(Path(directory), minimum_files=1, minimum_calls=1)

    def test_absence_requires_a_findmany_canary(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "backend/src/ok.ts"
            source.parent.mkdir(parents=True)
            source.write_text("export const ok = true;\n", encoding="utf-8")
            with self.assertRaisesRegex(gate.GateFailure, "inspected only 0 literal calls"):
                gate.check_unbounded_queries(Path(directory), minimum_files=1, minimum_calls=1)


class GodFileTests(unittest.TestCase):
    def test_missing_each_required_tree_fails_closed(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaisesRegex(gate.GateFailure, "required source tree is missing"):
                gate.god_file_classes(Path(directory))

    def test_line_counter_detects_over_limit_mutation(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "large.ts"
            path.write_text("x\n" * 201, encoding="utf-8")
            cls = gate.FileClass("canary", [path], 1, 200)
            gate._require_floor(cls.label, cls.files, cls.minimum)
            lines = path.read_text(encoding="utf-8").count("\n")
            self.assertGreater(lines, cls.limit)

    def test_per_tree_floor_cannot_be_paid_by_healthy_sibling(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            healthy = [root / f"file-{index}.ts" for index in range(3)]
            gate._require_floor("healthy", healthy, 2)
            with self.assertRaisesRegex(gate.GateFailure, "missing sibling"):
                gate._require_floor("missing sibling", [], 1)


class WorkflowWiringTests(unittest.TestCase):
    def test_ci_delegates_both_absence_claims_to_the_mutation_tested_gate(self) -> None:
        workflow = WORKFLOW_PATH.read_text(encoding="utf-8")
        self.assertIn(
            "run: python3 scripts/code-quality-subgates.py god-files",
            workflow,
        )
        self.assertIn(
            "run: python3 scripts/code-quality-subgates.py unbounded-queries",
            workflow,
        )
        self.assertEqual(
            workflow.count("run: python3 scripts/test_code_quality_subgates.py"),
            2,
        )
        self.assertNotIn("find apps/portal/src -name '*.tsx'", workflow)
        self.assertNotIn("for root, dirs, files in os.walk('backend/src')", workflow)


if __name__ == "__main__":
    unittest.main()
