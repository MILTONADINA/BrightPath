#!/usr/bin/env python3
"""Mutation-oriented regression tests for the dedicated workflow subgates."""

from __future__ import annotations

import importlib.util
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch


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

    def test_no_argument_query_is_maximally_unbounded(self) -> None:
        self.assertEqual(gate.unbounded_find_many("await db.students.findMany();"), (1, [1]))

    def test_variable_argument_cannot_hide_the_bound(self) -> None:
        self.assertEqual(
            gate.unbounded_find_many("await db.students.findMany(args);"),
            (1, [1]),
        )

    def test_reviewed_variable_argument_requires_an_explicit_marker(self) -> None:
        source = (
            "await db.students.findMany(\n"
            "  // prisma-scan-allow-unbounded: bounded by shared pager\n"
            "  args,\n"
            ");\n"
        )
        self.assertEqual(gate.unbounded_find_many(source), (1, []))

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
            with self.assertRaisesRegex(gate.GateFailure, "inspected only 0 calls"):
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
            with patch.object(gate, "god_file_classes", return_value=[cls]):
                total, violations = gate.check_god_files(Path(directory))
            self.assertEqual(total, 1)
            self.assertEqual(
                violations,
                ["large.ts: 201 lines (limit 200)"],
            )

    def test_css_arb_and_previously_skipped_sources_are_capped(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            backend = root / "backend/src"
            portal = root / "apps/portal/src"
            flutter = root / "apps/flutter/lib"
            backend.mkdir(parents=True)
            (portal / "lib/rbac").mkdir(parents=True)
            (flutter / "l10n").mkdir(parents=True)
            css = portal / "index.css"
            roles = portal / "lib/rbac/roles.ts"
            arb = flutter / "l10n/app_en.arb"
            css.write_text("x\n", encoding="utf-8")
            roles.write_text("x\n", encoding="utf-8")
            arb.write_text("x\n", encoding="utf-8")
            classes = gate.god_file_classes(root)
            portal_files = next(item.files for item in classes if item.label == "portal source")
            flutter_files = next(item.files for item in classes if item.label == "Flutter source")
            self.assertEqual(portal_files, [css, roles])
            self.assertEqual(flutter_files, [arb])

    def test_nonstandard_controller_filename_is_still_capped(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            backend = root / "backend/src"
            backend.mkdir(parents=True)
            (root / "apps/portal/src").mkdir(parents=True)
            (root / "apps/flutter/lib").mkdir(parents=True)
            route = backend / "events.gateway.ts"
            route.write_text(
                "import { Controller } from '@nestjs/common';\n"
                "@Controller('events')\n"
                "export class EventsGateway {}\n",
                encoding="utf-8",
            )
            classes = gate.god_file_classes(root)
            controllers = next(item for item in classes if item.label == "backend controllers")
            self.assertEqual(controllers.files, [route])

    def test_controller_prose_cannot_manufacture_a_route_owner(self) -> None:
        self.assertFalse(
            gate.source_has_controller_decorator(
                "const prose = \"@Controller('fake')\"; // @Controller('also-fake')\n"
            )
        )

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
