"""Adapter contract tests; mocked authority successes are not real approvals."""
import copy
import json
from contextlib import contextmanager, nullcontext
import sqlite3
import tempfile
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_authorities as authorities
from scripts.masterpiece import graph_dashboard as dashboard
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_scopes as scopes
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_review_reference as references


class BlueprintAdapterTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='brightpath-synthetic-review-adapter-')
        self.addCleanup(temporary.cleanup)
        self.round = Path(temporary.name).resolve()

    def test_replayed_digest_is_the_only_anchor_review_admission(self):
        replay = {"receipt_sha256": "a" * 64, "authorized_review_evidence_sha256": "b" * 64,
                  "review_id": "synthetic-review", "source": {"head": "current"}}
        with patch.object(authorities.canonical, "validate_blueprint_review_readiness"), \
             patch.object(authorities.canonical, "validate_blueprint_review_receipt", return_value=replay) as validate, \
             patch.object(authorities.canonical, "validate_blueprint_reconciliation", return_value={"manifest_id": "manifest"}) as reconcile:
            result = authorities.blueprint_review(graph.ROOT, self.round)
        validate.assert_called_once_with(graph.ROOT, self.round, require_current_source=True)
        reconcile.assert_called_once_with(graph.ROOT, mode="anchor", verified_review_execution_receipts=("b" * 64,))
        self.assertEqual(result['BLUEPRINT-SEMANTICS']['authorized_review_evidence_sha256'], 'b' * 64)
        self.assertEqual(set(result), {"BLUEPRINT-SEMANTICS"})
        self.assertNotIn("D1", result)
        self.assertEqual(result['BLUEPRINT-SEMANTICS'][references.KEY],
                         {'round_dir': str(self.round), 'receipt_sha256': 'a' * 64})

    def test_missing_review_directory_never_admits_approval(self):
        with patch.object(authorities.canonical, "validate_blueprint_review_readiness"), \
             patch.object(authorities.canonical, "validate_blueprint_review_receipt") as replay:
            with self.assertRaises(graph.GraphError):
                authorities.blueprint_review(graph.ROOT, None)
            replay.assert_not_called()

    def test_replay_failure_cannot_fall_back_to_a_manifest_approval(self):
        with patch.object(authorities.canonical, "validate_blueprint_review_readiness"), \
             patch.object(authorities.canonical, "validate_blueprint_review_receipt", side_effect=authorities.canonical.ContractError("bad process evidence")), \
             patch.object(authorities.canonical, "validate_blueprint_reconciliation") as reconcile:
            with self.assertRaises(authorities.canonical.ContractError):
                authorities.blueprint_review(graph.ROOT, self.round)
            reconcile.assert_not_called()


class BlueprintEvidenceDigestTests(unittest.TestCase):
    """Real matrix/anchor algorithms with synthetic captured-process inputs."""
    def proof(self):
        from scripts.masterpiece import blueprint_reconciliation as bp
        from scripts.masterpiece import blueprint_review as br
        from scripts.masterpiece.test_blueprint_review import BlueprintReviewMatrixTests
        case = next(item for item in br.calibration_case_inputs() if item['expected_approved'])
        helper = BlueprintReviewMatrixTests()  # Pure helpers only, no fixture setup.
        helper.manifest_payload = case['manifest_payload']
        helper.blueprint_payload = case['blueprint_payload']
        helper.bound = case['bound_file_payloads']
        helper.subject = br.derive_subject(helper.manifest_payload, helper.blueprint_payload,
                                           bound_file_payloads=helper.bound)
        helper.matrix = br.plan_review_matrix(helper.subject)
        helper.contract, helper.run_nonce = 'd' * 64, 'e' * 32
        helper.source_head, helper.source_fingerprint = 'a' * 40, 'b' * 64
        receipt, bundles, synthesis, calibrations = helper.build_receipt()
        raw = br.canonical_bytes(receipt) + b'\n'
        replay = br.validate_execution_receipt(raw, manifest_payload=helper.manifest_payload,
            blueprint_payload=helper.blueprint_payload, bound_file_payloads=helper.bound,
            shard_executions=bundles, synthesis_execution=synthesis,
            calibration_executions=calibrations)
        replay.update(receipt_sha256=br.sha256_bytes(raw), source=receipt['source'])
        self.assertNotEqual(replay['receipt_sha256'], replay['authorized_review_evidence_sha256'])
        def repository(root, *, mode, verified_review_execution_receipts=()):
            return bp.validate_manifest_data(json.loads(helper.manifest_payload), helper.blueprint_payload,
                root=None, mode=mode, bound_file_payloads=helper.bound,
                verified_review_execution_receipts=verified_review_execution_receipts)
        return bp, replay, repository

    def test_real_matrix_authorizes_evidence_not_receipt_envelope(self):
        bp, replay, repository = self.proof()
        with tempfile.TemporaryDirectory(prefix='brightpath-synthetic-matrix-adapter-') as directory, \
             patch.object(bp, 'validate_repository', side_effect=repository), \
             patch.object(authorities.canonical, 'validate_blueprint_review_receipt', return_value=replay) as captured:
            result = authorities.blueprint_review(graph.ROOT, Path(directory).resolve())['BLUEPRINT-SEMANTICS']
        self.assertEqual(result['authorized_review_evidence_sha256'], replay['authorized_review_evidence_sha256'])
        self.assertEqual(result['receipt_sha256'], replay['receipt_sha256'])
        self.assertEqual(result[references.KEY]['receipt_sha256'], replay['receipt_sha256'])
        self.assertTrue(captured.call_args.kwargs['require_current_source'])

    def test_missing_or_substituted_authorized_evidence_cannot_use_envelope(self):
        bp, replay, repository = self.proof()
        variants = [{key: value for key, value in replay.items() if key != 'authorized_review_evidence_sha256'}]
        variants.extend({**replay, 'authorized_review_evidence_sha256': value}
                        for value in (replay['receipt_sha256'], '0' * 64, None))
        with tempfile.TemporaryDirectory(prefix='brightpath-synthetic-matrix-refusal-') as directory, \
             patch.object(bp, 'validate_repository', side_effect=repository):
            for value in variants:
                with self.subTest(authorized=value.get('authorized_review_evidence_sha256')), \
                     patch.object(authorities.canonical, 'validate_blueprint_review_receipt', return_value=value):
                    with self.assertRaises((KeyError, authorities.canonical.ContractError)):
                        authorities.blueprint_review(graph.ROOT, Path(directory).resolve())


class ConvergenceAdapterTests(unittest.TestCase):
    def setUp(self):
        self.state = {"masterpiece_control": {"active_anchor": {"path": "/fixture/anchor"},
                       "r122_reconciliation": {"path": "/fixture/reconciliation"}, "qualified_repeats": []}}
        self.snapshot = {"manifest": [{"path": "input", "sha256": "digest"}], "fingerprint": "current"}
        self.anchor = {"anchor_id": "anchor", "origin": {"audit_input_fingerprint": "current-inputs"}}
        self.patches = [
            patch.object(authorities.canonical, "validate_masterpiece_state", return_value=self.state),
            patch.object(authorities.canonical, "validate_anchor", return_value=self.anchor),
            patch.object(authorities.canonical, "anchor_source_paths", return_value=["input"]),
            patch.object(authorities.canonical, "require_clean_snapshot", return_value=self.snapshot),
            patch.object(authorities.canonical, "audit_input_fingerprint", return_value="current-inputs"),
            patch.object(authorities.canonical, "validate_qualification_receipt"),
        ]
        self.mocks = [item.start() for item in self.patches]
        for item in self.patches:
            self.addCleanup(item.stop)

    def test_zero_is_not_a_repeat_and_requires_current_clean_inputs(self):
        self.assertEqual(set(authorities.convergence(graph.ROOT)), {"ZERO"})
        self.mocks[0].assert_called_once_with(graph.ROOT / "scripts/masterpiece/state.json", graph.ROOT, require_complete=False)
        self.mocks[3].assert_called_once_with(graph.ROOT, explicit_paths=["input"])
        self.mocks[5].assert_not_called()

    def test_historical_zero_is_refused_on_changed_inputs(self):
        self.mocks[4].return_value = "different-inputs"
        with self.assertRaisesRegex(graph.GraphError, "historical"):
            authorities.convergence(graph.ROOT)

    def test_dirty_current_tree_is_refused(self):
        self.mocks[3].side_effect = authorities.canonical.ContractError("not clean")
        with self.assertRaisesRegex(authorities.canonical.ContractError, "not clean"):
            authorities.convergence(graph.ROOT)

    def test_two_repeats_require_current_qualification_after_full_history_replay(self):
        self.state["masterpiece_control"]["qualified_repeats"] = [
            {"round": 125, "round_dir": "/fixture/125", "qualification_sha256": "one"},
            {"round": 126, "round_dir": "/fixture/126", "qualification_sha256": "two"}]
        complete = {"decision": "COMPLETE", "head": "h", "reasons": []}
        with patch.object(authorities.convergence_decision, "module_convergence", return_value=complete):
            result = authorities.convergence(graph.ROOT)
        self.assertEqual(set(result), {"ZERO", "REPEAT-1", "REPEAT-2"})
        self.mocks[5].assert_called_once_with(graph.ROOT, "/fixture/126", "/fixture/anchor", "/fixture/reconciliation", graph.ROOT / "scripts/masterpiece/state.json")
        self.mocks[5].side_effect = authorities.canonical.ContractError("stale qualification")
        with self.assertRaisesRegex(authorities.canonical.ContractError, "stale qualification"):
            authorities.convergence(graph.ROOT)

    def test_repeat_two_is_gated_by_convergence_decision_not_repeat_count(self):  # INV-VERIFY-053
        self.state["masterpiece_control"]["qualified_repeats"] = [
            {"round": 125, "round_dir": "/fixture/125", "qualification_sha256": "one"},
            {"round": 126, "round_dir": "/fixture/126", "qualification_sha256": "two"}]
        for decision in ("PENDING-GATE", "NOT_COMPLETE"):
            verdict = {"decision": decision, "head": "h", "reasons": [decision]}
            with self.subTest(decision=decision), \
                 patch.object(authorities.convergence_decision, "module_convergence", return_value=verdict) as decide:
                result = authorities.convergence(graph.ROOT)
            self.assertEqual(set(result), {"ZERO", "REPEAT-1"})
            decide.assert_called_once_with(self.state, graph.ROOT)

    def test_repeat_count_alone_never_mints_repeat_two_or_a_third_repeat(self):
        self.state["masterpiece_control"]["qualified_repeats"] = [
            {"round": n, "round_dir": f"/fixture/{n}", "qualification_sha256": str(n)} for n in (1, 2, 3)]
        verdict = {"decision": "NOT_COMPLETE", "head": "h", "reasons": ["open"]}
        with patch.object(authorities.convergence_decision, "module_convergence", return_value=verdict):
            result = authorities.convergence(graph.ROOT)
        self.assertEqual(set(result), {"ZERO", "REPEAT-1"})


