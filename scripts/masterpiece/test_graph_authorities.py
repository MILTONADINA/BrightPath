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
        result = authorities.convergence(graph.ROOT)
        self.assertEqual(set(result), {"ZERO", "REPEAT-1", "REPEAT-2"})
        self.mocks[5].assert_called_once_with(graph.ROOT, "/fixture/126", "/fixture/anchor", "/fixture/reconciliation", graph.ROOT / "scripts/masterpiece/state.json")
        self.mocks[5].side_effect = authorities.canonical.ContractError("stale qualification")
        with self.assertRaisesRegex(authorities.canonical.ContractError, "stale qualification"):
            authorities.convergence(graph.ROOT)


class AuthorityProjectionTests(unittest.TestCase):
    def test_bound_non_graph_source_change_invalidates_an_earlier_authority_result(self):
        evidence = {"ZERO": {"_source_paths": ["an-adr.md"], "source_fingerprint": "before"}}
        with patch.object(authorities.canonical, "require_clean_snapshot", return_value={"fingerprint": "after"}):
            with self.assertRaisesRegex(graph.GraphError, "inputs changed"):
                authorities.assert_current(graph.ROOT, evidence)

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
            request = scopes.create('/private/synthetic-store', active['owner'], active['id'], 0,
                                    'synthetic-separate-reviewer', proposal)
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



if __name__ == "__main__":
    unittest.main()
