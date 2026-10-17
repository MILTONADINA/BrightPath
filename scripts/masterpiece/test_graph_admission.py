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


@contextmanager
def synthetic_native_prerequisite():
    """Existing mechanical fixtures only; never qualifies the native start gate."""
    with patch.object(admission, 'proposal_task_start', return_value=None):
        yield


class AdmissionProposalTests(unittest.TestCase):
    def setUp(self):
        fixtures.WorkspaceTests.setUp(self)
        native = synthetic_native_prerequisite()
        native.__enter__(); self.addCleanup(native.__exit__, None, None, None)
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


class FeatureAdmissionDispositionTests(unittest.TestCase):
    """Real feature replay/admission; declared synthetic graph/control seams only.

    The helper fixture creates actual private SQLite rows and hashed review
    process artifacts. No provider process, canonical receipt or product check
    is claimed. Graph discovery, selection, prerequisite history, workspace and
    control snapshots are explicit fixture seams, never implementation proof.
    """

    def setUp(self):
        from scripts.masterpiece import graph_feature_semantics as features
        from scripts.masterpiece import graph_completion as completion
        from scripts.masterpiece import graph_authorities as authorities
        from scripts.masterpiece import graph_workspace as workspace
        from scripts.masterpiece.test_graph_feature_semantics import FeatureSemanticReceiptTests
        self.features = features
        self.fixture = f = FeatureSemanticReceiptTests()
        self.addCleanup(f.doCleanups)
        f.setUp()
        # Keep the real fixed web recipe check: the exact AC anchor names its
        # synthetic test source, without executing that source or a web check.
        case = 'VITEST-CASE apps/portal/src/tests/feature-admission.test.ts::synthetic feature admission'
        f.source.write_text(f.source.read_text() + case + '\n')
        digest = features.digest_bytes(f.source.read_bytes())
        def refresh(value):
            if isinstance(value, dict):
                if value.get('path') == 'spec.md' and 'sha256' in value:
                    value['sha256'] = digest
                for item in value.values():
                    refresh(item)
            elif isinstance(value, list):
                for item in value:
                    refresh(item)
        refresh(f.declaration)
        refresh(f.input)
        f.declaration['ac_map'][0]['verification'] = {**f.reference, 'anchor': case, 'sha256': digest}
        self.requirement = {'id': 'FEATURE-TEST-001', 'kind': 'requirement',
                            'authority': 'engineering', 'payload': {
                                'disposition': 'PENDING_INDEPENDENT_SEMANTIC_REVIEW'}}
        self.nodes = {f.task: f.node, self.requirement['id']: self.requirement,
                      'GRAPH-TOOL-PARITY': {'id': 'GRAPH-TOOL-PARITY', 'kind': 'task',
                          'authority': 'engineering', 'payload': {'write_paths': []}}}
        self.requires = {key: set() for key in self.nodes}
        self.requires[f.task] = {'GRAPH-TOOL-PARITY'}
        self.enterContext(patch.object(graph, 'validate', side_effect=lambda value:
                                      (self.nodes, self.requires, sorted(self.nodes))))
        self.rebound = {**f.integration, 'seq': 1, 'head_sha': 'd' * 64}
        self.selected = {'action': 'RESUME_HANDOFF', 'node': f.task, 'handoff': self.rebound}
        self.local = {'available': {'GRAPH-TOOL-PARITY': 'c' * 64}}
        self.canonical = {'graph_sha256': graph.digest(f.value), 'authority_evidence': []}
        self.baseline = {'synthetic': 'workspace snapshot only; no Git authority'}
        self.revocation = {'findings': [], 'reference': None}
        self.enterContext(patch.object(controller, 'next_observation', side_effect=lambda *a, **k:
            {'primary': copy.deepcopy(self.selected), 'observations': {'canonical': copy.deepcopy(self.canonical)}}))
        self.enterContext(patch.object(completion, 'observe', side_effect=lambda *a, **k: copy.deepcopy(self.local)))
        self.enterContext(patch.object(workspace, 'snapshot', side_effect=lambda *a: copy.deepcopy(self.baseline)))
        self.enterContext(patch.object(admission, 'product_control', side_effect=lambda db: copy.deepcopy(self.revocation)))
        self.legacy = self.enterContext(patch.object(authorities, 'blueprint_review',
            side_effect=graph.GraphError('SYNTHETIC legacy global replay reached; no approval fixture')))
        with f.connect(f.evidence, writable=True) as db:
            db.execute('CREATE TABLE graph_completion (id TEXT PRIMARY KEY, task TEXT NOT NULL, '
                       'request_sha TEXT NOT NULL, response_sha TEXT)')
            db.execute('INSERT INTO graph_completion VALUES (?, ?, ?, ?)',
                       ('synthetic-core-receipt', 'GRAPH-TOOL-PARITY', 'e' * 64, 'f' * 64))
        self.proposal = {'kind': 'PRODUCT_PROPOSAL_V1', 'task': f.task,
                         'handoff': f.integration['id'], 'owner': f.integration['owner'],
                         'seq': self.rebound['seq'], 'source_binding': 'b' * 64,
                         'baseline': copy.deepcopy(self.baseline)}

    def accepted(self):
        prepared = self.fixture.prepare()
        self.fixture.record(prepared)
        proof = self.features.evidence_for_task(self.fixture.evidence, self.fixture.value, self.fixture.task)
        self.features.validate_proof(proof, current=True)
        return prepared, proof

    def authority(self, **kwargs):
        return admission.product_authority(self.fixture.evidence, self.proposal, **kwargs)

    def test_pending_register_row_uses_exact_current_review_with_selected_rebound_handoff(self):
        prepared, proof = self.accepted()
        self.assertEqual(prepared['request']['integration_handoff']['seq'], 0)
        self.assertEqual(self.selected['handoff']['seq'], 1)
        self.assertEqual(self.proposal['handoff'], prepared['request']['integration_handoff']['id'])
        result = self.authority()
        self.assertEqual(result['kind'], 'FEATURE_PRODUCT_S0_AUTHORITY_V1')
        self.assertEqual(result['identity'], proof)
        self.assertEqual(result['reference'], proof['reference'])
        self.assertEqual(result['inputs'], {})
        self.assertEqual(result['prerequisites'], self.local['available'])
        self.assertEqual(result['declaration'], self.fixture.node)
        self.assertEqual(result['prerequisite_receipts'], [{'id': 'synthetic-core-receipt',
            'task': 'GRAPH-TOOL-PARITY', 'request_sha': 'e' * 64, 'response_sha': 'f' * 64}])
        self.assertEqual(self.requirement['payload']['disposition'], 'PENDING_INDEPENDENT_SEMANTIC_REVIEW')
        self.assertNotIn('BLUEPRINT-SEMANTICS', result['prerequisites'])
        self.assertNotIn('implementation_authority', result)
        self.legacy.assert_not_called()

    def test_pending_register_row_without_or_pending_review_refuses_without_global_fallback(self):
        with self.assertRaisesRegex(graph.GraphError, 'no retained independent feature authority'):
            self.authority()
        self.fixture.prepare()
        with self.assertRaisesRegex(graph.GraphError, 'independent feature review is pending'):
            self.authority()
        self.legacy.assert_not_called()

    def test_rejected_independent_feature_review_never_falls_back_to_global_authority(self):
        prepared = self.fixture.prepare()
        self.fixture.record(prepared, reject=True)
        with self.assertRaisesRegex(graph.GraphError, 'independent feature review rejected'):
            self.authority()
        self.legacy.assert_not_called()

    def test_changed_material_input_makes_accepted_feature_authority_stale(self):
        self.accepted()
        self.fixture.other.write_text('changed synthetic material contract\n')
        with self.assertRaisesRegex(graph.GraphError, 'specification/material inputs changed'):
            self.authority()
        self.legacy.assert_not_called()

    def test_feature_receipt_cannot_override_owner_pending_roadmap_or_unknown_disposition(self):
        self.accepted()
        for disposition in ('PENDING_OWNER_DECISION', 'ROADMAP', 'OUT_OF_SCOPE', 'N/A',
                            'CONFLICT', 'UNRECOGNIZED_DISPOSITION', None):
            with self.subTest(disposition=disposition):
                self.requirement['payload']['disposition'] = disposition
                with self.assertRaisesRegex(graph.GraphError, 'cannot override owner-pending, roadmap'):
                    self.authority()
        # A requirement with no disposition key at all is refused too, never a KeyError.
        del self.requirement['payload']['disposition']
        with self.subTest(disposition='<missing key>'), self.assertRaisesRegex(
                graph.GraphError, 'cannot override owner-pending, roadmap'):
            self.authority()
        self.assertEqual(admission.refused_requirement_dispositions(
            self.nodes, self.nodes[self.fixture.task]), {self.requirement['id']: None})
        self.legacy.assert_not_called()

    def test_every_referenced_requirement_is_judged_by_the_one_disposition_predicate(self):
        # INV-VERIFY-052, D8: feature admission refuses when ANY referenced requirement carries a refused
        # disposition, whether it is the first, a middle or the last, and the shared predicate names exactly the
        # refused requirements, each under its own disposition. The accepted proof is bound to the original
        # one-requirement declaration, so the multi-requirement declaration is a copy that only the gate sees.
        self.accepted()
        admitted = {self.requirement['id']: 'PENDING_INDEPENDENT_SEMANTIC_REVIEW',
                    'FEATURE-TEST-002': 'ACCEPTED', 'FEATURE-TEST-003': 'IMPLEMENTED'}
        for key in ('FEATURE-TEST-002', 'FEATURE-TEST-003'):
            self.nodes[key] = {**self.requirement, 'id': key, 'payload': {'disposition': admitted[key]}}
            self.requires[key] = set()
        task = copy.deepcopy(self.nodes[self.fixture.task])
        task['payload']['requirement_ids'] = list(admitted)
        self.nodes[self.fixture.task] = task
        for refused in (None, *admitted):
            with self.subTest(refused=refused):
                for key, disposition in admitted.items():
                    self.nodes[key]['payload']['disposition'] = 'ROADMAP_CANDIDATE' if key == refused else disposition
                self.assertEqual(admission.refused_requirement_dispositions(self.nodes, task),
                                 {} if refused is None else {refused: 'ROADMAP_CANDIDATE'})
                if refused is not None:
                    with self.assertRaisesRegex(graph.GraphError, 'cannot override owner-pending, roadmap'):
                        self.authority()
        # Two refused requirements under different dispositions are both named; the admitted one is not.
        self.nodes[self.requirement['id']]['payload']['disposition'] = 'PENDING_OWNER_DECISION'
        self.nodes['FEATURE-TEST-002']['payload']['disposition'] = admitted['FEATURE-TEST-002']
        self.nodes['FEATURE-TEST-003']['payload']['disposition'] = 'OUT_OF_SCOPE'
        self.assertEqual(admission.refused_requirement_dispositions(self.nodes, task),
                         {self.requirement['id']: 'PENDING_OWNER_DECISION', 'FEATURE-TEST-003': 'OUT_OF_SCOPE'})
        with self.assertRaisesRegex(graph.GraphError, 'cannot override owner-pending, roadmap'):
            self.authority()
        self.legacy.assert_not_called()

    def test_current_feature_proof_still_requires_selected_owner_and_all_declared_prerequisites(self):
        self.accepted()
        original = copy.deepcopy(self.selected)
        for selected in ({**original, 'action': 'REVALIDATE_HANDOFF'},
                         {**original, 'node': 'PRODUCT-D3-OTHER'},
                         {**original, 'handoff': {**self.rebound, 'id': 'another-handoff'}}):
            with self.subTest(selected=selected):
                self.selected = selected
                with self.assertRaisesRegex(graph.GraphError, 'prerequisites/ownership do not admit'):
                    self.authority()
        self.selected = original
        self.local['available'].clear()
        with self.assertRaisesRegex(graph.GraphError, 'prerequisites lack current independent evidence'):
            self.authority()
        self.local['available']['GRAPH-TOOL-PARITY'] = 'c' * 64
        self.requires[self.fixture.task].add('BLUEPRINT-SEMANTICS')
        with self.assertRaisesRegex(graph.GraphError, 'separately reviewed declaration transition'):
            self.authority()
        self.legacy.assert_not_called()

    def test_feature_material_change_during_selection_refuses_terminal_admission(self):
        self.accepted()
        def changed(*args, **kwargs):
            self.fixture.other.write_text('changed after first exact accepted proof\n')
            return {'primary': copy.deepcopy(self.selected),
                    'observations': {'canonical': copy.deepcopy(self.canonical)}}
        with patch.object(controller, 'next_observation', side_effect=changed):
            with self.assertRaisesRegex(graph.GraphError, 'specification/material inputs changed'):
                self.authority()
        self.legacy.assert_not_called()

    def test_legacy_global_path_keeps_accepted_implemented_guard_and_canonical_replay(self):
        self.fixture.node['payload']['requires'] = ['GRAPH-SETUP', 'BLUEPRINT-SEMANTICS']
        self.requires[self.fixture.task] = {'GRAPH-SETUP', 'BLUEPRINT-SEMANTICS'}
        reference = {'round_dir': str(self.fixture.evidence), 'receipt_sha256': '9' * 64}
        for disposition in ('PENDING_INDEPENDENT_SEMANTIC_REVIEW', 'PENDING_OWNER_DECISION',
                            'ROADMAP', 'APPROVED_REQUIREMENT', 'UNRECOGNIZED_DISPOSITION', None):
            with self.subTest(disposition=disposition):
                self.requirement['payload']['disposition'] = disposition
                with self.assertRaisesRegex(graph.GraphError, 'pending product requirements'):
                    self.authority(review_round=reference)
        self.legacy.assert_not_called()
        for disposition in ('ACCEPTED', 'IMPLEMENTED'):
            with self.subTest(disposition=disposition):
                self.requirement['payload']['disposition'] = disposition
                with self.assertRaisesRegex(graph.GraphError, 'SYNTHETIC legacy global replay reached'):
                    self.authority(review_round=reference)
        self.assertEqual(self.legacy.call_count, 2)