class AuthorityProjectionTests(unittest.TestCase):
    def test_bound_non_graph_source_change_invalidates_an_earlier_authority_result(self):
        evidence = {"ZERO": {"_source_paths": ["an-adr.md"], "source_fingerprint": "before"}}
        with patch.object(authorities.canonical, "require_clean_snapshot", return_value={"fingerprint": "after"}):
            with self.assertRaisesRegex(graph.GraphError, "inputs changed"):
                authorities.assert_current(graph.ROOT, evidence)
        _prove_ledger_generation_recovery(self)

    def test_repeated_authority_scopes_reuse_one_final_snapshot_not_prior_evidence(self):
        evidence = {"ZERO": {"_source_paths": ["input"], "source_fingerprint": "current"},
                    "REPEAT-1": {"_source_paths": ["input"], "source_fingerprint": "current"}}
        with patch.object(authorities.canonical, "require_clean_snapshot", return_value={"fingerprint": "current"}) as snapshot:
            authorities.assert_current(graph.ROOT, evidence)
            snapshot.assert_called_once_with(graph.ROOT, explicit_paths=("input",))

    def test_evidence_cannot_silently_satisfy_missing_graph_predecessors(self):
        result = authorities.project(graph.build(), {"ZERO": {"authority": "fixture only"}}, [])
        self.assertEqual(result["authority_evidence"][0]["state"], "EVIDENCED_WITH_GRAPH_GAPS")
        self.assertIn("CENTRAL", result["authority_evidence"][0]["waiting_on"])
        self.assertFalse(result["dispatch_authority"])
        self.assertFalse(result["product_complete"])

    def test_owner_gate_does_not_gain_authority_from_evidence(self):
        value = graph.build()
        next(node for node in value["nodes"] if node["id"] == "BLUEPRINT-SEMANTICS")["authority"] = "owner"
        result = authorities.project(value, {"BLUEPRINT-SEMANTICS": {"authority": "fixture only"}}, [])
        self.assertTrue(result["authority_evidence"][0]["owner_gated"])
        self.assertEqual(result["authority_evidence"][0]["state"], "EVIDENCED_WITH_GRAPH_GAPS")

    def test_unknown_or_product_completion_authority_is_rejected(self):
        with self.assertRaises(graph.GraphError):
            authorities.project(graph.build(), {"D1": {"status": "PASS"}}, [])

    def test_real_repository_without_review_input_cannot_admit_semantics_and_state_is_unchanged(self):
        state = graph.ROOT / "scripts/masterpiece/state.json"
        before = state.read_bytes()
        result = authorities.status()
        self.assertNotIn("BLUEPRINT-SEMANTICS", {item["id"] for item in result["authority_evidence"]})
        self.assertIn("BLUEPRINT-SEMANTICS", {item["authority"] for item in result["blockers"]})
        self.assertEqual(state.read_bytes(), before)

    def test_cli_returns_nonzero_for_current_unadmitted_authority(self):
        result = subprocess.run([sys.executable, "-B", str(graph.ROOT / "scripts/masterpiece/engineering_graph.py"), "authority-status"],
                                capture_output=True, text=True, timeout=None)
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertIn('"NOT_ADMITTED"', result.stdout)

    def test_source_drift_during_observation_refuses_entire_projection(self):
        value = graph.build()
        changed = copy.deepcopy(value)
        changed["nodes"][0]["payload"]["revision"] = 1
        with patch.object(authorities.graph, "build", side_effect=[value, changed]), \
             patch.object(authorities, "blueprint_review", return_value={}), \
             patch.object(authorities, "convergence", return_value={}):
            with self.assertRaisesRegex(graph.GraphError, "changed during"):
                authorities.status()


class AuthorityCompositionTests(unittest.TestCase):
    """Synthetic canonical proof isolates graph composition, never approval."""
    def setUp(self):
        self.value = graph.build()
        nodes = graph.validate(self.value)[0]
        self.available = {key for key, node in nodes.items() if node['kind'] == 'artifact'}
        self.available.update({'GRAPH-PROJECTION', 'GRAPH-RUNTIME'})
        self.available.update(key for key, node in nodes.items()
                              if node.get('payload', {}).get('package') in
                              {'GRAPH-SETUP', 'BLUEPRINT-RECONCILIATION'})
        self.projection = authorities.project(self.value, {'BLUEPRINT-SEMANTICS': {'authority': 'synthetic canonical proof'}}, [])

    def test_semantic_gate_requires_both_canonical_proof_and_completed_blueprint_package(self):
        self.assertEqual(self.projection['authority_evidence'][0]['state'], 'EVIDENCED_WITH_GRAPH_GAPS')
        self.assertNotIn('BLUEPRINT-SEMANTICS', graph.completed_packages(self.value, self.available))
        result = authorities.compose_available(self.value, self.available, self.projection)
        self.assertIn('BLUEPRINT-RECONCILIATION', result)
        self.assertIn('BLUEPRINT-SEMANTICS', result)
        self.assertNotIn('D1', result)  # An empty product package is not complete.
        self.assertNotIn('ZERO', result)

    def test_missing_task_or_canonical_proof_cannot_be_filled_by_graph_flags(self):
        incomplete = self.available - {'BP-RECON-001'}
        self.assertNotIn('BLUEPRINT-SEMANTICS', authorities.compose_available(self.value, incomplete, self.projection))
        absent = authorities.project(self.value, {}, [])
        self.assertNotIn('BLUEPRINT-SEMANTICS', authorities.compose_available(
            self.value, self.available | {'BLUEPRINT-SEMANTICS'}, absent))
        pending = copy.deepcopy(self.projection)
        pending['authority_evidence'][0]['state'] = 'REVIEW_PENDING'
        self.assertNotIn('BLUEPRINT-SEMANTICS', authorities.compose_available(self.value, self.available, pending))

    def test_owner_gate_and_changed_graph_remain_unavailable(self):
        value = copy.deepcopy(self.value)
        next(node for node in value['nodes'] if node['id'] == 'BLUEPRINT-SEMANTICS')['authority'] = 'owner'
        projection = authorities.project(value, {'BLUEPRINT-SEMANTICS': {'authority': 'fixture only'}}, [])
        self.assertNotIn('BLUEPRINT-SEMANTICS', authorities.compose_available(value, self.available, projection))
        with self.assertRaisesRegex(graph.GraphError, 'different graph'):
            authorities.compose_available(value, self.available, self.projection)

    def test_duplicates_and_unregistered_gate_projections_are_refused(self):
        for identifier in ('BLUEPRINT-SEMANTICS', 'D1'):
            projection = copy.deepcopy(self.projection)
            extra = copy.deepcopy(projection['authority_evidence'][0])
            extra['id'] = identifier
            projection['authority_evidence'].append(extra)
            with self.subTest(identifier=identifier), self.assertRaises(graph.GraphError):
                authorities.compose_available(self.value, self.available, projection)

    def test_review_reference_source_is_bound_into_graph_impact(self):
        identifier = 'source:review_reference'
        nodes = graph.validate(self.value)[0]
        source = nodes[identifier]
        self.assertEqual(source['payload']['path'], 'scripts/masterpiece/graph_review_reference.py')
        self.assertEqual(source['payload']['sha256'], graph.read_source(graph.ROOT, source['payload']['path'])[1])
        changed = copy.deepcopy(self.value)
        next(node for node in changed['nodes'] if node['id'] == identifier)['payload']['sha256'] = '0' * 64
        invalidated = set(graph.impact(self.value, changed)['invalidated'])
        self.assertTrue({'BLUEPRINT-SEMANTICS', 'ZERO', 'REPEAT-1', 'REPEAT-2',
                         'GRAPH-COMPLETION'} <= invalidated)


ROOT = graph.ROOT
HERE = Path(__file__).resolve().parent
SYNTHETIC_PATH = '/private/synthetic-blueprint-review-not-real'
SYNTHETIC_SHA = 'a' * 64
SYNTHETIC_REFERENCE = {'round_dir': SYNTHETIC_PATH, 'receipt_sha256': SYNTHETIC_SHA}


