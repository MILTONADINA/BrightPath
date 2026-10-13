"""Real Git-backed proposals with synthetic graph selection; never permission."""
import base64
import copy
from contextlib import contextmanager
import hashlib
import json
import subprocess
import sys
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_admission as admission
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_scope_policy as scope_policy
from scripts.masterpiece import test_graph_workspace as fixtures
from scripts.masterpiece import graph_product_tasks as product_tasks


@contextmanager
def scope_declaration_fixture(*, _projection_child=False):
    """One explicit source-input double for scope mechanics, never product proof.

    Keep the actual projector, source rederivation and stale-graph refusals. Only
    these two catalogue reads use a bounded synthetic declaration; production
    projection and product-specific tests run without this per-test context.
    """
    read_source = graph.read_source
    source = 'docs/architecture/ENGINEERING_GRAPH.md'
    raw, digest = read_source(runtime.ROOT, source)
    anchor = 'Complete, source-bound task declarations drive package dependencies and next selection without granting approval.'
    assert raw.decode().count(anchor) == 1
    reference = {'path': source, 'sha256': digest, 'anchor': anchor}
    task = {'id': 'PRODUCT-SYNTHETIC-SCOPE', 'title': 'Synthetic scope mechanics; no product approval',
        'work_kind': product_tasks.DEVELOPMENT_KIND, 'authority': 'engineering', 'package': 'D2',
        'requires': ['GRAPH-SETUP', 'BLUEPRINT-SEMANTICS'],
        'requirement_ids': ['BP-PILOT-OUTCOME-001'],
        'ac_map': [{'requirement_id': 'BP-PILOT-OUTCOME-001',
                    'acceptance_id': 'BP-PILOT-OUTCOME-AC-001', 'verification': reference}],
        'input_paths': [source, *product_tasks.declarations.RECIPE_INPUTS],
        'write_paths': ['backend/src/synthetic-scope-fixture.ts'],
        'trace': {key: reference for key in product_tasks.declarations.TRACE},
        'verification_recipe': product_tasks.declarations.RECIPE}
    boundary = {key: task[key] for key in ('package', 'authority', 'requirement_ids',
                                          'input_paths', 'write_paths', 'requires')}
    boundary['source'] = reference
    inputs = {
        product_tasks.DEVELOPMENT_PATH: {'schema_version': 1, 'kind': 'PRODUCT_TASK_DECLARATIONS', 'tasks': [task]},
        product_tasks.BOUNDARIES_PATH: {'schema_version': 1, 'kind': 'PRODUCT_TASK_BOUNDARIES', 'boundaries': [boundary]},
    }
    encoded = {name: json.dumps(value, sort_keys=True).encode() for name, value in inputs.items()}
    def fixture_read(root, relative):
        if Path(root).resolve() == runtime.ROOT.resolve() and relative in encoded:
            content = encoded[relative]
            return content, hashlib.sha256(content).hexdigest()
        return read_source(root, relative)
    spawn = subprocess.Popen
    worker = str(runtime.ROOT / 'scripts/masterpiece/graph_check_worker.py')
    cli = str(runtime.ROOT / 'scripts/masterpiece/engineering_graph.py')
    def fixture_spawn(command, *args, **kwargs):
        # Propagate these two source inputs only to this fixture's real fixed
        # projection worker, and its exact status CLI subprocess. The worker
        # still owns admission, all registered cases, and the complete report.
        values = list(command) if isinstance(command, (list, tuple)) else []
        if values[:5] == [sys.executable, '-I', '-B', worker, 'graph-projection-v1']:
            entry, offset = 'graph_check_worker', 3
        elif _projection_child and values == [sys.executable, '-B', cli, 'status']:
            entry, offset = 'engineering_graph', 2
        else:
            return spawn(command, *args, **kwargs)
        source = f'''import sys
sys.path.insert(0, {str(runtime.ROOT)!r})
import scripts.masterpiece
scripts.masterpiece.__path__ = [{str(Path(__file__).resolve().parent)!r}, *scripts.masterpiece.__path__]
from scripts.masterpiece.test_graph_admission import scope_declaration_fixture
from scripts.masterpiece import {entry} as entry
sys.argv = sys.argv[1:]
with scope_declaration_fixture(_projection_child=True):
    raise SystemExit(entry.main())
'''
        # Preserve interpreter flags, logical argv, environment, pipes, session
        # and inherited lease descriptors; only the fixture input context wraps
        # the actual entrypoint. Unrelated subprocesses keep their exact argv.
        return spawn([*values[:offset], '-c', source, *values[offset:]], *args, **kwargs)
    with patch.object(graph, 'read_source', side_effect=fixture_read), \
            patch.object(subprocess, 'Popen', side_effect=fixture_spawn):
        yield