class NativeTaskStartTests(unittest.TestCase):
    """Real Git/SQLite/lease/producer/admission; graph/provider facts synthetic.

    No native authorization helper or consumer is stubbed. Only graph selection,
    source identity and the separately tested dual-runtime/provider boundary use
    explicit fixtures. No provider process, model launch or product proof.
    """
    def setUp(self):
        import os
        from scripts.masterpiece import graph_ge_bridge as bridge
        from scripts.masterpiece import graph_workspace as workspace
        self.bridge, self.workspace = bridge, workspace
        fixtures.WorkspaceTests.setUp(self)
        evidence = tempfile.TemporaryDirectory(prefix='native-task-fixture-')
        self.addCleanup(evidence.cleanup); self.directory = Path(evidence.name).resolve()
        self.directory.chmod(0o700)
        runtime.initialize(self.directory)
        catalogue = json.loads((Path(__file__).with_name('engineering-graph.json')).read_text())
        declaration = copy.deepcopy(next(t for t in catalogue['tasks'] if t['id'] == 'GRAPH-ADMISSION'))
        declaration['write_paths'] = ['src/edit.txt']
        task = {'id': declaration['id'], 'kind': 'task', 'authority': 'engineering',
                'priority': 1, 'gaps': [], 'payload': declaration}
        # Keep the real declaration's parent chain in this synthetic graph.
        package = {'id': declaration['package'], 'kind': 'task', 'authority': 'engineering',
                   'priority': 1, 'gaps': [], 'payload': {}}
        self.value = {'schema_version': 1, 'execution': next(iter(graph.EXECUTION_MODES)),
                      'nodes': [task, package],
                      'edges': [{'from': package['id'], 'to': task['id'], 'type': 'requires'}]}
        for context in (patch.object(graph, 'ROOT', self.root), patch.object(graph, 'build', return_value=self.value),
                        patch.object(runtime, 'binding', side_effect=graph.digest)):
            context.start(); self.addCleanup(context.stop)
        selected = {'action': 'REVIEW_OR_DECOMPOSE', 'node': task['id'],
                    'graph_sha256': graph.digest(self.value), 'source_binding': graph.digest(self.value)}
        with patch.object(controller, 'next_work', return_value=selected):
            handoffs.assign(self.directory, 'native-fixture-owner', expected_graph=graph.digest(self.value))
        # The public observation omits head_sha; use the actual retained record.
        with runtime.connect(self.directory) as db:
            self.active = handoffs.current_record(db)
        self.selection = {'action': 'RESUME_HANDOFF', 'node': task['id'], 'handoff': self.active}
        self.identity = self.private('operator.json', b'{"fixture":"operator-attested identity, not authentication"}')
        self.profile = {'binding': {'profiles_sha256': '2' * 64}, 'policy': {'fixture': 'reviewed decision policy'}}
        self.data = {'generation': 1, 'summary': 'Synthetic scoped native task for a bounded authority fixture',
            'project_id': 'brightpath-native-fixture', 'reservation': None, 'service': {'fixture': 'owned readiness'},
            'runner': {'tool': 'claude', 'provider': 'anthropic', 'model': 'fixture-model', 'effort': None,
                       'identity_path': str(self.identity), 'identity_sha256': hashlib.sha256(self.identity.read_bytes()).hexdigest()}}
        self.calls = []
        for context in (patch.object(controller, 'next_work', side_effect=lambda *a, **k: copy.deepcopy(self.selection)),
                        patch.object(admission, '_native_profile', side_effect=lambda: copy.deepcopy(self.profile)),
                        patch.object(bridge, '_config', return_value={'projectId': self.data['project_id']}),
                        patch.object(bridge, '_transport_service_profile', return_value='synthetic-profile'),
                        patch.object(bridge, '_transport_service_status', return_value={'synthetic': True}),
                        patch.object(bridge, 'native_dual_replay', side_effect=self.dual, create=True)):
            context.start(); self.addCleanup(context.stop)

    def private(self, name, raw):
        import os
        path = self.directory / name
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as stream:
            stream.write(raw)
        return path

    def dual(self, attempt, request, **pins):
        # Shared neutral helper's actual custody/provider tests are separate.
        # Here only a known fixture RESULT is admitted; arbitrary caller pins fail.
        if (pins['expected_request_sha256'] != graph.digest(request)
                or pins['expected_result_sha256'] != hashlib.sha256((attempt / 'RESULT.json').read_bytes()).hexdigest()):
            raise graph.GraphError('synthetic neutral terminal refused changed pins')
        self.calls.append(graph.digest(request))
        return {'synthetic_both': True}

    def prepared(self):
        self.prepared_value = admission.native_prepare(self.directory, 'native-fixture-owner',
            'native-fixture-reviewer', self.active['id'], 0, copy.deepcopy(self.data))
        request = self.prepared_value['request']; sha = self.prepared_value['request_sha256']
        response = {'kind': 'NATIVE_TASK_REVIEW_V1', 'request_id': request['id'], 'request_sha256': sha,
            'reviewer': request['reviewer'], 'decision': 'ACCEPT', 'subject_sha256': graph.digest(request['subject']),
            'export_sha256': graph.digest(request['decision_export']),
            'runner_sha256': graph.digest(request['subject']['runner']), 'reasoning': 'Explicit synthetic independent export/identity facts.',
            'findings': [], 'limitations': [], 'exclusions': admission.NATIVE_EXCLUSIONS}
        self.review = self.private(request['id'] + '.review.json', admission._native_canonical(response).encode())
        self.review_sha = hashlib.sha256(self.review.read_bytes()).hexdigest()
        self.attempt = self.directory / ('dual-' + request['id']); self.attempt.mkdir(mode=0o700)
        result = self.attempt / 'RESULT.json'; result.write_bytes(b'{"synthetic_both":true}'); result.chmod(0o600)
        self.evidence = {'attempt_directory': str(self.attempt), 'result_sha256': hashlib.sha256(result.read_bytes()).hexdigest()}
        return self.prepared_value

    def start(self):
        p = self.prepared_value
        return admission.native_start(self.directory, 'native-fixture-owner', p['request']['id'],
            p['request_sha256'], self.review_sha, self.review, self.evidence)

    def proposal(self, reference):
        return admission.prepare(self.directory, 'native-fixture-owner', self.active['id'], 0,
            {'changes': [{'path': 'src/edit.txt', 'after_base64': base64.b64encode(b'authorized prospective bytes\n').decode()}]},
            task_start=reference)

    def rows(self):
        with runtime.connect(self.directory) as db:
            return admission.native_rows(db)

    def test_actual_start_and_scope_consume_exact_reference_without_model_launch(self):
        from scripts.masterpiece import graph_scopes as scopes
        self.prepared()
        reviewed = admission.native_consultation_request(self.directory, self.prepared_value['request']['id'],
            self.prepared_value['request_sha256'], self.review_sha, self.review)
        self.assertEqual(self.calls, [])
        self.assertFalse(reviewed['task_start_authority'])
        grant = self.start(); proposal = self.proposal(grant['reference'])
        original_path = scope_policy.engineering_path
        with patch.object(scope_policy, 'engineering_path', side_effect=lambda p: p == 'src/edit.txt' or original_path(p)):
            result = scopes.create(self.directory, 'native-fixture-owner', self.active['id'], 0,
                                   'scope-independent', proposal)
        self.assertEqual(result['request']['proposal']['task_start'], grant['reference'])
        self.assertFalse(grant['model_launched']); self.assertFalse(result['implementation_authority'])
        self.assertEqual((self.root / 'src/edit.txt').read_bytes(), b'base\n')

    def test_unconsulted_or_dropped_reference_refuses_before_scope_retention(self):
        from scripts.masterpiece import graph_scopes as scopes
        self.prepared()
        with self.assertRaisesRegex(graph.GraphError, 'native task-start|native development'):
            self.proposal(None)
        grant = self.start(); proposal = self.proposal(grant['reference']); proposal.pop('task_start')
        with patch.object(scope_policy, 'engineering_path', return_value=True):
            with self.assertRaisesRegex(graph.GraphError, 'native development'):
                scopes.create(self.directory, 'native-fixture-owner', self.active['id'], 0, 'scope-reviewer', proposal)
        with runtime.connect(self.directory) as db:
            self.assertEqual(scopes.rows(db), [])

    def test_review_identity_rejection_and_terminal_both_refusal_never_grant(self):
        self.prepared(); original = self.review.read_bytes()
        for field, value in [('decision', 'REJECT'), ('reviewer', 'native-fixture-owner'), ('subject_sha256', '0' * 64)]:
            response = json.loads(original); response[field] = value
            self.review.write_bytes(admission._native_canonical(response).encode())
            self.review_sha = hashlib.sha256(self.review.read_bytes()).hexdigest()
            with self.assertRaises(graph.GraphError): self.start()
            self.assertIsNone(self.rows()[0]['grant'])
        self.review.write_bytes(original); self.review_sha = hashlib.sha256(original).hexdigest()
        with patch.object(self.bridge, 'native_dual_replay', side_effect=graph.GraphError('genuine BOTH required')):
            with self.assertRaisesRegex(graph.GraphError, 'BOTH'): self.start()
        self.assertIsNone(self.rows()[0]['grant'])

    def test_source_owner_selection_and_runtime_drift_refuse_same_generation(self):
        self.prepared(); original = self.identity.read_bytes()
        self.identity.write_bytes(b'changed coordinator identity')
        with self.assertRaises(graph.GraphError): self.start()
        self.identity.write_bytes(original)
        self.selection['action'] = 'INSPECT_AND_REPAIR_CHECK'
        with self.assertRaises(graph.GraphError): self.start()
        self.selection['action'] = 'RESUME_HANDOFF'
        with self.assertRaisesRegex(graph.GraphError, 'owner'):
            admission.native_start(self.directory, 'foreign-writer', self.prepared_value['request']['id'],
                self.prepared_value['request_sha256'], self.review_sha, self.review, self.evidence)
        (self.root / 'src/keep.txt').write_bytes(b'changed source')
        with self.assertRaises(graph.GraphError): self.start()
        self.assertIsNone(self.rows()[0]['grant'])

    def test_terminal_source_race_rolls_back_grant(self):
        self.prepared()
        def drift(*args, **kwargs):
            value = self.dual(*args, **kwargs)
            (self.root / 'src/keep.txt').write_bytes(b'late source mutation')
            return value
        with patch.object(self.bridge, 'native_dual_replay', side_effect=drift):
            with self.assertRaises(graph.GraphError): self.start()
        self.assertIsNone(self.rows()[0]['grant'])

    def test_lost_ack_reuses_one_grant_and_never_calls_consult(self):
        self.prepared(); first = self.start(); rows = self.rows()
        self.assertEqual(self.start(), first)
        self.assertEqual(self.rows(), rows)
        self.assertGreaterEqual(len(self.calls), 2)  # Read-only status replay, never consultation.
        changed = copy.deepcopy(self.evidence); changed['result_sha256'] = 'f' * 64
        with self.assertRaisesRegex(graph.GraphError, 'immutable'):
            admission.native_start(self.directory, 'native-fixture-owner', self.prepared_value['request']['id'],
                self.prepared_value['request_sha256'], self.review_sha, self.review, changed)
        self.assertEqual(self.rows(), rows)

    def test_legacy_proposal_readable_but_cannot_be_fresh_admission(self):
        self.prepared(); proposal = self.proposal(self.start()['reference']); proposal.pop('task_start')
        self.assertIsNone(admission.proposal_task_start(self.directory, proposal, current=False))
        with self.assertRaises(graph.GraphError):
            admission.proposal_task_start(self.directory, proposal, current=True, fresh=True)

    def test_native_reference_cannot_authorize_another_task_or_reservation(self):
        self.prepared(); reference = self.start()['reference']; proposal = self.proposal(reference)
        for field, value in [('task', 'GRAPH-OTHER'), ('owner', 'foreign-owner'), ('source_binding', 'e' * 64)]:
            changed = copy.deepcopy(proposal); changed[field] = value
            with self.assertRaises(graph.GraphError): admission.proposal_task_start(self.directory, changed, current=False)
        with self.assertRaises(graph.GraphError):
            admission.native_replay(self.directory, reference, task=proposal['task'], owner=proposal['owner'],
                source=proposal['source_binding'], baseline=proposal['baseline'], reservation='different-reservation')

    def test_real_lease_protects_native_producer_without_read_side_effects(self):
        self.prepared()
        with runtime.lease(self.directory):
            with self.assertRaisesRegex(graph.GraphError, 'lease'): self.start()
        before = self.rows()
        status = admission.native_status(self.directory, self.prepared_value['request']['id'], self.prepared_value['request_sha256'])
        self.assertFalse(status['task_start_authority']); self.assertEqual(self.rows(), before)
        self.assertEqual(self.calls, [])

    def test_changed_retained_review_or_accounting_refuses_existing_grant(self):
        self.prepared(); reference = self.start()['reference']; proposal = self.proposal(reference)
        before = self.rows(); self.review.write_bytes(self.review.read_bytes() + b'\n')
        with self.assertRaises(graph.GraphError): admission.proposal_task_start(self.directory, proposal, current=False)
        self.assertEqual(self.rows(), before)

    def test_primary_guidance_requires_start_but_preserves_readiness_action(self):
        task = self.value['nodes'][0]
        guided = admission.native_guidance(self.directory, self.selection, task, graph.digest(self.value))
        self.assertEqual(guided['action'], 'RESUME_HANDOFF')
        self.assertEqual(guided['native_development']['action'], 'PREPARE_NATIVE_TASK_START')
        self.assertTrue(guided['native_development']['before_scoped_work'])
        self.prepared(); reference = self.start()['reference']
        guided = admission.native_guidance(self.directory, self.selection, task, graph.digest(self.value))
        self.assertEqual(guided['native_development']['reference'], reference)
        self.assertEqual(guided['native_development']['action'], 'REPLAY_NATIVE_TASK_START')
        self.assertFalse(guided['native_development']['task_start_authority'])
        self.assertEqual(admission.native_guidance(self.directory, {'action': 'RUN_JOINED_CHECK'}, task,
            graph.digest(self.value)), {'action': 'RUN_JOINED_CHECK'})

    def test_native_materializer_reference_must_name_the_actual_reserved_task(self):
        self.prepared(); reference = self.start()['reference']
        claim = {'id': '00000000-0000-4000-8000-000000000009', 'request_sha': '9' * 64,
            'request_value': {'selection': {'node': 'GRAPH-ADMISSION', 'source_binding': graph.digest(self.value)},
                'owner': 'native-fixture-owner', 'canonical_baseline': self.baseline}}
        capsule = self.workspace.propose(self.baseline, ['src/edit.txt'], {'src/edit.txt': b'candidate'})
        # A canonical native start is not authority for a different clone/lane.
        with self.assertRaisesRegex(graph.GraphError, 'different task/source/writer/workspace'):
            admission.materialization_task_start(self.directory, claim, capsule, reference)

    def no_consultation(self):
        """D5: no decision profile, Laya liveness or advice may be read."""
        from contextlib import ExitStack
        stack = ExitStack(); self.addCleanup(stack.close)
        for owner, name in ((admission, '_native_profile'), (self.bridge, '_transport_service_profile'),
                            (self.bridge, '_transport_service_status')):
            stack.enter_context(patch.object(owner, name, side_effect=AssertionError(name + ' must not run')))
        self.data['service'] = None
        return stack

    def retain_grant(self, grant):
        with runtime.lease(self.directory), runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            raw = admission._native_canonical(grant)
            db.execute('DELETE FROM graph_native_grants WHERE id=?', (self.prepared_value['request']['id'],))
            db.execute('INSERT INTO graph_native_grants VALUES (?,?,?)',
                       (self.prepared_value['request']['id'], raw, hashlib.sha256(raw.encode()).hexdigest()))

    def test_start_without_advice_grants_and_scope_admits_without_any_provider(self):
        from scripts.masterpiece import graph_scopes as scopes
        self.no_consultation(); prepared = self.prepared(); request = prepared['request']
        self.assertTrue(all(request[key] is None for key in admission.NATIVE_CONSULT_FIELDS))
        with self.assertRaisesRegex(graph.GraphError, 'planned no advisory consultation'):
            admission.native_consultation_request(self.directory, request['id'], prepared['request_sha256'],
                                                  self.review_sha, self.review)
        self.evidence = None; grant = self.start()
        retained = self.rows()[0]['grant']
        self.assertEqual(retained['kind'], admission.NATIVE_GRANT_V2)
        self.assertIsNone(retained['advice']); self.assertIs(retained['advice_authority'], False)
        self.assertFalse(grant['model_launched']); self.assertFalse(grant['implementation_authority'])
        proposal = self.proposal(grant['reference'])
        original_path = scope_policy.engineering_path
        with patch.object(scope_policy, 'engineering_path', side_effect=lambda p: p == 'src/edit.txt' or original_path(p)):
            result = scopes.create(self.directory, 'native-fixture-owner', self.active['id'], 0,
                                   'scope-independent', proposal)
        self.assertEqual(result['request']['proposal']['task_start'], grant['reference'])
        self.assertEqual(self.start(), grant)  # Lost acknowledgement reuses the one grant.
        self.assertEqual(admission.native_resume(self.directory, 'native-fixture-owner', request['id'],
                                                 prepared['request_sha256']), grant)
        self.assertEqual(self.calls, [])

    def test_supplied_advice_is_validated_and_refusal_never_grants(self):
        stack = self.no_consultation(); self.prepared()
        with self.assertRaisesRegex(graph.GraphError, 'planned no advisory consultation; start without advice'):
            self.start()  # native_start itself refuses advice for a request that planned none.
        with self.assertRaisesRegex(graph.GraphError, r'planned no advisory consultation$'):
            admission.native_dual_request(self.prepared_value['request'], self.review_sha)  # The envelope guard stands alone.
        stack.close(); self.data.update(service={'fixture': 'owned readiness'}, generation=2); self.prepared()
        p = self.prepared_value
        # The consultation plan is all-or-none (INV-VERIFY-052): each of its five fields, missing alone from a
        # planned request or present alone in a request that plans nothing, makes the plan partial.
        self.assertTrue(all(p['request'][key] is not None for key in admission.NATIVE_CONSULT_FIELDS))
        unplanned = {**p['request'], **dict.fromkeys(admission.NATIVE_CONSULT_FIELDS)}
        self.assertIs(admission._native_request_shape(unplanned), unplanned)  # Planning nothing is a whole plan.
        for key in admission.NATIVE_CONSULT_FIELDS:
            with self.subTest(missing=key), self.assertRaisesRegex(graph.GraphError, 'partial'):
                admission._native_request_shape({**p['request'], key: None})
            with self.subTest(only=key), self.assertRaisesRegex(graph.GraphError, 'partial'):
                admission._native_request_shape({**unplanned, key: p['request'][key]})
        for key in ('profiles_sha256', 'manifest_sha256'):  # A planned consultation pins both digests exactly.
            with self.subTest(key=key), self.assertRaisesRegex(graph.GraphError, 'exact SHA256'):
                admission._native_request_shape({**p['request'], key: 'not-a-sha256'})
        for evidence, message in (({**self.evidence, 'extra': True}, 'exact retained terminal evidence'),
                                  ({'attempt_directory': str(self.attempt)}, 'exact retained terminal evidence'),
                                  ({**self.evidence, 'result_sha256': 'not-a-sha256'}, 'exact SHA256')):
            with self.subTest(evidence=evidence), self.assertRaisesRegex(graph.GraphError, message):
                admission.native_start(self.directory, 'native-fixture-owner', p['request']['id'],
                                       p['request_sha256'], self.review_sha, self.review, evidence)
        for failure in ('tampered RESULT bytes', 'incomplete ready=false terminal', 'UNCERTAIN status'):
            with (self.subTest(failure=failure),
                  patch.object(self.bridge, 'native_dual_replay', side_effect=graph.GraphError(failure)),
                  self.assertRaisesRegex(graph.GraphError, failure)):
                self.start()
        self.assertTrue(all(row['grant'] is None for row in self.rows()))
        self.assertEqual(self.calls, [])

    def test_pause_advice_is_retained_and_never_withholds_start(self):
        self.prepared(); modes = []
        def pause(attempt, request, **pins):
            modes.append(pins.pop('advisory', False))
            self.dual(attempt, request, **pins)
            return {'synthetic_pause_advice': True}
        with patch.object(self.bridge, 'native_dual_replay', side_effect=pause):
            grant = self.start()
        self.assertEqual(modes, [True, True])  # Intake plus the retention fence only.
        retained = self.rows()[0]['grant']
        self.assertEqual(retained['kind'], admission.NATIVE_GRANT_V2)
        self.assertEqual({key: retained['advice'][key] for key in ('attempt_directory', 'result_sha256')}, self.evidence)
        self.assertEqual(retained['advice']['dual_request'],
                         admission.native_dual_request(self.prepared_value['request'], self.review_sha))
        self.assertIs(retained['advice_authority'], False)
        with patch.object(self.bridge, 'native_dual_replay', side_effect=AssertionError('advice is never replayed')):
            self.assertEqual(self.start(), grant)
            self.proposal(grant['reference'])

    def test_v2_grant_cannot_claim_advice_authority_or_change_shape(self):
        self.no_consultation(); self.prepared(); self.evidence = None; self.start()
        original = self.rows()[0]['grant']
        for change in ({'advice_authority': True}, {'advice': {'attempt_directory': str(self.attempt)}},
                       {'dual_request': None}, {'kind': 'NATIVE_TASK_START_GRANT_V3'}, {'model_launched': True}):
            self.retain_grant({**original, **change})
            with self.subTest(change=change), self.assertRaisesRegex(graph.GraphError, 'authority/provenance'):
                self.rows()
        self.retain_grant(original); self.assertEqual(self.rows()[0]['grant'], original)

    def historical_grant(self):
        """The grant shape retained under the retired mandatory consultation (after prepared())."""
        return {'kind': admission.NATIVE_GRANT_V1, 'request_sha256': self.prepared_value['request_sha256'],
            'review_path': str(self.review), 'review_sha256': self.review_sha,
            'review': json.loads(self.review.read_bytes()),
            'dual_request': admission.native_dual_request(self.prepared_value['request'], self.review_sha),
            **self.evidence, 'model_launched': False, 'implementation_authority': False,
            'completion_authority': False, 'exclusions': admission.NATIVE_EXCLUSIONS}

    def test_planned_consultation_start_never_waits_for_advice(self):
        # Owner D5: a request that PLANNED a consultation still starts, resumes and
        # admits scope without any advice (INV-VERIFY-052).
        from scripts.masterpiece import graph_scopes as scopes
        self.prepared(); p = self.prepared_value; request = p['request']
        self.assertTrue(all(request[key] is not None for key in admission.NATIVE_CONSULT_FIELDS))
        self.evidence = None; grant = self.start()
        retained = self.rows()[0]['grant']  # Reading it back re-validates the V2 shape for a planned request.
        self.assertEqual(retained['kind'], admission.NATIVE_GRANT_V2); self.assertIsNone(retained['advice'])
        self.assertEqual(self.start(), grant)  # Lost acknowledgement.
        self.assertEqual(admission.native_resume(self.directory, 'native-fixture-owner', request['id'],
                                                 p['request_sha256']), grant)
        proposal = self.proposal(grant['reference'])
        original_path = scope_policy.engineering_path
        with patch.object(scope_policy, 'engineering_path', side_effect=lambda path: path == 'src/edit.txt' or original_path(path)):
            result = scopes.create(self.directory, 'native-fixture-owner', self.active['id'], 0,
                                   'scope-independent', proposal)
        self.assertEqual(result['request']['proposal']['task_start'], grant['reference'])
        self.assertEqual(self.calls, [])  # No advice was supplied, so none was replayed.

    def test_advice_custody_ends_at_intake_and_resume_reuses_the_retained_advice(self):
        self.prepared(); p = self.prepared_value; grant = self.start()
        retained = self.rows()[0]['grant']
        self.assertIsNotNone(retained['advice'])
        (self.attempt / 'RESULT.json').unlink(); self.attempt.rmdir()  # The advice evidence is gone after intake.
        with patch.object(self.bridge, 'native_dual_replay', side_effect=AssertionError('advice is never replayed')):
            self.assertEqual(self.start(), grant)  # A lost acknowledgement needs neither the advice nor its tree.
            self.assertEqual(admission.native_resume(self.directory, 'native-fixture-owner', p['request']['id'],
                                                     p['request_sha256']), grant)
            self.assertEqual(admission.native_status(self.directory, p['request']['id'],
                                                     p['request_sha256'])['state'], 'RETAINED_NATIVE_TASK_START')
            self.proposal(grant['reference'])
        self.assertEqual(self.rows()[0]['grant'], retained)

    def disturbing_current(self, added):
        """_native_current that adds a file to the advice tree each time it runs."""
        original = admission._native_current
        def disturb(*args, **kwargs):
            added.append(self.attempt / ('EXTRA-%d.json' % len(added)))
            added[-1].write_bytes(b'{}')  # A file the evidence replay never reads.
            return original(*args, **kwargs)
        return patch.object(admission, '_native_current', side_effect=disturb)

    def test_advice_tree_is_held_in_custody_during_intake(self):
        from scripts.masterpiece import control_plane as canonical
        self.prepared(); added = []
        with self.disturbing_current(added), self.assertRaisesRegex(
                canonical.ContractError, r'native advice custody (root|tree) changed after admission'):
            self.start()
        self.assertGreaterEqual(len(added), 2)  # Before the custody opened and inside it.
        self.assertTrue(all(row['grant'] is None for row in self.rows()))

    def test_retired_attempt_tree_is_held_in_custody_on_lost_ack_replay(self):
        from scripts.masterpiece import control_plane as canonical
        self.prepared(); self.retain_grant(self.historical_grant()); added = []
        with self.disturbing_current(added), self.assertRaisesRegex(
                canonical.ContractError, r'native advice custody (root|tree) changed after admission'):
            self.start()
        self.assertGreaterEqual(len(added), 2)
        self.assertEqual(self.rows()[0]['grant'], self.historical_grant())

    def test_v2_advice_readback_is_bound_to_the_request_and_a_digest(self):
        self.prepared(); self.start(); original = self.rows()[0]['grant']
        for change, message in (({'dual_request': {'tampered': True}}, 'authority/provenance'),
                                ({'result_sha256': 'not-a-sha256'}, 'exact SHA256')):
            self.retain_grant({**original, 'advice': {**original['advice'], **change}})
            with self.subTest(change=sorted(change)), self.assertRaisesRegex(graph.GraphError, message):
                self.rows()
        self.retain_grant(original); self.assertEqual(self.rows()[0]['grant'], original)

    def test_retained_grants_are_re_bound_to_request_authority_and_digests_on_every_read(self):
        # The retired V1 and the V2 grants (with and without advice) share one closed read-back.
        self.prepared(); self.start(); advised = self.rows()[0]['grant']
        grants = {'V1': self.historical_grant(), 'V2 advised': advised, 'V2 unadvised': {**advised, 'advice': None}}
        common = (({'request_sha256': 'f' * 64}, 'authority/provenance'),
                  ({'exclusions': admission.NATIVE_EXCLUSIONS[:-1]}, 'authority/provenance'),
                  ({'completion_authority': True}, 'authority/provenance'),
                  ({'implementation_authority': True}, 'authority/provenance'),
                  ({'model_launched': True}, 'authority/provenance'),
                  ({'review_sha256': 'not-a-sha256'}, 'exact SHA256'))
        extra = {'V1': (({'dual_request': {'tampered': True}}, 'authority/provenance'),
                        ({'result_sha256': 'not-a-sha256'}, 'exact SHA256'))}
        for name, grant in grants.items():
            for change, message in common + extra.get(name, ()):
                self.retain_grant({**grant, **change})
                with self.subTest(grant=name, change=sorted(change)), self.assertRaisesRegex(graph.GraphError, message):
                    self.rows()
            self.retain_grant(grant); self.assertEqual(self.rows()[0]['grant'], grant)

    def test_replay_and_resume_refuse_a_request_that_was_never_started(self):
        self.prepared(); p = self.prepared_value
        with self.assertRaisesRegex(graph.GraphError, 'no independently reviewed start grant'):
            admission._native_replay(self.directory, self.rows()[0])
        with self.assertRaisesRegex(graph.GraphError, 'no retained native grant to resume'):
            admission.native_resume(self.directory, 'native-fixture-owner', p['request']['id'], p['request_sha256'])
        self.assertIsNone(self.rows()[0]['grant']); self.assertEqual(self.calls, [])

    def test_historical_replay_refuses_a_review_changed_during_the_replay(self):
        self.prepared(); p = self.prepared_value; self.retain_grant(self.historical_grant())
        status = lambda: admission.native_status(self.directory, p['request']['id'], p['request_sha256'])
        # The review is read again after the replay and must equal the one the replay started from.
        reads = []; real = admission._native_review_file
        def changed_after_replay(*args):
            reads.append(args); response = real(*args)
            return response if len(reads) == 1 else {**response, 'reasoning': 'Changed after the replay.'}
        with patch.object(admission, '_native_review_file', side_effect=changed_after_replay), self.assertRaisesRegex(
                graph.GraphError, 'native review changed during retained BOTH replay'):
            status()
        self.assertEqual((len(reads), len(self.calls)), (2, 1))  # The replay finished before the second read.
        # Changed bytes fail the pinned digest of that second read.
        def alter(attempt, dual_request, **pins):
            value = self.dual(attempt, dual_request, **pins)
            self.review.write_bytes(self.review.read_bytes() + b'\n')
            return value
        with patch.object(self.bridge, 'native_dual_replay', side_effect=alter), self.assertRaises(graph.GraphError):
            status()
        self.assertEqual(len(self.calls), 2)

    def test_planned_consultation_is_validated_at_preparation_and_a_failure_refuses_it(self):
        # Owner D5: a request may still PLAN a consultation. Its service profile and liveness are
        # checked at preparation (a request that plans none reads neither, see no_consultation).
        request = self.prepared()['request']
        self.bridge._transport_service_profile.assert_called_once_with(self.data['service'], self.profile)
        self.bridge._transport_service_status.assert_called_once_with(self.data['service'])
        self.assertEqual(request['decision_export']['cloudState'], {  # The exact metadata a reviewer is shown.
            'taskBinding': {'taskId': 'GRAPH-ADMISSION', 'sourceSha256': request['subject']['source_binding']},
            'writePathCount': 1, 'acceptanceCount': 1, 'sourceDirty': False, 'textOnlyCoverage': False,
            'taskClass': 'engineering', 'changeKind': 'other', 'languageFamilies': ['other'],
            'reviewedTaskSummary': self.data['summary'],
            'workerProfile': {'provider': 'anthropic', 'model': 'fixture-model', 'efforts': []}})
        self.assertEqual((request['decision_policy'], request['profiles_sha256']),
                         (self.profile['policy'], self.profile['binding']['profiles_sha256']))
        self.data['generation'] += 1  # A typed product declaration is exported as a product task.
        with patch.object(admission.product_tasks, 'is_development_task', return_value=True):
            product = self.prepared()['request']
        self.assertEqual(product['decision_export']['cloudState']['taskClass'], 'product')
        for name in ('_transport_service_profile', '_transport_service_status'):
            self.data['generation'] += 1
            with patch.object(self.bridge, name, side_effect=graph.GraphError(name + ' refused')), \
                    self.assertRaisesRegex(graph.GraphError, name + ' refused'):
                self.prepared()
        self.assertEqual(len(self.rows()), 2)  # Only the two validated preparations were retained.

    def test_advice_is_revalidated_at_the_retention_fence_and_a_change_refuses(self):
        self.prepared(); validated = []; real = admission._native_advice
        def changing(request, review_sha, evidence):
            value = real(request, review_sha, evidence); validated.append(value)
            return value if len(validated) == 1 else {**value, 'result_sha256': 'f' * 64}
        with patch.object(admission, '_native_advice', side_effect=changing), self.assertRaisesRegex(
                graph.GraphError, 'supplied native advice changed before start retention'):
            self.start()
        self.assertEqual(len(validated), 2)  # Once at intake and once at the retention fence.
        self.assertIsNone(self.rows()[0]['grant'])

    def test_historical_v1_grant_keeps_its_original_replay(self):
        self.prepared(); p = self.prepared_value; request = p['request']; modes = []
        # The grant kinds are persisted data-format identifiers (INV-VERIFY-052): a grant retained under the retired
        # mandatory consultation carries the V1 literal and every new grant the V2 literal, so both are pinned apart
        # from the constants that write them, and the historical grant is retained under its raw literal.
        self.assertEqual(admission.NATIVE_GRANT_V1, 'NATIVE_TASK_START_GRANT_V1')
        self.assertEqual(admission.NATIVE_GRANT_V2, 'NATIVE_TASK_START_GRANT_V2')
        grant = {**self.historical_grant(), 'kind': 'NATIVE_TASK_START_GRANT_V1'}
        self.retain_grant(grant); self.assertEqual(self.rows()[0]['grant'], grant)
        def historical(attempt, dual_request, **pins):
            modes.append(pins.get('advisory', False))
            return self.dual(attempt, dual_request, **pins)
        with patch.object(self.bridge, 'native_dual_replay', side_effect=historical):
            status = admission.native_status(self.directory, request['id'], p['request_sha256'])
            resumed = admission.native_resume(self.directory, 'native-fixture-owner', request['id'], p['request_sha256'])
        self.assertEqual(status['state'], 'RETAINED_NATIVE_TASK_START')
        self.assertEqual(resumed['reference'], status['reference'])
        self.assertTrue(modes); self.assertNotIn(True, modes)  # Historical replay is never advisory.
        self.assertEqual(self.rows()[0]['grant'], grant)
        with (patch.object(self.bridge, 'native_dual_replay', side_effect=graph.GraphError('historical BOTH replay refused')),
              self.assertRaisesRegex(graph.GraphError, 'historical BOTH')):
            admission.native_status(self.directory, request['id'], p['request_sha256'])

    def test_other_start_gates_still_refuse_without_advice(self):
        self.no_consultation(); self.prepared(); self.evidence = None
        with self.assertRaisesRegex(graph.GraphError, 'native task-start|native development'):
            self.proposal(None)
        original = self.review.read_bytes(); response = json.loads(original); response['decision'] = 'REJECT'
        self.review.write_bytes(admission._native_canonical(response).encode())
        self.review_sha = hashlib.sha256(self.review.read_bytes()).hexdigest()
        with self.assertRaises(graph.GraphError): self.start()
        self.review.write_bytes(original); self.review_sha = hashlib.sha256(original).hexdigest()
        with self.assertRaisesRegex(graph.GraphError, 'owner'):
            admission.native_start(self.directory, 'foreign-writer', self.prepared_value['request']['id'],
                                   self.prepared_value['request_sha256'], self.review_sha, self.review, None)
        with self.assertRaisesRegex(graph.GraphError, 'invalid logical handoff owner'):
            admission.native_start(self.directory, 'not a valid owner', self.prepared_value['request']['id'],
                                   self.prepared_value['request_sha256'], self.review_sha, self.review, None)
        with self.assertRaisesRegex(graph.GraphError, 'SHA256'):
            admission.native_start(self.directory, 'native-fixture-owner', self.prepared_value['request']['id'],
                                   self.prepared_value['request_sha256'], None, self.review, None)
        with runtime.lease(self.directory):
            with self.assertRaisesRegex(graph.GraphError, 'lease'): self.start()
        identity = self.identity.read_bytes(); self.identity.write_bytes(b'changed coordinator identity')
        with self.assertRaises(graph.GraphError): self.start()
        self.identity.write_bytes(identity)
        self.selection['action'] = 'INSPECT_AND_REPAIR_CHECK'
        with self.assertRaises(graph.GraphError): self.start()
        self.selection['action'] = 'RESUME_HANDOFF'
        (self.root / 'src/keep.txt').write_bytes(b'changed source')
        with self.assertRaises(graph.GraphError): self.start()
        self.assertIsNone(self.rows()[0]['grant']); self.assertEqual(self.calls, [])

    def reserved(self):
        """Actual reservation rows/capsule snapshots; scope-review fact synthetic."""
        import uuid
        from scripts.masterpiece import graph_reservations as reservations
        clone = tempfile.TemporaryDirectory(prefix='native-reserved-fixture-'); self.addCleanup(clone.cleanup)
        root = Path(clone.name).resolve()
        self.workspace.git(self.root, 'clone', '--no-hardlinks', '--local', str(self.root), str(root))
        baseline = self.workspace.snapshot(root)
        task = self.value['nodes'][0]['payload']; key = str(uuid.uuid4())
        selection = {'action': 'RESERVE_TASK', 'node': task['id'], 'workstream': 'graph',
            'graph_sha256': graph.digest(self.value), 'source_binding': graph.digest(self.value),
            'inputs': task, 'prerequisites': {name: '3' * 64 for name in task['requires']}, 'feature_reference': None,
            'integration_handoff': {k: self.active[k] for k in ('id', 'owner', 'seq', 'head_sha')},
            'implementation_authority': False, 'completion_authority': False}
        request = {'id': key, 'kind': 'ISOLATED_RESERVATION_V1', 'owner': 'native-fixture-owner',
            'reviewer': 'reservation-fixture-reviewer', 'selection': selection, 'canonical_baseline': self.baseline,
            'workspace_baseline': baseline, 'before_images': {'src/edit.txt': base64.b64encode(b'base\n').decode()},
            'write_paths': task['write_paths'], 'exclusions': reservations.EXCLUSIONS}
        sha = graph.digest(request)
        proof = self.private(key + '-review-process.json', b'{"synthetic_independent_scope_fact":true}')
        response = {'reservation_id': key, 'request_sha256': sha, 'reviewer': request['reviewer'], 'decision': 'ACCEPT',
            'criteria': [{'id': name, 'decision': 'SUPPORTED', 'reasoning': 'Synthetic reservation review fact.'}
                         for name in reservations.CRITERIA], 'findings': [], 'limitations': [],
            'review_process': {'path': str(proof), 'sha256': hashlib.sha256(proof.read_bytes()).hexdigest()},
            'exclusions': reservations.EXCLUSIONS}
        raw = reservations.canonical(response)
        with runtime.lease(self.directory), runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            for name, sql in reservations.TABLES.items(): db.execute(sql)
            db.execute('INSERT INTO graph_reservations VALUES (?,?,?,?)', (key, 'graph', reservations.canonical(request), sha))
            reservations.append(db, {'id': key, 'events': [], 'head_sha': sha}, 'CREATED', {
                'kind': 'RESERVATION_CREATED_V1', 'reservation_id': key, 'request_sha256': sha,
                'owner': request['owner'], 'workspace_sha256': graph.digest(baseline), 'worker_state': 'NOT_STARTED'})
            row = next(r for r in reservations.rows(db) if r['id'] == key)
            reservations.append(db, row, 'REVIEW', {'response': response, 'response_raw': raw,
                'response_sha256': hashlib.sha256(raw.encode()).hexdigest()})
        for context in (patch.object(reservations, 'process_proof', return_value=None),
                        patch.object(reservations, 'selected', return_value=selection)):
            context.start(); self.addCleanup(context.stop)
        self.data.update(generation=2, reservation={'id': key, 'request_sha256': sha})
        self.prepared(); reference = self.start()['reference']
        with runtime.connect(self.directory) as db:
            claim = next(r for r in reservations.rows(db) if r['id'] == key)
        capsule = self.workspace.propose(baseline, task['write_paths'], {'src/edit.txt': b'native reserved candidate\n'})
        return claim, capsule, reference

    def test_reservation_start_and_fresh_different_owner_integration_keep_distinct_authority(self):
        from scripts.masterpiece import graph_reservations as reservations
        from scripts.masterpiece import graph_execution as execution
        claim, capsule, reference = self.reserved()
        self.assertEqual(admission.materialization_task_start(self.directory, claim, capsule, reference), reference)
        plan = {'task_start': reference, 'capsule': capsule}
        captured = {**claim, 'candidate': {'capsule': capsule}}
        item = {'reservation': claim['id'], 'plan': plan, 'plan_sha': graph.digest(plan),
                'terminal': {'exit_code': 0, 'quiescent': True}, 'group': None,
                'claim': captured, 'result_sha': 'f' * 64, 'intent': None,
                'published': len(capsule['changes']), 'events': [], 'head': 'e' * 64}
        ref = {'kind': admission.NATIVE_RESERVATION_REF, 'reservation_id': claim['id'],
               'request_sha256': claim['request_sha'], 'plan_sha256': item['plan_sha']}
        handoffs.append(self.directory, self.active['id'], 'native-fixture-owner', 0, 'RELEASED',
                        {'reason': 'Fixture source author hands candidate to a distinct canonical integrator'})
        selected = {'action': 'REVIEW_OR_DECOMPOSE', 'node': 'GRAPH-ADMISSION',
                    'graph_sha256': graph.digest(self.value), 'source_binding': graph.digest(self.value)}
        with patch.object(controller, 'next_work', return_value=selected):
            integrating = handoffs.assign(self.directory, 'different-canonical-integrator',
                expected_graph=graph.digest(self.value))['active']
        self.selection = {'action': 'RESUME_HANDOFF', 'node': 'GRAPH-ADMISSION', 'handoff': integrating}
        change = {'changes': [{'path': 'src/edit.txt',
                              'after_base64': base64.b64encode(b'native reserved candidate\n').decode()}]}
        # Only completed fixed-worker/capture facts are doubled. Original native
        # start and the different current canonical handoff/admission are real.
        with patch.object(execution, '_reservation_workers', return_value=[item]), \
             patch.object(reservations, 'rows', return_value=[captured]):
            proposal = admission.prepare(self.directory, integrating['owner'], integrating['id'], 0,
                                         change, task_start=ref)
            self.assertEqual(proposal['owner'], 'different-canonical-integrator')
            self.assertEqual(admission.reserved_task_start(self.directory, ref, proposal), ref)
            with self.assertRaisesRegex(graph.GraphError, 'ownership'):
                admission.prepare(self.directory, 'native-fixture-owner', integrating['id'], 0, change, task_start=ref)
            foreign = {**proposal, 'task': 'GRAPH-OTHER'}
            with self.assertRaises(graph.GraphError): admission.reserved_task_start(self.directory, ref, foreign)
            proposal['capsule']['changes'][0]['after_base64'] = base64.b64encode(b'foreign bytes').decode()
            with self.assertRaisesRegex(graph.GraphError, 'bytes changed'):
                admission.reserved_task_start(self.directory, ref, proposal)

    def test_owned_generator_continuation_replays_grant_without_selecting_over_its_running_attempt(self):
        import uuid
        from scripts.masterpiece import graph_generated as generated
        self.prepared(); proposal = self.proposal(self.start()['reference'])
        context = {'proposal': proposal, 'authority': {'synthetic': 'already-tested current product authority'},
            'handoff_head': self.active['head_sha'], 'control': controller.control_snapshot(self.directory)}
        key = str(uuid.uuid4())
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?)',
                (key, generated.TASK, graph.digest(self.value), 'RUNNING', None, None, None, None))
        self.selection = {'action': 'WAIT_GENERATED_CAPTURE', 'attempt': key}
        with patch.object(admission, 'replay_product') as product_authority:
            generated.context_current(self.directory, context, key)
            self.assertTrue(product_authority.call_args.kwargs['current'])
            with runtime.connect(self.directory, writable=True) as db:
                db.execute('INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?)',
                    (str(uuid.uuid4()), 'GRAPH-RUNTIME', 'e' * 64, 'RUNNING', None, None, None, None))
            with self.assertRaisesRegex(graph.GraphError, 'control witnesses'):
                generated.context_current(self.directory, context, key)