class PathBoundaryTests(unittest.TestCase):
    def test_explicit_input_is_normalized_before_private_directory_validation(self):
        with patch.object(Path, 'resolve', autospec=True, return_value=Path(SYNTHETIC_PATH)), \
             patch.object(runtime, 'safe_directory', return_value=Path(SYNTHETIC_PATH)) as private:
            self.assertEqual(references.normalize('synthetic/relative/input'), SYNTHETIC_PATH)
        private.assert_called_once_with(Path(SYNTHETIC_PATH))

    def test_repository_root_filesystem_root_and_missing_paths_are_refused(self):
        for path in (graph.ROOT, Path('/'), HERE / 'synthetic-missing-round-never-created'):
            with self.subTest(path=str(path)), self.assertRaises((graph.GraphError, OSError)):
                references.normalize(path)

    def test_retained_path_cannot_silently_renormalize_after_substitution(self):
        with patch.object(runtime, 'safe_directory', return_value=Path(SYNTHETIC_PATH)), \
             patch.object(Path, 'resolve', autospec=True, return_value=Path('/private/synthetic-substitution')):
            with self.assertRaisesRegex(graph.GraphError, 'not normalized'):
                references.validate(SYNTHETIC_REFERENCE)

    def test_missing_or_unsafe_retained_private_directory_refuses(self):
        for error in (FileNotFoundError('synthetic missing directory'), graph.GraphError('synthetic unsafe symlink or permissions')):
            with patch.object(runtime, 'safe_directory', side_effect=error):
                with self.assertRaises(type(error)):
                    references.validate(SYNTHETIC_REFERENCE)