def reproject_fixture(value):
    """Refresh canonical downstream declarations after intentional fixture edits."""
    contributed = {node["id"] for node in value["nodes"]
                   if node["id"].startswith(("product-source:", "PRODUCT-"))}
    value["nodes"] = [node for node in value["nodes"] if node["id"] not in contributed]
    value["edges"] = [edge for edge in value["edges"]
                      if edge["from"] not in contributed and edge["to"] not in contributed]
    for node in value["nodes"]:
        if node["id"] in product_tasks.declarations.PACKAGES:
            node["gaps"] = [gap for gap in node["gaps"] if not gap.startswith("product decomposition gap:")]
    product_tasks.project_development(runtime.ROOT, value, graph.read_source,
                                     graph.strict_json, graph.validate, graph.GraphError)
    return value


class AdmissionProposalTests(unittest.TestCase):
    def setUp(self):
        fixtures.WorkspaceTests.setUp(self)
        declarations = scope_declaration_fixture()
        declarations.__enter__()
        self.addCleanup(declarations.__exit__, None, None, None)
        self.evidence = tempfile.TemporaryDirectory(prefix="brightpath-scope-evidence-")
        self.addCleanup(self.evidence.cleanup)
        self.directory = Path(self.evidence.name).resolve()
        runtime.initialize(self.directory)
        self.value = graph.build()
        task = next(node for node in self.value["nodes"] if node["id"] == "GRAPH-ADMISSION")
        task["payload"]["write_paths"] = ["src/edit.txt", "src/new.txt"]
        reproject_fixture(self.value)
        self.assign("GRAPH-ADMISSION")

    def test_fixture_reprojection_preserves_stale_declaration_refusal(self):
        changed = copy.deepcopy(self.value)
        next(node for node in changed["nodes"] if node["id"] == "GRAPH-ADMISSION")["payload"]["write_paths"] = ["src/changed.txt"]
        next(node for node in changed["nodes"]
             if node["id"] == "product-source:docs/product/PRODUCT_DEVELOPMENT_TASKS.json")["payload"]["sha256"] = "0" * 64
        with self.assertRaisesRegex(graph.GraphError, "projection is stale or substituted"):
            runtime.binding(changed)
        reproject_fixture(changed)
        self.assertNotEqual(runtime.binding(self.value), runtime.binding(changed))

    def assign(self, node):
        selected = {"action": "REVIEW_OR_DECOMPOSE", "node": node, "graph_sha256": graph.digest(self.value),
                    "source_binding": runtime.binding(self.value)}
        with patch.object(graph, "build", return_value=self.value), patch.object(controller, "next_work", return_value=selected):
            self.active = handoffs.assign(self.directory, "codex-main", expected_graph=graph.digest(self.value))["active"]

    def prepare(self, owner="codex-main", seq=0, changes=None):
        data = changes if changes is not None else {"changes": [{"path": "src/edit.txt", "after_base64": base64.b64encode(b"exact proposed delta\n").decode()}]}
        with patch.object(graph, "ROOT", self.root), patch.object(graph, "build", return_value=self.value):
            return admission.prepare(self.directory, owner, self.active["id"], seq, data)

    def test_preparation_returns_exact_proposal_without_writes_or_authority(self):
        database = (self.directory / "attempts.sqlite3").read_bytes()
        result = self.prepare()
        self.assertEqual(result["kind"], "ENGINEERING_PROPOSAL_ONLY")
        self.assertEqual(result["task"], "GRAPH-ADMISSION")
        self.assertEqual(result["baseline"], self.baseline)
        self.assertEqual(result["capsule"]["baseline_sha256"], graph.digest(self.baseline))
        self.assertFalse(result["implementation_authority"])
        self.assertTrue(result["independent_scope_review_required"])
        self.assertEqual((self.root / "src/edit.txt").read_bytes(), b"base\n")
        self.assertEqual((self.directory / "attempts.sqlite3").read_bytes(), database)

    def test_wrong_owner_sequence_and_boolean_sequence_are_refused(self):
        for owner, seq in (("another-owner", 0), ("codex-main", 1), ("codex-main", False)):
            with self.assertRaises(graph.GraphError):
                self.prepare(owner, seq)

    def test_product_handoff_cannot_prepare_implementation_scope(self):
        handoffs.append(self.directory, self.active["id"], "codex-main", 0, "RELEASED", {"reason": "fixture transfer"})
        self.assign("D1")
        with self.assertRaisesRegex(graph.GraphError, "product or owner"):
            self.prepare()

    def test_blueprint_reconciliation_handoff_prepares_documentation_only_scope(self):
        handoffs.append(self.directory, self.active["id"], "codex-main", 0, "RELEASED", {"reason": "fixture transfer"})
        for relative in (
            "docs/architecture/BLUEPRINT_RECONCILIATION.json",
            "docs/architecture/BLUEPRINT_RECONCILIATION.md",
            "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv",
            "docs/product/PRODUCT_SPEC.md",
            "docs/product/BLUEPRINT_RECONCILIATION_TASKS.json",
        ):
            path = self.root / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("fixture source\n")
        fixtures.workspace.git(self.root, "add", ".")
        fixtures.workspace.git(self.root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "fixture docs")
        self.baseline = fixtures.workspace.snapshot(self.root)
        self.assign("BP-RECON-001")
        path = "docs/product/PRODUCT_SPEC.md"
        result = self.prepare(changes={"changes": [{"path": path, "after_base64": base64.b64encode(b"fixture revised source\n").decode()}]})
        self.assertEqual(result["task"], "BP-RECON-001")
        self.assertEqual(result["capsule"]["changes"][0]["path"], path)
        with runtime.connect(self.directory) as db:
            record = handoffs.current_record(db)
        with patch.object(graph, "ROOT", self.root):
            scope_policy.candidate(result, self.value, result["source_binding"], record, self.baseline)
        with self.assertRaisesRegex(graph.GraphError, "outside admissible"):
            self.prepare(changes={"changes": [{"path": "backend/unsafe.ts", "after_base64": "YQ=="}]})

    def test_extra_approval_and_duplicate_paths_are_refused(self):
        data = {"changes": [{"path": "src/edit.txt", "after_base64": "YQ=="}]}
        with self.assertRaises(graph.GraphError):
            self.prepare(changes={**data, "approved": True})
        with self.assertRaisesRegex(graph.GraphError, "duplicate"):
            self.prepare(changes={"changes": data["changes"] * 2})

    def test_declared_scope_not_caller_paths_controls_proposal(self):
        with self.assertRaisesRegex(graph.GraphError, "outside admissible"):
            self.prepare(changes={"changes": [{"path": "src/keep.txt", "after_base64": "YQ=="}]})

    def test_process_lease_prevents_competing_scope_proposal(self):
        with runtime.lease(self.directory), self.assertRaisesRegex(graph.GraphError, "RUNNING"):
            self.prepare()

    def test_dirty_targets_carry_explicit_review_requirement(self):
        (self.root / "src/edit.txt").write_bytes(b"engineer work\n")
        result = self.prepare()
        self.assertTrue(result["capsule"]["changes"][0]["dirty_preservation_review_required"])
        self.assertTrue(result["independent_scope_review_required"])
        self.assertFalse(result["implementation_authority"])


    def test_invalid_base64_is_refused_before_any_workspace_change(self):
        with self.assertRaises(ValueError):
            self.prepare(changes={"changes": [{"path": "src/edit.txt", "after_base64": "***"}]})
        self.assertEqual((self.root / "src/edit.txt").read_bytes(), b"base\n")


if __name__ == "__main__":
    unittest.main()