_NATIVE_PUBLICATION_GUARD_CHILD = r"""import copy, json, os, runpy, sqlite3, sys, tempfile, uuid
from contextlib import closing, contextmanager
from pathlib import Path
import unittest
from unittest.mock import patch
source, evidence, key, dispatch, encoded_fds, scenario = sys.argv[1:]
sys.path.insert(0, source)
from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_execution as execution
from scripts.masterpiece import graph_scopes as scopes
from scripts.masterpiece import graph_handoffs as handoffs
directory = Path(evidence)
descriptors = tuple(int(value) for value in encoded_fds.split(','))
runtime.INHERITED_LEASES = descriptors
case = unittest.TestCase()
case.assertEqual(os.getpid(), os.getpgrp())
with runtime.connect(directory, writable=True) as db:
    execution.append(db, key, 'GROUP', {'dispatch': dispatch, 'group': os.getpid()})

def capture():
    with runtime.connect(directory) as db:
        record = execution.get(db, key)
        _, request = execution.scope_record(db, record['base'])
    return record, request

record, request = capture()

def selected(*, target=directory, retained=None, proposed=None, run=dispatch, fds=descriptors):
    return execution._native_publication_selection(target, record if retained is None else retained,
        request if proposed is None else proposed, run, fds)

@contextmanager
def changed_store():
    # Isolated disposable fixture only; real readers see each committed mutation.
    with closing(sqlite3.connect(':memory:')) as saved:
        with runtime.connect(directory) as db:
            db.backup(saved)
        try:
            yield
        finally:
            with runtime.connect(directory, writable=True) as db:
                saved.backup(db)

def enter_refuses(**kwargs):
    with case.assertRaises(graph.GraphError):
        with selected(**kwargs):
            case.fail('hostile publication identity entered its capability')
    case.assertIsNone(runtime._NATIVE_PUBLICATION_SELECTION.get())

def gate_graph():
    return {'schema_version': 1, 'execution': next(iter(graph.EXECUTION_MODES)),
        'nodes': [{'id': task, 'kind': 'gate', 'authority': 'engineering', 'priority': 1,
                   'gaps': [], 'payload': {'check': value['check']}}
                  for task, value in runtime.TASKS.items()],
        'edges': [{'from': task, 'to': prerequisite, 'type': 'requires'}
                  for task, value in runtime.TASKS.items() for prerequisite in value['requires']]}

if scenario == 'own_only':
    own = {'execution': key, 'group': os.getpid()}
    case.assertEqual(execution._selection_live_groups(directory), [own])
    with selected():
        case.assertEqual(execution._selection_live_groups(directory), [])
        case.assertEqual(execution.live_groups(directory), [own])
        with case.assertRaisesRegex(graph.GraphError, 'RUNNING'):
            with runtime.lease(directory, admit_work=False):
                case.fail('own observation capability granted another writer lease')
    case.assertIsNone(runtime._NATIVE_PUBLICATION_SELECTION.get())
    case.assertEqual(execution._selection_live_groups(directory), [own])

elif scenario == 'other_blockers':
    # A closed historical fixture scope can still retain escaped application
    # descendants. Keep real row/hash/independent-review/event validators.
    other_scope, other_key, other_dispatch = (str(uuid.uuid4()) for _ in range(3))
    with runtime.connect(directory, writable=True) as db:
        original, _ = execution.scope_record(db, record['base'])
        other_request = copy.deepcopy(request); other_request['id'] = other_scope
        raw_request = json.dumps(other_request, sort_keys=True, separators=(',', ':'))
        request_sha = graph.digest(other_request)
        review = graph.strict_json(original['response'])
        review.update(request_id=other_scope, request_sha256=request_sha)
        raw_review = json.dumps(review, sort_keys=True, separators=(',', ':'))
        closure = {'fixture': 'closed retained historical scope'}
        db.execute('INSERT INTO graph_scopes VALUES (?,?,?,?,?,?,?)',
            (other_scope, raw_request, request_sha, raw_review, graph.digest(review),
             json.dumps(closure, sort_keys=True, separators=(',', ':')), graph.digest(closure)))
        base = {**record['base'], 'id': other_key, 'scope': other_scope,
                'request_sha': request_sha, 'review_sha': graph.digest(review)}
        db.execute('INSERT INTO graph_executions VALUES (?,?,?,?)',
            (other_key, other_scope, json.dumps(base, sort_keys=True), graph.digest(base)))
        execution.append(db, other_key, 'DISPATCH', {'dispatch': other_dispatch})
        execution.append(db, other_key, 'GROUP', {'dispatch': other_dispatch, 'group': os.getpid()})
    other = {'execution': other_key, 'group': os.getpid()}
    with selected():
        case.assertEqual(execution._selection_live_groups(directory), [other])
        value = gate_graph()
        projected = runtime.project(directory, value, graph.digest(value), running=True)
        case.assertEqual(projected['live_process_attempts'], [other_key])
        # A narrow observation double supplies a registered check with a
        # colliding ID. The actual project/filter and real scope guard run.
        _, epoch, _ = runtime._projection_snapshot(directory)
        attempt = {'id': key, 'task': 'GRAPH-PROJECTION', 'binding': graph.digest(value),
                   'state': 'RUNNING', 'exit_code': None, 'report_sha': None,
                   'log_sha': None, 'process_group': os.getpid()}
        snapshot = ([attempt], epoch, {key: epoch})
        with patch.object(runtime, '_projection_snapshot', side_effect=lambda _: copy.deepcopy(snapshot)):
            projected = runtime.project(directory, value, graph.digest(value), running=True)
        case.assertEqual(projected['live_process_attempts'], [key, other_key])
        case.assertEqual(projected['checks'][0]['state'], 'RUNNING')
    # A real newly recorded check is also a prerequisite-witness change;
    # it must refuse before any own-worker exclusion can be used.
    with runtime.connect(directory, writable=True) as db:
        db.execute('INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?)',
            (str(uuid.uuid4()), 'GRAPH-PROJECTION', 'f' * 64, 'RUNNING', None, None, None, os.getpid()))
    enter_refuses()

elif scenario == 'authority':
    with tempfile.TemporaryDirectory(prefix='native-wrong-store-') as other:
        enter_refuses(target=Path(other).resolve())
    enter_refuses(run=str(uuid.uuid4()))
    changed = copy.deepcopy(record); changed['base']['owner'] = 'foreign-writer'
    enter_refuses(retained=changed)
    changed = copy.deepcopy(request); changed['proposal']['source_binding'] = '0' * 64
    enter_refuses(proposed=changed)
    with patch.object(execution.os, 'getpgrp', return_value=os.getpid() + 1):
        enter_refuses()
    with changed_store():
        with runtime.connect(directory, writable=True) as db:
            row = db.execute('SELECT * FROM graph_handoffs WHERE id=?', (record['base']['handoff'],)).fetchone()
            case.assertEqual(row['seq'], 0)
            base = graph.strict_json(row['base']); base['owner'] = 'foreign-writer'
            db.execute('UPDATE graph_handoffs SET base=?,base_sha=?,head_sha=? WHERE id=?',
                (json.dumps(base, sort_keys=True), graph.digest(base), graph.digest(base), row['id']))
        enter_refuses()
    with changed_store():
        with runtime.connect(directory, writable=True) as db:
            closure = {'fixture': 'closed before worker publication'}
            db.execute('UPDATE graph_scopes SET closure=?,closure_sha=? WHERE id=?',
                (json.dumps(closure, sort_keys=True, separators=(',', ':')), graph.digest(closure), request['id']))
        enter_refuses()
    for event, data in (
        ('STAGED', {'dispatch': dispatch, 'images': [{'index': index, 'identity': change['after']}
            for index, change in enumerate(request['proposal']['capsule']['changes'])]}),
        ('EXIT', {'dispatch': dispatch, 'exit_code': 1, 'log_sha': None, 'quiescent': True})):
        with changed_store():
            with runtime.connect(directory, writable=True) as db:
                execution.append(db, key, event, data)
            # Recapture the changed history to prove the exact dispatch-state
            # guard refuses, not just its captured-record hash comparison.
            latest, proposed = capture()
            enter_refuses(retained=latest, proposed=proposed)

elif scenario == 'descriptors':
    for invalid in ((), descriptors + (descriptors[-1],), (*descriptors[:-1], True)):
        with patch.object(runtime, 'INHERITED_LEASES', invalid):
            enter_refuses(fds=invalid)
    closed = os.dup(descriptors[-1]); os.close(closed)
    invalid = (*descriptors[:-1], closed)
    with patch.object(runtime, 'INHERITED_LEASES', invalid):
        enter_refuses(fds=invalid)
    separate = os.open(directory / 'execution.lock', os.O_RDWR | os.O_NOFOLLOW)
    try:
        invalid = (*descriptors[:-1], separate)
        with patch.object(runtime, 'INHERITED_LEASES', invalid):
            enter_refuses(fds=invalid)  # Real separate OFD conflicts with the parent's held lock.
    finally:
        os.close(separate)
    unrelated = os.open(directory / 'unrelated-lock', os.O_RDWR | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        invalid = (*descriptors[:-1], unrelated)
        with patch.object(runtime, 'INHERITED_LEASES', invalid):
            enter_refuses(fds=invalid)
        backup = os.dup(descriptors[-1])
        try:
            with case.assertRaises(graph.GraphError):
                with selected():
                    os.dup2(unrelated, descriptors[-1])
        finally:
            os.dup2(backup, descriptors[-1]); os.close(backup)
        case.assertIsNone(runtime._NATIVE_PUBLICATION_SELECTION.get())
    finally:
        os.close(unrelated)
    lock, moved = directory / 'execution.lock', directory / 'original-execution-lock'
    lock.rename(moved)
    replacement = os.open(lock, os.O_RDWR | os.O_CREAT | os.O_EXCL, 0o600); os.close(replacement)
    try:
        enter_refuses()
    finally:
        lock.unlink(); moved.rename(lock)
    with selected():
        case.assertEqual(execution._selection_live_groups(directory), [])

elif scenario == 'reset_and_terminal':
    with case.assertRaisesRegex(RuntimeError, 'owned fixture interruption'):
        with selected():
            raise RuntimeError('owned fixture interruption')
    case.assertIsNone(runtime._NATIVE_PUBLICATION_SELECTION.get())
    with selected():
        with case.assertRaisesRegex(graph.GraphError, 'cannot be nested'):
            with selected():
                case.fail('nested capability admitted')
        case.assertEqual(execution._selection_live_groups(directory), [])
    with changed_store():
        with case.assertRaises(graph.GraphError):
            with selected():
                case.assertEqual(execution._selection_live_groups(directory), [])
                with runtime.connect(directory, writable=True) as db:
                    execution.append(db, key, 'STAGED', {'dispatch': dispatch, 'images': [
                        {'index': index, 'identity': change['after']}
                        for index, change in enumerate(request['proposal']['capsule']['changes'])]})
        case.assertIsNone(runtime._NATIVE_PUBLICATION_SELECTION.get())
    with changed_store():
        with case.assertRaises(graph.GraphError):
            with selected():
                with runtime.connect(directory, writable=True) as db:
                    db.execute('INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?)',
                        (str(uuid.uuid4()), 'GRAPH-PROJECTION', 'd' * 64, 'FAILED', 1, None, None, None))
        case.assertIsNone(runtime._NATIVE_PUBLICATION_SELECTION.get())
    with changed_store():
        with case.assertRaises(graph.GraphError):
            with selected():
                with runtime.connect(directory, writable=True) as db:
                    row = db.execute('SELECT response FROM graph_scopes WHERE id=?', (request['id'],)).fetchone()
                    response = graph.strict_json(row['response'])
                    response['changes'][0]['reason'] = 'Different retained independent review'
                    db.execute('UPDATE graph_scopes SET response=?,response_sha=? WHERE id=?',
                        (json.dumps(response, sort_keys=True, separators=(',', ':')), graph.digest(response), request['id']))
        case.assertIsNone(runtime._NATIVE_PUBLICATION_SELECTION.get())
    case.assertEqual(execution._selection_live_groups(directory), [{'execution': key, 'group': os.getpid()}])

elif scenario == 'script_alias':
    # Load exact production source through the script loader under a second
    # namespace, without invoking its __main__ CLI. This exercises the actual
    # duplicate-module condition while preserving the real guard functions.
    alternate = runpy.run_path(str(Path(execution.__file__).resolve()), run_name='native_publication_script_fixture')
    case.assertIs(alternate['runtime'], runtime)
    case.assertIsNot(alternate['_native_publication_selection'], execution._native_publication_selection)
    with alternate['_native_publication_selection'](directory, record, request, dispatch, descriptors):
        case.assertEqual(execution._selection_live_groups(directory), [])
    with selected():
        case.assertEqual(alternate['_selection_live_groups'](directory), [])
    case.assertIsNone(runtime._NATIVE_PUBLICATION_SELECTION.get())
else:
    raise AssertionError('unknown fixed publication guard scenario')
print(json.dumps({'scenario': scenario, 'guard_assertions': 'passed'}, sort_keys=True))
"""