class ReferenceConnectionTests(unittest.TestCase):
    """Actual SQLite ownership, not synthetic canonical approval."""
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='brightpath-reference-connections-')
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name).resolve()
        runtime.initialize(self.directory)

    def test_existing_read_snapshot_is_reused_without_nested_begin(self):
        with runtime.connect(self.directory) as db:
            self.assertTrue(db.in_transaction)
            before = list(db.execute('SELECT name,sql FROM sqlite_master ORDER BY name'))
            with patch.object(runtime, 'connect', return_value=nullcontext(db)):
                self.assertIsNone(references.retained(self.directory))
            self.assertTrue(db.in_transaction)
            self.assertEqual(list(db.execute('SELECT name,sql FROM sqlite_master ORDER BY name')), before)

    def test_caller_write_transaction_is_neither_committed_nor_rolled_back(self):
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('CREATE TABLE caller_uncommitted(id INTEGER)')
            db.execute('INSERT INTO caller_uncommitted VALUES (7)')
            with patch.object(runtime, 'connect', return_value=nullcontext(db)):
                self.assertIsNone(references.retained(self.directory))
            self.assertTrue(db.in_transaction)
            self.assertEqual(db.execute('SELECT id FROM caller_uncommitted').fetchone()[0], 7)
            db.rollback()
        with runtime.connect(self.directory) as db:
            self.assertIsNone(db.execute("SELECT name FROM sqlite_master WHERE name='caller_uncommitted'").fetchone())

    def test_owned_snapshot_is_closed_after_absence_and_partial_schema_failure(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.row_factory = sqlite3.Row
        with patch.object(runtime, 'connect', return_value=nullcontext(db)):
            self.assertIsNone(references.retained(self.directory))
            self.assertFalse(db.in_transaction)
            db.execute('CREATE TABLE graph_handoffs(id TEXT)')
            with self.assertRaises(graph.GraphError):
                references.retained(self.directory)
            self.assertFalse(db.in_transaction)


class ReferenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.value = graph.build()

    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.db.row_factory = sqlite3.Row
        self.addCleanup(self.db.close)
        handoffs.create_tables(self.db)
        self.db.commit()
        self.local = {'binding': 'synthetic-source', 'live_process_attempts': [], 'checks': [
            {'id': key, 'state': 'VERIFIED_LOCAL_CHECK'} for key in ('GRAPH-PROJECTION', 'GRAPH-RUNTIME')]}
        self.replay = {'receipt_sha256': SYNTHETIC_SHA, 'authorized_review_evidence_sha256': 'c' * 64,
                       'review_id': 'synthetic-not-real-review',
                       'source': {'fingerprint': 'synthetic-source'}}
        self.completed = []
        self.mocks = {}
        replacements = [
            (runtime, 'connect', self.connection),
            (runtime, 'safe_directory', lambda path: Path(path)),
            (runtime, 'lease', lambda *a, **kw: nullcontext()),
            (runtime, 'rows', lambda *a: []),
            (runtime, 'binding', lambda *a: 'synthetic-source'),
            (runtime, 'observe', lambda *a: self.local),
            (graph, 'build', lambda *a: copy.deepcopy(self.value)),
            (references, 'normalize', lambda path: str(Path(path))),
            (Path, 'resolve', lambda path, **kw: path),
            (controller.graph_bootstrap, 'observe', lambda *a: {'state': 'NOT_ADMITTED'}),
            (controller.graph_completion, 'observe', lambda *a: {
                'binding': 'synthetic-source', 'tasks': [
                    {'id': key, 'state': 'CURRENT_ENGINEERING_COMPLETION'} for key in self.completed]}),
            (authorities.canonical, 'validate_blueprint_review_readiness', lambda *a: {}),
            (authorities.canonical, 'validate_blueprint_review_receipt', lambda *a, **kw: copy.deepcopy(self.replay)),
            (authorities.canonical, 'validate_blueprint_reconciliation', lambda *a, **kw: {'manifest_id': 'synthetic-manifest'}),
            (authorities.canonical, 'load_reachable', lambda *a: ['synthetic-input']),
            (authorities.canonical, 'require_clean_snapshot', lambda *a, **kw: {'fingerprint': 'synthetic-source'}),
            (authorities, 'convergence', lambda *a: {}),
        ]
        for module, name, replacement in replacements:
            p = patch.object(module, name, side_effect=replacement, autospec=module is Path)
            self.mocks[name] = p.start()
            self.addCleanup(p.stop)

    @contextmanager
    def connection(self, *args, **kwargs):
        try:
            yield self.db
            self.db.commit()
        except BaseException:
            self.db.rollback()
            raise

    def next(self, **kwargs):
        return controller.next_work(Path('/private/synthetic-store'), include_scope=False, **kwargs)

    def assign(self, reference=True):
        with patch('scripts.masterpiece.graph_execution.recommendation', return_value=None), \
             patch('scripts.masterpiece.graph_repairs.recovery_recommendation', return_value=None):
            return handoffs.assign('/private/synthetic-store', 'synthetic-owner',
                                   expected_graph=graph.digest(self.value),
                                   review_round=SYNTHETIC_PATH if reference else None)['active']

    def release(self, active):
        handoffs.append('/private/synthetic-store', active['id'], 'synthetic-owner', active['seq'],
                        'RELEASED', {'reason': 'synthetic coordination only'})

    def replace_base_reference(self, identifier, value, *, remove=False):
        row = self.db.execute('SELECT base FROM graph_handoffs WHERE id=?', (identifier,)).fetchone()
        base = graph.strict_json(row['base'])
        if remove:
            base['selection'].pop(references.KEY, None)
        else:
            base['selection'][references.KEY] = value
        digest = graph.digest(base)
        self.db.execute('UPDATE graph_handoffs SET base=?,base_sha=?,head_sha=? WHERE id=?',
                        (json.dumps(base), digest, digest, identifier))
        self.db.commit()

    def test_explicit_next_assign_resume_and_scope_eligibility_replay(self):
        selected = self.next(review_round=SYNTHETIC_PATH)
        self.assertEqual(selected[references.KEY], SYNTHETIC_REFERENCE)
        active = self.assign()
        self.assertEqual(active['selection'][references.KEY], SYNTHETIC_REFERENCE)
        self.assertEqual(self.next()['action'], 'RESUME_HANDOFF')
        scopes.eligible('/private/synthetic-store', {'task': active['node'], 'handoff': active['id']})
        self.assertEqual(self.mocks['validate_blueprint_review_receipt'].call_count, 4)
        for call in self.mocks['validate_blueprint_review_receipt'].call_args_list:
            self.assertTrue(call.kwargs['require_current_source'])
        self.assertFalse(active['completion_authority'])
        self.assertEqual(set(active['selection'][references.KEY]), {'round_dir', 'receipt_sha256'})

    def test_released_reference_survives_no_open_handoff_and_reassignment(self):
        active = self.assign()
        self.release(active)
        self.assertEqual(self.next()[references.KEY], SYNTHETIC_REFERENCE)
        successor = self.assign(reference=False)
        self.assertEqual(successor['selection'][references.KEY], SYNTHETIC_REFERENCE)

    def test_legacy_handoff_is_readable_and_does_not_invent_reference(self):
        active = self.assign(reference=False)
        self.assertNotIn(references.KEY, active['selection'])
        self.assertIsNone(references.retained('/private/synthetic-store'))
        projection = controller.next_observation('/private/synthetic-store', include_scope=False)['observations']['canonical']
        self.assertEqual(projection['authority_evidence'], [])
        self.assertIn('required', projection['blockers'][0]['reason'])

    def test_latest_malformed_explicit_reference_never_falls_back(self):
        first = self.assign()
        self.release(first)
        second = self.assign()
        for malformed in (None, {}, {**SYNTHETIC_REFERENCE, 'status': 'PASS'},
                          {**SYNTHETIC_REFERENCE, 'receipt_sha256': 'not-a-sha'}):
            with self.subTest(malformed=malformed):
                self.replace_base_reference(second['id'], malformed)
                with self.assertRaisesRegex(graph.GraphError, 'malformed'):
                    self.next()

    def test_changed_receipt_is_blocked_before_reconciliation_without_fallback(self):
        self.assign()
        self.replay['receipt_sha256'] = 'b' * 64
        self.mocks['validate_blueprint_reconciliation'].reset_mock()
        observation = controller.next_observation('/private/synthetic-store', include_scope=False)
        self.assertEqual(observation['observations']['canonical']['authority_evidence'], [])
        self.assertIn('identity changed', observation['observations']['canonical']['blockers'][0]['reason'])
        self.mocks['validate_blueprint_reconciliation'].assert_not_called()

    def test_changed_raw_file_or_current_source_is_replayed_and_blocked(self):
        self.assign()
        for reason in ('synthetic raw evidence changed', 'synthetic current source is stale'):
            self.mocks['validate_blueprint_review_receipt'].side_effect = authorities.canonical.ContractError(reason)
            observation = controller.next_observation('/private/synthetic-store', include_scope=False)
            self.assertEqual(observation['observations']['canonical']['authority_evidence'], [])
            self.assertIn(reason, observation['observations']['canonical']['blockers'][0]['reason'])

    def test_explicit_rebind_can_replace_a_stale_digest(self):
        active = self.assign()
        self.replay['receipt_sha256'] = 'b' * 64
        with patch('scripts.masterpiece.graph_execution.recommendation', return_value=None), \
             patch('scripts.masterpiece.graph_repairs.recovery_recommendation', return_value=None):
            handoffs.rebind('/private/synthetic-store', active['id'], 'synthetic-owner', 0,
                            expected_graph=graph.digest(self.value), reason='synthetic explicit refresh',
                            review_round=SYNTHETIC_PATH)
        self.assertEqual(references.retained('/private/synthetic-store')[references.KEY]['receipt_sha256'], 'b' * 64)
        self.assertEqual(self.next()['action'], 'RESUME_HANDOFF')

    def test_latest_rebound_legacy_absence_keeps_last_explicit_reference(self):
        active = self.assign()
        with self.connection() as db:
            record = handoffs.current_record(db)
            selection = dict(record['selection'])
            selection.pop(references.KEY)
            handoffs.write_event(db, record, 'REBOUND', {'graph': handoffs.pack_snapshot(self.value),
                'source_binding': 'synthetic-source', 'selection': selection, 'reason': 'synthetic legacy rebound'})
        self.assertEqual(references.retained('/private/synthetic-store')[references.KEY], SYNTHETIC_REFERENCE)

    def test_latest_legacy_handoff_does_not_erase_released_explicit_reference(self):
        first = self.assign()
        self.release(first)
        second = self.assign()
        self.replace_base_reference(second['id'], None, remove=True)
        self.assertEqual(references.retained('/private/synthetic-store')[references.KEY], SYNTHETIC_REFERENCE)

    def test_hash_tampering_in_released_history_refuses_even_explicit_override(self):
        first = self.assign()
        self.release(first)
        self.db.execute("UPDATE graph_handoff_events SET payload='{}'")
        self.db.commit()
        with self.assertRaisesRegex(graph.GraphError, 'history'):
            self.next(review_round=SYNTHETIC_PATH)

    def test_orphaned_open_history_cannot_be_hidden_by_cursor(self):
        self.assign()
        self.db.execute('UPDATE graph_handoff_cursor SET handoff=NULL')
        self.db.commit()
        with self.assertRaisesRegex(graph.GraphError, 'cursor disagrees'):
            self.next()

    def test_unexpected_tables_never_supply_reference_or_execute_sql(self):
        self.db.execute('CREATE TABLE "evil; DROP TABLE graph_handoffs" (blueprint_review_reference TEXT)')
        self.db.execute('INSERT INTO "evil; DROP TABLE graph_handoffs" VALUES (?)', (json.dumps(SYNTHETIC_REFERENCE),))
        self.db.commit()
        self.assertIsNone(references.retained('/private/synthetic-store'))
        self.assertEqual(self.next()['authority_blockers'][0]['authority'], 'BLUEPRINT-SEMANTICS')
        self.assertTrue(handoffs.schema_ready(self.db))

    def test_partial_handoff_schema_refuses_without_initialization(self):
        self.db.execute('DROP TABLE graph_handoff_events')
        self.db.commit()
        with self.assertRaisesRegex(graph.GraphError, 'partial handoff schema'):
            self.next()

    def test_no_handoff_tables_is_read_only_and_requires_reference(self):
        for table in ('graph_handoff_events', 'graph_handoff_cursor', 'graph_handoffs'):
            self.db.execute('DROP TABLE ' + table)
        self.db.commit()
        self.assertIsNone(references.retained('/private/synthetic-store'))
        self.assertEqual(self.db.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall(), [])

    def test_terminal_control_drift_refuses_selection(self):
        with patch.object(controller, 'control_snapshot', side_effect=[{}, {'changed': True}]):
            with self.assertRaisesRegex(graph.GraphError, 'control evidence changed'):
                self.next(review_round=SYNTHETIC_PATH)

    def test_terminal_source_drift_refuses_selection(self):
        original = controller.graph_completion.observe.side_effect
        def drift(*args):
            result = original(*args)
            self.mocks['binding'].side_effect = lambda *a: 'changed-source'
            return result
        controller.graph_completion.observe.side_effect = drift
        with self.assertRaisesRegex(graph.GraphError, 'source changed'):
            self.next(review_round=SYNTHETIC_PATH)

    def test_owner_gate_product_and_sweep_authority_are_unchanged(self):
        value = copy.deepcopy(self.value)
        next(node for node in value['nodes'] if node['id'] == 'BLUEPRINT-SEMANTICS')['authority'] = 'owner'
        evidence = authorities.blueprint_review(graph.ROOT, SYNTHETIC_REFERENCE)
        projection = authorities.project(value, evidence, [])
        self.assertTrue(projection['authority_evidence'][0]['owner_gated'])
        available = {node['id'] for node in value['nodes'] if node['kind'] != 'gate'}
        self.assertNotIn('BLUEPRINT-SEMANTICS', authorities.compose_available(value, available, projection))
        self.assertFalse(projection['dispatch_authority'])
        self.assertFalse(projection['product_complete'])
        self.assertNotIn('ZERO', evidence)

    def test_wrong_scope_owner_target_remains_rejected(self):
        active = self.assign()
        with self.assertRaisesRegex(graph.GraphError, 'prerequisites'):
            scopes.eligible('/private/synthetic-store', {'task': active['node'], 'handoff': 'wrong'})

    def semantic_fixture(self):
        # Synthetic dependency graph isolates the wiring. It is NOT an approved
        # product task, a changed repository declaration, or canonical proof.
        def node(identifier, kind, payload=None):
            return {'id': identifier, 'kind': kind, 'authority': 'engineering',
                    'priority': 1, 'gaps': [], 'payload': payload or {}}
        self.value = {'schema_version': 1, 'execution': 'PLANNING_ONLY', 'nodes': [
            node('GRAPH-PROJECTION', 'artifact'), node('GRAPH-RUNTIME', 'artifact'),
            node('BLUEPRINT-SEMANTICS', 'gate'),
            node('GRAPH-TASKS', 'task', {'write_paths': ['synthetic-never-published.py']})],
            'edges': [{'from': 'GRAPH-TASKS', 'to': 'BLUEPRINT-SEMANTICS', 'type': 'requires'}]}

    def test_semantic_dependent_scope_request_replay_resume_then_revocation(self):
        self.semantic_fixture()
        self.assertEqual(self.next()['action'], 'BLOCKED')
        active = self.assign()
        self.assertEqual(self.next()['action'], 'RESUME_HANDOFF')
        proposal = {'task': active['node'], 'handoff': active['id'], 'owner': active['owner'],
                    'seq': active['seq'], 'baseline': 'synthetic-workspace', 'source_binding': 'synthetic-source',
                    'capsule': {'changes': []}}
        # Mock only out-of-scope workspace/proposal/witness contracts. Keep real
        # scope request, row hashing, ownership, eligible and inspect/replay paths.
        with patch.object(scopes.workspace, 'snapshot', return_value='synthetic-workspace'), \
             patch.object(scopes.workspace, 'compare', return_value={'state': 'NOT_APPLIED'}), \
             patch.object(scopes.policy, 'candidate'), \
             patch.object(scopes, 'witness', return_value='synthetic-witness'):
            # Native consultation is outside this synthetic authority fixture.
            # Isolate only that prerequisite during creation; semantic authority,
            # scope replay and revocation below still use their real logic.
            with patch('scripts.masterpiece.graph_admission.proposal_task_start',
                       autospec=True, return_value=None) as native_start:
                request = scopes.create('/private/synthetic-store', active['owner'], active['id'], 0,
                                        'synthetic-separate-reviewer', proposal)
            native_start.assert_called_once_with(Path('/private/synthetic-store'), proposal,
                                                 current=True, fresh=True)
            self.assertEqual(request['state'], 'SCOPE_REVIEW_PENDING')
            self.assertFalse(request['implementation_authority'])
            row = scopes.opened(self.db)
            self.assertEqual(scopes.inspect('/private/synthetic-store', row)['state'], 'SCOPE_REVIEW_PENDING')
            self.assertEqual(scopes.inspect('/private/synthetic-store', row)['state'], 'SCOPE_REVIEW_PENDING')
            self.replay['receipt_sha256'] = 'b' * 64
            with self.assertRaisesRegex(graph.GraphError, 'prerequisites'):
                scopes.inspect('/private/synthetic-store', row)
        self.assertEqual(self.next()['action'], 'REVALIDATE_HANDOFF')

    def test_stale_newest_released_reference_never_uses_older_valid_round(self):
        self.semantic_fixture()
        first = self.assign()
        self.release(first)
        second = self.assign()
        self.replace_base_reference(second['id'], {**SYNTHETIC_REFERENCE, 'receipt_sha256': 'b' * 64})
        self.release(handoffs.observe('/private/synthetic-store')['active'])
        self.assertEqual(self.next()['action'], 'BLOCKED')
        self.assertIn('identity changed', self.next()['authority_blockers'][0]['reason'])

    def test_valid_rebound_without_explicit_round_inherits_same_pin(self):
        active = self.assign()
        with patch('scripts.masterpiece.graph_execution.recommendation', return_value=None), \
             patch('scripts.masterpiece.graph_repairs.recovery_recommendation', return_value=None):
            handoffs.rebind('/private/synthetic-store', active['id'], 'synthetic-owner', 0,
                            expected_graph=graph.digest(self.value), reason='synthetic inherited rebind')
        self.assertEqual(references.retained('/private/synthetic-store')[references.KEY], SYNTHETIC_REFERENCE)

    def test_wrong_rebind_owner_still_refuses(self):
        active = self.assign()
        with patch('scripts.masterpiece.graph_execution.recommendation', return_value=None), \
             patch('scripts.masterpiece.graph_repairs.recovery_recommendation', return_value=None):
            with self.assertRaisesRegex(graph.GraphError, 'owner'):
                handoffs.rebind('/private/synthetic-store', active['id'], 'wrong-owner', 0,
                                expected_graph=graph.digest(self.value), reason='synthetic wrong owner')

    def test_live_execution_precedence_does_not_replay_or_initialize_reference(self):
        with patch('scripts.masterpiece.graph_execution.recommendation', return_value={
                    'action': 'OBSERVE_EXISTING_EXECUTION', 'execution': 'synthetic-execution'}), \
             patch('scripts.masterpiece.graph_execution.source_witness', return_value='synthetic-source'), \
             patch.object(references, 'retained') as retained:
            observed = controller.next_observation('/private/synthetic-store', review_round=SYNTHETIC_PATH)
        self.assertEqual(observed['primary']['action'], 'OBSERVE_EXISTING_EXECUTION')
        self.assertIsNone(observed['observations']['canonical'])
        retained.assert_not_called()
        self.mocks['validate_blueprint_review_receipt'].assert_not_called()





def _prove_ledger_generation_recovery(case):
    """Real temporary Git/dispatch history; deterministic nonproduction detector."""
    import inspect
    from scripts.masterpiece import control_plane as cp
    from scripts.masterpiece import audit_ledger_generations as generations
    from scripts.masterpiece import test_control_plane as fixture
    with tempfile.TemporaryDirectory(prefix='brightpath-generation-fixture-') as directory, \
         patch.object(fixture, 'control', cp):
        base = Path(directory).resolve()
        f = fixture.PartitionFixture(base, bind_repeat=False)
        root, state_path = f.root, f.root / 'scripts/masterpiece/state.json'
        initial_dispatch_path = f.dispatch_path
        initial = cp.bootstrap_ledger(f.dispatch_path, f.reachable, f.ledger_path, expected_root=root)
        origin_publication = fixture.publish_bootstrap_ledger(root)
        original_ledger = f.ledger_path.read_bytes()
        case.assertEqual(cp.validate_current_audit_coverage(root)['ledger'], initial)
        # A genuinely changed committed source invalidates old current coverage.
        (root / 'src/file-0.txt').write_text('changed source for next generation\n')
        fixture.write_json(state_path, {'round': 900, 'known_open': []})
        fixture.write_fixture_corpus_contract(root)
        fixture.git(root, 'add', '.')
        fixture.git(root, '-c', 'user.name=Control Test', '-c', 'user.email=control@example.invalid',
                    'commit', '-qm', 'synthetic authorized next source')
        changed_head = fixture.git(root, 'rev-parse', 'HEAD')
        with case.assertRaisesRegex(cp.ContractError, 'tracked audit input'):
            cp.validate_current_audit_coverage(root)
        prior_state_bytes = state_path.read_bytes()
        pins = dict(expected_state_sha256=cp.sha256_bytes(prior_state_bytes),
                    expected_ledger_sha256=cp.sha256_bytes(original_ledger),
                    expected_head=changed_head, reason='synthetic changed-source recovery', round_number=900)
        state_mode = state_path.stat().st_mode
        state_path.chmod(state_mode | 0o111)
        try:
            with case.assertRaisesRegex(cp.ContractError, 'mode differs'):
                cp.restart_fresh_generation(state_path, root, **pins)
            case.assertEqual(state_path.read_bytes(), prior_state_bytes)
        finally:
            state_path.chmod(state_mode)
        ledger_link_target = base / 'substituted-ledger.json'
        ledger_link_target.write_bytes(original_ledger)
        f.ledger_path.unlink()
        f.ledger_path.symlink_to(ledger_link_target)
        try:
            with case.assertRaises(cp.ContractError):
                cp.restart_fresh_generation(state_path, root, **pins)
        finally:
            f.ledger_path.unlink()
            f.ledger_path.write_bytes(original_ledger)
        proposed = cp.derive_fresh_generation(state_path, root, **pins)
        case.assertEqual(state_path.read_bytes(), prior_state_bytes)
        prepared = cp.restart_fresh_generation(state_path, root, **pins)
        case.assertEqual(prepared, proposed)
        case.assertEqual(cp.derive_fresh_generation(state_path, root, **pins), prepared)
        case.assertEqual(prepared['fresh_generation']['prior_state']['commit'], changed_head)
        case.assertEqual(cp.git_output(root, 'show', f'{changed_head}:scripts/masterpiece/state.json'), prior_state_bytes)
        case.assertEqual(prepared['known_open'], [])
        with case.assertRaisesRegex(cp.ContractError, 'beforeimage'):
            cp.restart_fresh_generation(state_path, root, **pins)
        fixture.publish_control_state(root, 'publish exact fresh generation')
        with case.assertRaisesRegex(cp.ContractError, 'already prepared'):
            cp.restart_fresh_generation(state_path, root, **{
                **pins, 'expected_state_sha256': cp.sha256_file(state_path),
                'expected_head': fixture.git(root, 'rev-parse', 'HEAD')})
        f.rebind_dispatch_to_current_source()
        fresh_head = fixture.git(root, 'rev-parse', 'HEAD')
        renewal = dict(expected_root=root, expected_ledger_sha256=cp.sha256_bytes(original_ledger),
                       expected_head=fresh_head)
        validated = cp.validate_partition_dispatch(f.dispatch_path, f.reachable, expected_root=root)
        bad_validated = {**validated, 'finding_count': 1}
        with patch.object(cp, 'validate_partition_dispatch', return_value=bad_validated), \
             case.assertRaisesRegex(cp.ContractError, 'exactly zero'):
            cp.renew_audit_ledger(f.dispatch_path, f.reachable, f.ledger_path, **renewal)
        case.assertEqual(f.ledger_path.read_bytes(), original_ledger)
        candidate = cp.derive_renewed_ledger(f.dispatch_path, f.reachable, f.ledger_path, **renewal)
        case.assertEqual(f.ledger_path.read_bytes(), original_ledger)
        case.assertEqual(cp.renew_audit_ledger(f.dispatch_path, f.reachable, f.ledger_path, **renewal), candidate)
        candidate_bytes = f.ledger_path.read_bytes()
        case.assertEqual(cp.derive_renewed_ledger(f.dispatch_path, f.reachable, f.ledger_path, **renewal), candidate)
        with case.assertRaises(cp.ContractError):
            cp.validate_canonical_audit_ledger(root)  # Unpublished is never authority.
        # A self-consistent new zero proof cannot silently substitute its parent.
        forged = copy.deepcopy(candidate)
        forged['previous']['ledger_sha256'] = '0' * 64
        f.ledger_path.write_bytes(cp.canonical_bytes(forged) + b'\n')
        fixture.publish_bootstrap_ledger(root)
        with case.assertRaisesRegex(cp.ContractError, 'skipped, forked or rebound'):
            cp.validate_canonical_audit_ledger(root)
        # Real guard mutation on these same retained bytes: the regression must fail.
        source = inspect.getsource(generations._history_records)
        old = ' or value["previous"] != expected'
        case.assertEqual(source.count(old), 1)
        namespace = dict(generations.__dict__)
        exec(compile(source.replace(old, ''), '<private-removed-parent-guard>', 'exec'), namespace)
        with patch.object(generations, '_history_records', namespace['_history_records']):
            with case.assertRaises(AssertionError):
                with case.assertRaises(cp.ContractError):
                    cp.validate_canonical_audit_ledger(root)
        with case.assertRaisesRegex(cp.ContractError, 'skipped, forked or rebound'):
            cp.validate_canonical_audit_ledger(root)
        # Only the isolated fixture branch is restored; all live sources are untouched.
        fixture.git(root, 'reset', '--hard', fresh_head)
        f.ledger_path.write_bytes(candidate_bytes)
        publication = fixture.publish_bootstrap_ledger(root)
        case.assertNotEqual(publication, origin_publication)
        case.assertEqual(cp.validate_canonical_audit_ledger(root), candidate)
        case.assertEqual(cp.validate_current_audit_coverage(root)['ledger'], candidate)
        case.assertEqual(cp.git_output(root, 'show', f'{origin_publication}:scripts/masterpiece/audited_files.json'), original_ledger)
        with case.assertRaises(cp.ContractError):
            cp.validate_audit_ledger_bootstrap(initial, expected_root=root)
        # Rejected/unconsumed JSON is retained as bytes, never interpreted as
        # authority to open an unrelated external path or evidence directory.
        unused = initial_dispatch_path.parent / '_unused-rejected.json'
        fixture.write_json(unused, {'path': '/missing/unrelated', 'sha256': '0' * 64,
                                    'evidence_root': '/missing/unrelated-directory'})
        case.assertEqual(cp.validate_canonical_audit_ledger(root), candidate)
        # Mutate an already validated generation during the next replay. Both
        # dispatch and task bytes must stay witnessed until the entire return.
        original_validator = cp._validate_audit_ledger_bootstrap_contents
        initial_dispatch = cp.read_json(initial_dispatch_path)
        oldest_artifact = initial_dispatch_path.parent / initial_dispatch['tasks'][0]['artifact_path']
        for retained in (initial_dispatch_path, oldest_artifact, f.ledger_path):
            before = retained.read_bytes()
            def mutate_earlier(value, **kwargs):
                result = original_validator(value, **kwargs)
                if value['bootstrap']['dispatch']['path'] == str(f.dispatch_path):
                    retained.write_bytes(before + b' ')
                return result
            try:
                with patch.object(cp, '_validate_audit_ledger_bootstrap_contents', side_effect=mutate_earlier):
                    with case.assertRaises(cp.ContractError):
                        cp.validate_canonical_audit_ledger(root)
            finally:
                retained.write_bytes(before)
        raw = f.dispatch_path.read_bytes()
        try:
            f.dispatch_path.write_bytes(raw + b' ')
            with case.assertRaisesRegex(cp.ContractError, 'stale'):
                cp.validate_canonical_audit_ledger(root)
        finally:
            f.dispatch_path.write_bytes(raw)
        # A later executable-bit-only source edit also invalidates current coverage.
        target = root / 'src/file-0.txt'
        target.chmod(target.stat().st_mode | 0o111)
        fixture.git(root, 'add', 'src/file-0.txt')
        fixture.git(root, '-c', 'user.name=Control Test', '-c', 'user.email=control@example.invalid',
                    'commit', '-qm', 'synthetic changed source mode')
        with case.assertRaisesRegex(cp.ContractError, 'tracked audit input'):
            cp.validate_current_audit_coverage(root)
        # The aggregate oracle is explicitly synthetic; its predicates are the
        # actual shared validator, not a hand-written substitute for its rules.
        old_anchor = base / 'prior-anchor.json'
        old_reconciliation = base / 'prior-reconciliation.json'
        old_anchor.write_text('{"synthetic":"anchor"}\n')
        old_reconciliation.write_text('{"synthetic":"reconciliation"}\n')
        anchor = {'anchor_id': 'old-anchor', 'question_fingerprint': 'old-question'}
        records, replays = [], {}
        for number in (900, 901):
            round_dir = base / f'prior-repeat-{number}'
            round_dir.mkdir()
            receipt_file = round_dir / '_qualification.json'
            receipt_file.write_text('{"synthetic":"retained qualification"}\n')
            fixture.write_json(round_dir / '_dispatch.json', {'tasks': [
                {'id': 'TASK', 'execution_nonce': f'nonce-{number}'}]})
            records.append({'round': number, 'round_dir': str(round_dir), 'question_fingerprint': 'old-question',
                'qualification_sha256': cp.sha256_file(receipt_file), 'matrix_fingerprint': 'old-matrix',
                'source_fingerprint': 'old-source'})
            replays[str(round_dir)] = {'round': number, 'dispatch': {'matrix_fingerprint': 'old-matrix'},
                'source': {'pre_fingerprint': 'old-source'}, 'reconciliation': {'receipts_fingerprint': 'old-receipts'},
                'finalization_lock': {'path': '/synthetic/lock'}}
        prior = {'round': 902,
            'next_round_plan': {'round': 902, 'mode': 'repeat_sweep', 'anchor_path': str(old_anchor),
                **anchor, 'status': 'COMPLETE'},
            'masterpiece_control': {
                'active_anchor': {'path': str(old_anchor), 'sha256': cp.sha256_file(old_anchor), **anchor, 'first_repeat_round': 900},
                'r122_reconciliation': {'path': str(old_reconciliation), 'sha256': cp.sha256_file(old_reconciliation)},
                'qualified_repeats': records, 'status': 'COMPLETE'}}
        reconciliation = {'kind': cp.RECONCILIATION_ROLL_FORWARD_KIND,
            'receipts_fingerprint': 'old-receipts', 'lock_namespace': '/synthetic/lock'}
        def replay(path, *_):
            return replays[str(path)]
        with patch.object(cp, 'validate_anchor', return_value=anchor), \
             patch.object(cp, '_historical_generation_reconciliation', return_value=reconciliation), \
             patch.object(cp, 'validate_historical_qualification_receipt', side_effect=replay) as validate:
            generations._prior_control(cp, prior, root)
            case.assertGreaterEqual(validate.call_count, 2)
            adverse = []
            stale = copy.deepcopy(prior); stale['round'] = 901
            adverse.append(('round', stale))
            stale = copy.deepcopy(prior); stale['masterpiece_control']['status'] = 'ANCHOR_ACTIVE'
            adverse.append(('status', stale))
            stale = copy.deepcopy(prior); stale['next_round_plan']['status'] = 'READY'
            adverse.append(('next plan', stale))
            stale = copy.deepcopy(prior); stale['masterpiece_control']['active_anchor']['extra'] = True
            adverse.append(('keys', stale))
            for label, stale in adverse:
                with case.assertRaises(cp.ContractError, msg=label):
                    generations._prior_control(cp, stale, root)
            second_dispatch = Path(records[1]['round_dir']) / '_dispatch.json'
            original = second_dispatch.read_bytes()
            fixture.write_json(second_dispatch, {'tasks': [{'id': 'TASK', 'execution_nonce': 'nonce-900'}]})
            try:
                with case.assertRaisesRegex(cp.ContractError, 'reused a detector execution nonce'):
                    generations._prior_control(cp, prior, root)
            finally:
                second_dispatch.write_bytes(original)
            replays[records[1]['round_dir']]['dispatch']['matrix_fingerprint'] = 'different'
            with case.assertRaisesRegex(cp.ContractError, 'semantic matrix fingerprint'):
                generations._prior_control(cp, prior, root)
            replays[records[1]['round_dir']]['dispatch']['matrix_fingerprint'] = 'old-matrix'
            replays[records[1]['round_dir']]['finalization_lock']['path'] = '/synthetic/other-lock'
            with case.assertRaisesRegex(cp.ContractError, 'lock namespace'):
                generations._prior_control(cp, prior, root)
            replays[records[1]['round_dir']]['finalization_lock']['path'] = '/synthetic/lock'
            validate.side_effect = cp.ContractError('synthetic missing old evidence')
            with case.assertRaisesRegex(cp.ContractError, 'missing old evidence'):
                generations._prior_control(cp, prior, root)





class OwnerEvidenceTransportTests(unittest.TestCase):
    def test_fixed_get_facade_preserves_status_and_refuses_writes_or_truncation(self):
        # Actual Node execution; all HTTP bodies are explicit transport fixtures.
        # This test makes no network call or governance/admission assertion.
        import subprocess,json
        from scripts.masterpiece import graph_lifecycle as life
        node=dashboard.node_executable()
        self.assertIsNotNone(node,'Node is required by the fixed graph runtime contract')
        source=Path(life.__file__).with_name('graph_owner_evidence.mjs').as_uri()
        code="""import assert from 'node:assert/strict';
const m=await import(process.argv[1]);
let calls=0;
const fetchImpl=async()=>{calls++;return new Response(JSON.stringify({message:'absent'}),{status:404});};
const transcript=[];
const api=m.readOnlyFacade({token:'fixture-only',transcript,routes:[],fetchImpl});
await assert.rejects(api.request('POST /repos/{owner}/{repo}',{owner:'MILTONADINA',repo:'BrightPath'}));
assert.equal(calls,0);
await assert.rejects(api.request('GET /repos/{owner}/{repo}',{owner:'attacker',repo:'BrightPath'}));
assert.equal(calls,0);
await assert.rejects(api.request('GET /repos/{owner}/{repo}',{owner:'MILTONADINA',repo:'BrightPath'}),e=>e.status===404);
assert.equal(transcript[0].status,404);assert.equal(transcript[0].error,'HTTP_404');
const paginated=m.readOnlyFacade({token:'fixture-only',transcript:[],routes:[],fetchImpl:async()=>new Response(JSON.stringify(Array(100).fill({id:1})),{status:200})});
await assert.rejects(paginated.paginate('GET /repos/{owner}/{repo}',{owner:'MILTONADINA',repo:'BrightPath'}),/pagination/);
assert.throws(()=>m.verifierPrefix(Buffer.from('untrusted workflow')),/trusted/);
assert.equal(m.WORKFLOW_SHA256,'0c41403961b3216d546dd53c4049463e2c7d64d09e6809cb1fcb94ad30f0426d');
console.log(JSON.stringify({actual_node:true,network_calls:0,transport_fixture_assertions:8}));
"""
        result=subprocess.run([node,'--input-type=module','-e',code,source],capture_output=True,text=True,check=False)
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertEqual(json.loads(result.stdout)['network_calls'],0)


    def test_closed_pr_settlement_binds_both_parents_routes_and_single_parent_bytes(self):
        # Real Node/pure consumer; all provider identities are synthetic, no GET.
        import subprocess,json
        from scripts.masterpiece import graph_lifecycle as life
        node=dashboard.node_executable();self.assertIsNotNone(node)
        source=Path(life.__file__).with_name('graph_owner_evidence.mjs').as_uri()
        code="""import assert from 'node:assert/strict';
const m=await import(process.argv[1]);
const base='a'.repeat(40),head='b'.repeat(40),merge='c'.repeat(40),tree='d'.repeat(40);
const repo={id:1067021582,full_name:'MILTONADINA/BrightPath'};
const pr={id:17,number:9,state:'closed',merged:true,base:{ref:'main',sha:base,repo},head:{ref:'dev',sha:head,repo},merge_commit_sha:merge};
const commit={sha:merge,parents:[{sha:base},{sha:head}],commit:{tree:{sha:tree}}};
const expected={branch:'main',commit:merge,pr_number:9};
const check=(p=pr,c=commit,e=expected,h=null)=>m.validateMergedSettlement(p,c,e,h);
assert.deepEqual(check(),{transaction_kind:'PROTECTED_TWO_PARENT_MERGE',problems:[]});
for(const mutate of [p=>p.base.sha='e'.repeat(40),p=>p.head.sha='e'.repeat(40),p=>p.head.ref='feature/wrong-main',p=>p.head.repo={...repo,id:1},p=>p.number=10,p=>p.state='open',p=>p.merge_commit_sha='e'.repeat(40)]){
 const p=structuredClone(pr);mutate(p);assert.ok(check(p).problems.length);
}
for(const [b,h] of [['main','hotfix/x'],['dev','fix/x'],['dev','chore/x'],['dev','release/x'],['dev','hotfix/x']]){
 const p=structuredClone(pr);p.base.ref=b;p.head.ref=h;
 assert.ok(check(p,commit,{...expected,branch:b}).problems.some(x=>x.includes('outside the canonical closed route')),h);
}
const reversed=structuredClone(commit);reversed.parents.reverse();assert.ok(check(pr,reversed).problems.length);
const reconcile=structuredClone(pr);reconcile.base.ref='dev';reconcile.head.ref='main';
assert.equal(check(reconcile,commit,{...expected,branch:'dev'}).problems.length,0);
const squash=structuredClone(pr);squash.base.ref='dev';squash.head.ref='feature/real-work';
const one={...commit,parents:[{sha:base}]},headCommit={sha:head,commit:{tree:{sha:tree}}};
assert.deepEqual(check(squash,one,{...expected,branch:'dev'},headCommit),{transaction_kind:'SINGLE_PARENT_PR_PUBLICATION',problems:[]});
assert.ok(check(squash,one,{...expected,branch:'dev'},{...headCommit,commit:{tree:{sha:'f'.repeat(40)}}}).problems.length);
const rebase=check(squash,{...one,parents:[{sha:'e'.repeat(40)}]},{...expected,branch:'dev'},headCommit);
assert.ok(rebase.problems.some(p=>p.includes('OWNER_GIT settlement references')));
assert.equal(pr.state,'closed');
console.log(JSON.stringify({actual_node:true,network_calls:0,protected_and_single_parent_cases:true}));
"""
        result=subprocess.run([node,'--input-type=module','-e',code,source],capture_output=True,text=True,check=False)
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertTrue(json.loads(result.stdout)['protected_and_single_parent_cases'])


# Real local Git/capture cases; canonical producer/ownership oracles are explicitly synthetic.
from scripts.masterpiece import graph_lifecycle as m
import subprocess, contextlib, copy
def _lineage_test_git(root, *args):
    return subprocess.run(['git', *args],cwd=root,check=True,stdout=subprocess.PIPE,
        stderr=subprocess.PIPE).stdout.decode().strip()


class _LocalControlLineageFixture:
    def __init__(self, base):
        self.root=base/'repo';self.root.mkdir();self.evidence=base/'evidence';self.evidence.mkdir()
        _lineage_test_git(self.root,'init','-q');_lineage_test_git(self.root,'config','user.email','fixture@example.invalid')
        _lineage_test_git(self.root,'config','user.name','Explicit Lineage Fixture')
        (self.root/'source.txt').write_text('stable source\n')
        (self.root/m.STATE_PATH).parent.mkdir(parents=True)
        (self.root/m.STATE_PATH).write_text('{"round":1}\n')
        (self.root/m.LEDGER_PATH).write_text('{"fixture":"nonproduction ledger"}\n')
        _lineage_test_git(self.root,'add','.');_lineage_test_git(self.root,'commit','-qm','synthetic initial source')
        self.before=m.tracked_snapshot(self.root)
        self.records=[]
    def publish(self):
        before=m.tracked_snapshot(self.root)
        (self.root/m.STATE_PATH).write_text('{"round":2}\n')
        after=m.tracked_snapshot(self.root)
        _lineage_test_git(self.root,'add',m.STATE_PATH);_lineage_test_git(self.root,'commit','-qm','synthetic produced state')
        settled=m.tracked_snapshot(self.root)
        ident='11111111-1111-4111-8111-111111111111'
        directory=m.operation_path(self.evidence,ident);directory.mkdir(parents=True)
        self.retained=directory/'retained.json';self.retained.write_text('{"synthetic":"owned evidence"}\n')
        owner=directory/'owner.json';owner.write_text('{"synthetic":"owner evidence"}\n')
        pin=m.file_pin(owner)
        request={'id':ident,'operation':'ANCHOR_INVALIDATION','stages':['FRESH_GENERATION','SETTLE_STATE'],
                 'canonical_before':copy.deepcopy(before)}
        self.results=[{'stage':'FRESH_GENERATION','index':0,'before':before,'after':after,
                       'value':{'state':after['controls'][m.STATE_PATH]}},
                      {'stage':'SETTLE_STATE','index':1,'before':settled,'after':settled,
                       'value':{'local_publication':pin}}]
        self.records=[{'request':request,'state':'CLOSED','request_sha256':m.digest(request),
                       'replay_sha256':m.digest(self.results),'event_head':'a'*64}]
    def run(self, *, replay=None, records=None):
        saved=records if records is not None else self.records
        with patch.object(m.graph,'ROOT',self.root), \
             patch.object(m.canonical,'validate_canonical_state',return_value={'synthetic':True}), \
             patch.object(m,'records',side_effect=lambda _:copy.deepcopy(saved)), \
             patch.object(m,'produced',side_effect=lambda _:copy.deepcopy(self.results)), \
             patch.object(m,'replay_stage',side_effect=replay) as proof:
            value=m.validate_control_publication_lineage(self.evidence,self.root,
                origin_source=self.before['source'],origin_modes=self.before['modes'],
                origin_controls=self.before['controls'])
            return value,proof.call_count


class LocalControlLineageTests(unittest.TestCase):
    def fixture(self):
        temporary=tempfile.TemporaryDirectory(prefix='brightpath-g01-lineage-proof-')
        self.addCleanup(temporary.cleanup)
        return _LocalControlLineageFixture(Path(temporary.name).resolve())
    def test_exact_owned_state_publication_reuses_origin(self):
        f=self.fixture();f.publish();result,calls=f.run()
        self.assertEqual(len(result['links']),1);self.assertEqual(calls,2)
        self.assertEqual(result['links'][0]['path'],m.STATE_PATH)
        self.assertEqual(result['origin_head'],f.before['source']['head'])
    def test_unowned_control_commit_refuses(self):
        f=self.fixture();f.publish()
        with self.assertRaisesRegex(m.graph.GraphError,'actual CLOSED producer'):
            f.run(records=[])
    def test_source_edit_revert_is_not_control_lineage(self):
        f=self.fixture();source=f.root/'source.txt'
        for text in ('changed\n','stable source\n'):
            source.write_text(text);_lineage_test_git(f.root,'add','source.txt');_lineage_test_git(f.root,'commit','-qm','unowned source change')
        f.publish()
        with self.assertRaisesRegex(m.graph.GraphError,'actual CLOSED producer'):
            f.run()
    def test_forged_beforeimage_refuses(self):
        f=self.fixture();f.publish()
        f.results[0]['before']['controls'][m.STATE_PATH]['sha256']='0'*64
        f.records[0]['request']['canonical_before']=copy.deepcopy(f.results[0]['before'])
        f.records[0]['replay_sha256']=m.digest(f.results)
        with self.assertRaisesRegex(m.graph.GraphError,'not contiguous'):
            f.run()
    def test_mode_change_refuses(self):
        f=self.fixture();f.publish();(f.root/'source.txt').chmod(0o755)
        _lineage_test_git(f.root,'add','source.txt');_lineage_test_git(f.root,'commit','-qm','changed executable mode')
        with self.assertRaisesRegex(m.graph.GraphError,'source or mode changes'):
            f.run()
    def test_duplicate_owner_refuses(self):
        f=self.fixture();f.publish()
        duplicate=copy.deepcopy(f.records[0]);duplicate['request']['id']='22222222-2222-4222-8222-222222222222'
        second=m.operation_path(f.evidence,duplicate['request']['id']);second.mkdir(parents=True)
        (second/'synthetic.json').write_text('{}')
        with self.assertRaisesRegex(m.graph.GraphError,'multiple claimed producer owners'):
            f.run(records=[*f.records,duplicate])
    def test_actual_producer_replay_failure_refuses(self):
        f=self.fixture();f.publish()
        def refusal(*args,**kwargs):
            raise m.graph.GraphError('explicit missing actual producer evidence')
        with self.assertRaisesRegex(m.graph.GraphError,'missing actual producer evidence'):
            f.run(replay=refusal)
    def test_retained_evidence_mutation_during_replay_refuses(self):
        f=self.fixture();f.publish()
        def mutation(*args,**kwargs):
            if args[2]==1:f.retained.write_text('{"changed":true}')
        with self.assertRaises(m.canonical.ContractError):
            f.run(replay=mutation)




class CentralVerificationTests(unittest.TestCase):
    """Real-process/Git fixtures; the substituted battery grants no real CENTRAL authority."""
    def setUp(self):
        import shutil
        from scripts.masterpiece import central_verification as central
        self.central = central
        self.c = central.c
        tmp = tempfile.TemporaryDirectory(prefix='brightpath-central-contract-fixture-')
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name).resolve()
        self.root = self.base / 'source'; self.root.mkdir()
        for name, value in {'source.txt': 'original\n',
                'scripts/masterpiece/state.json': '{"round":1,"known_open":[]}\n',
                'scripts/masterpiece/reachable_files.json': '["source.txt"]\n'}.items():
            path = self.root / name; path.parent.mkdir(parents=True, exist_ok=True); path.write_text(value)
        for args in [('init', '-q'), ('add', '.'), ('-c', 'user.name=Fixture', '-c',
                    'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture')]:
            subprocess.run(['/usr/bin/git', '-C', str(self.root), *args], check=True, capture_output=True)
        script = "from pathlib import Path; p=Path('.git/brightpath-verification'); p.mkdir(); (p/'backend.json').write_text('fixture only'); (p/'backend.log').write_text('fixture only'); print('fixture battery')"
        self.commands = (('fixture-run', (sys.executable, '-c', script)),
                         ('fixture-check', (sys.executable, '-c', "print('fixture check')")))
        for target, name, replacement in [(self.c, 'MANDATORY_CENTRAL_COMMANDS', self.commands),
                (central, '_environment', lambda: {'tools': {sys.executable: {
                    'path': str(Path(sys.executable).resolve()), **central._file(Path(sys.executable).resolve())}},
                    'env_sha256': self.c.sha256_value(central._env())})]:
            p = patch.object(target, name, replacement); p.start(); self.addCleanup(p.stop)
        self.directory = self.base / 'central'; self.directory.mkdir()
        self.lock = self.base / '.run-round.lock'

    def execute(self):
        pins = self.central.inputs(self.root)
        return self.central.run(self.root, self.directory, self.lock,
            source_sha256=pins['source_sha256'], state_sha256=pins['state_sha256'])

    def replay(self):
        return self.central.validate(self.root, self.directory,
            receipt_sha256=self.c.sha256_file(self.directory / 'receipt.json'))

    def test_preanchor_real_process_receipt_needs_no_anchor_or_coverage(self):
        actual = self.execute()
        self.assertEqual(self.replay(), actual)
        self.assertFalse((self.root / 'scripts/masterpiece/audited_files.json').exists())
        self.assertEqual(actual['exclusions'], self.central.EXCLUSIONS)
        self.assertFalse(self.lock.exists())
        for item in actual['central']:
            self.assertIn(b'fixture', (self.directory / item['log']['path']).read_bytes())
        with self.assertRaises(self.c.ContractError):
            self.execute()  # Retained work is never implicitly redispatched.

    def test_missing_reordered_failed_or_substituted_evidence_refuses(self):
        import copy
        self.execute(); path = self.directory / 'receipt.json'; original = path.read_bytes()
        base = json.loads(original)
        variants = []
        for value in ([], list(reversed(base['central']))):
            changed = copy.deepcopy(base); changed['central'] = value; variants.append(changed)
        changed = copy.deepcopy(base); changed['central'][0]['exit_code'] = False; variants.append(changed)
        changed = copy.deepcopy(base); changed['artifacts'] = []; variants.append(changed)
        changed = copy.deepcopy(base); changed['artifacts'][1]['file'] = changed['artifacts'][0]['file']; variants.append(changed)
        changed = copy.deepcopy(base); changed['artifacts'][0]['file'] = changed['central'][0]['log']; variants.append(changed)
        for changed in variants:
            path.write_text(json.dumps(changed))
            with self.assertRaises(self.c.ContractError): self.replay()
        path.write_bytes(original)
        log = self.directory / base['central'][0]['log']['path']; raw = log.read_bytes()
        log.write_bytes(raw.replace(b'fixture battery', b'substitute text'))
        with self.assertRaises(self.c.ContractError): self.replay()
        log.write_bytes(raw); self.replay()

    def test_changed_source_mode_or_canonical_state_revokes(self):
        self.execute(); source = self.root / 'source.txt'; before = source.read_bytes()
        source.write_text('changed\n')
        with self.assertRaises(self.c.ContractError): self.replay()
        source.write_bytes(before)
        mode = source.stat().st_mode & 0o777; source.chmod(0o755)
        with self.assertRaises(self.c.ContractError): self.replay()
        source.chmod(mode)
        state = self.root / 'scripts/masterpiece/state.json'; raw = state.read_bytes()
        state.write_text('{"round":2,"known_open":[]}\n')
        with self.assertRaises(self.c.ContractError): self.replay()
        state.write_bytes(raw); self.replay()

    def test_actual_failure_lock_and_stale_preparation_never_publish_success(self):
        pins = self.central.inputs(self.root)
        with self.assertRaises(self.c.ContractError):
            self.central.run(self.root, self.directory, self.lock,
                source_sha256='0' * 64, state_sha256=pins['state_sha256'])
        self.assertEqual(list(self.directory.iterdir()), [])
        self.lock.mkdir()
        with self.assertRaises(self.c.ContractError): self.execute()
        self.lock.rmdir()
        with patch.object(self.c, 'MANDATORY_CENTRAL_COMMANDS',
                (('fixture-failure', (sys.executable, '-c', 'raise SystemExit(7)')),)):
            with self.assertRaises(self.c.ContractError): self.execute()
        self.assertTrue((self.directory / 'failure.json').is_file())
        self.assertFalse((self.directory / 'receipt.json').exists())
        self.assertFalse(self.lock.exists())
        result = json.loads((self.directory / 'central-fixture-failure.result.json').read_text())
        self.assertEqual(result['exit_code'], 7)

    def test_late_retained_artifact_change_cannot_survive_source_replay(self):
        self.execute(); original = self.central.inputs
        target = self.directory / 'central-fixture-run.result.json'
        def mutate_after_inputs(root):
            value = original(root)
            target.write_bytes(target.read_bytes() + b'\n')
            return value
        with patch.object(self.central, 'inputs', side_effect=mutate_after_inputs):
            with self.assertRaises(self.c.ContractError): self.replay()

    def test_publication_and_input_races_refuse_and_primary_error_is_preserved(self):
        source = self.root / 'source.txt'; mode = source.stat().st_mode & 0o777
        environment = self.central._environment
        def change_mode():
            result = environment(); source.chmod(0o600); return result
        with patch.object(self.central, '_environment', side_effect=change_mode):
            with self.assertRaises(self.c.ContractError): self.central.inputs(self.root)
        source.chmod(mode)
        original_inputs = self.central.inputs; calls = 0
        def change_during_publication(root):
            nonlocal calls
            calls += 1
            value = original_inputs(root)
            if calls == 4:  # execute pins, run pre, run post, publication validator
                target = self.directory / 'central-fixture-run.result.json'
                target.write_bytes(target.read_bytes() + b'\n')
            return value
        with patch.object(self.central, 'inputs', side_effect=change_during_publication):
            with self.assertRaises(self.c.ContractError): self.execute()
        self.assertFalse((self.directory / 'receipt.json').exists())
        self.assertTrue((self.directory / 'failure.json').exists())
        self.directory = self.base / 'failure-publication'; self.directory.mkdir()
        original_write = self.c.atomic_json_new
        def failed_record(path, *args, **kwargs):
            if Path(path).name == 'failure.json': raise OSError('fixture record failure')
            return original_write(path, *args, **kwargs)
        with patch.object(self.c, 'MANDATORY_CENTRAL_COMMANDS',
                (('fixture-failure', (sys.executable, '-c', 'raise SystemExit(7)')),)), \
                patch.object(self.c, 'atomic_json_new', side_effect=failed_record):
            with self.assertRaisesRegex(self.c.ContractError, 'central verification failed'):
                self.execute()
        self.assertFalse((self.directory / 'receipt.json').exists())


class LifecycleOptimizationGuardTests(unittest.TestCase):
    def test_empty_retained_inventory_refuses_under_optimized_python(self):
        script = r'''
import tempfile
from scripts.masterpiece import graph_lifecycle as life
with tempfile.TemporaryDirectory() as directory:
    life.retained_inventory(directory)
'''
        result = subprocess.run(
            [sys.executable, '-O', '-c', script],
            cwd=Path(__file__).resolve().parents[2],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('GraphError: lifecycle evidence tree must contain at least one file', result.stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)