class NativePublicationSelectionTests(unittest.TestCase):
    """Real inherited lock/SQLite/guard; setup graph and provider facts synthetic.

    These cases qualify the own-dispatch guard, not complete native prerequisite
    selection. Joined IntegrationTests retain the unmocked current=True path.
    """
    private = NativeTaskStartTests.private
    dual = NativeTaskStartTests.dual
    prepared = NativeTaskStartTests.prepared
    start = NativeTaskStartTests.start
    proposal = NativeTaskStartTests.proposal

    def setUp(self):
        import uuid
        from scripts.masterpiece import graph_execution as execution
        from scripts.masterpiece import graph_scopes as scopes
        from scripts.masterpiece import graph_repairs as repairs
        NativeTaskStartTests.setUp(self)
        execution.initialize(self.directory)
        self.prepared()
        proposal = self.proposal(self.start()['reference'])
        engineering_path = scope_policy.engineering_path
        with patch.object(scope_policy, 'engineering_path',
                          side_effect=lambda path: path == 'src/edit.txt' or engineering_path(path)):
            prepared = scopes.create(self.directory, 'native-fixture-owner', self.active['id'], 0,
                                     'publication-scope-reviewer', proposal)
        request, sha = prepared['request'], prepared['request_sha256']
        review = {'request_id': request['id'], 'request_sha256': sha, 'reviewer': request['reviewer'],
            'decision': 'ACCEPT', 'findings': [], 'limitations': [], 'exclusions': request['exclusions'],
            'changes': [{'path': change['path'],
                'before': graph.digest(change['before']) if change['before'] else None,
                'after': graph.digest(change['after']) if change['after'] else None,
                'preservation': 'PRESERVED' if change['dirty_preservation_review_required'] else 'NOT_APPLICABLE',
                'reason': 'Synthetic exact native guard fixture scope, independently labeled.'}
                for change in proposal['capsule']['changes']]}
        path = self.private('publication-scope-review.json', admission._native_canonical(review).encode())
        review_sha = hashlib.sha256(path.read_bytes()).hexdigest()
        self.assertEqual(scopes.record_review(self.directory, request['id'], sha, review_sha, path)['state'],
                         'IMPLEMENT_EXACT_SCOPE')
        self.key, self.dispatch = str(uuid.uuid4()), str(uuid.uuid4())
        with runtime.connect(self.directory, writable=True) as db:
            base = {'id': self.key, 'scope': request['id'], 'request_sha': sha, 'review_sha': review_sha,
                'handoff': self.active['id'], 'head': self.active['head_sha'], 'owner': self.active['owner'],
                'seq': 0, 'task': proposal['task'], 'source': proposal['source_binding'],
                'epoch': repairs.recovery_epoch(db), 'purpose': 'IMPLEMENTATION',
                'checks': execution.check_plan(request)}
            db.execute('INSERT INTO graph_executions VALUES (?,?,?,?)',
                       (self.key, request['id'], json.dumps(base, sort_keys=True), graph.digest(base)))
            execution.append(db, self.key, 'DISPATCH', {'dispatch': self.dispatch})
        lease = runtime.lease(self.directory)
        descriptor = lease.__enter__()
        self.addCleanup(lease.__exit__, None, None, None)
        self.descriptors = (*runtime.INHERITED_LEASES, descriptor)

    def run_guard(self, scenario):
        before = self.workspace.snapshot(self.root)
        result = subprocess.run([sys.executable, '-I', '-B', '-c', _NATIVE_PUBLICATION_GUARD_CHILD,
            str(runtime.ROOT), str(self.directory), self.key, self.dispatch,
            ','.join(map(str, self.descriptors)), scenario],
            env={'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1'},
            capture_output=True, start_new_session=True, pass_fds=self.descriptors)
        self.assertEqual(result.returncode, 0, result.stdout.decode(errors='replace') + result.stderr.decode(errors='replace'))
        self.assertEqual(json.loads(result.stdout), {'scenario': scenario, 'guard_assertions': 'passed'})
        self.assertEqual(self.workspace.snapshot(self.root), before, 'guard fixture published source bytes')
        self.assertIsNone(runtime._NATIVE_PUBLICATION_SELECTION.get())

    def test_exact_owned_group_is_omitted_only_for_selection_and_never_writer_leases(self):
        self.run_guard('own_only')

    def test_other_application_and_registered_check_id_collision_remain_visible(self):
        self.run_guard('other_blockers')

    def test_wrong_store_group_owner_reviewed_scope_and_changed_dispatch_refuse(self):
        self.run_guard('authority')

    def test_inherited_lock_descriptors_reject_substitution_reopen_and_path_replacement(self):
        self.run_guard('descriptors')

    def test_body_failure_and_terminal_authority_movement_reset_the_capability(self):
        self.run_guard('reset_and_terminal')

    def test_script_loaded_and_imported_execution_share_only_the_runtime_context(self):
        self.run_guard('script_alias')
