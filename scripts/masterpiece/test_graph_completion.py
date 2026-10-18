"""Completion protocol fixtures: mocked prerequisites are never real authority."""
import copy
import hashlib
import json
from pathlib import Path
import tempfile
import sqlite3
import unittest
import uuid
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_bootstrap as bootstrap
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_completion as completion
from scripts.masterpiece import graph_repairs as repairs
from scripts.masterpiece import graph_scopes as scopes
from scripts.masterpiece import control_plane as canonical
from scripts.masterpiece import detector_profiles


class CompletionTests(unittest.TestCase):
    def setUp(self):
        # This class already supplies synthetic check/review prerequisites.
        # Keep product declarations in the same explicit per-test context.
        from scripts.masterpiece.test_graph_admission import scope_declaration_fixture
        self.enterContext(scope_declaration_fixture())
        self.temporary = tempfile.TemporaryDirectory(prefix="brightpath-completion-test-")
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name).resolve()
        runtime.initialize(self.directory)
        self.value = graph.build()
        self.binding = runtime.binding(self.value)
        self.attempts = {"GRAPH-PROJECTION": "fixture-projection", "GRAPH-RUNTIME": "fixture-runtime"}
        self.test_id = "scripts.masterpiece.test_graph_completion.CompletionTests.test_current_review_admits_only_named_task"
        self.executed = sorted({"scripts.masterpiece." + case for cases in completion.HANDLERS["GRAPH-COMPLETION"] for case in cases})
        self.current = (self.binding, self.attempts, self.executed)
        self.checks = patch.object(completion, "context", return_value=self.current).start()
        self.fixed = patch.object(bootstrap, "observe", return_value={"state": "CURRENT_ENGINEERING_EVIDENCE", "id": "GRAPH-TASKS", "review_sha256": "fixture-review"}).start()
        self.scope_rows = [{"id": "fixture-scope", "request_sha256": "fixture-request", "review_sha256": "fixture-review", "closure_sha256": "fixture-closure", "handoff": "fixture-origin", "application": "MATCHES_PROPOSAL", "purpose": "IMPLEMENTATION", "reconciliations": []}]
        # The synthetic fixture now exercises the candidate's shared private
        # evaluator.  Public history remains independently tested below.
        self.history = patch.object(
            completion, "_history_from_inputs",
            side_effect=lambda value, task, inputs, *, installation=None: (
                copy.deepcopy(self.scope_rows), copy.deepcopy(inputs[0]))).start()
        self.addCleanup(patch.stopall)
        self.assign("GRAPH-COMPLETION")

    def assign(self, node):
        selected = {"action": "REVIEW_OR_DECOMPOSE", "node": node, "graph_sha256": graph.digest(self.value),
                    "source_binding": self.binding, "implementation_approval": False, "completion_authority": False}
        with patch.object(controller, "next_work", return_value=selected):
            self.active = handoffs.assign(self.directory, "codex-main", expected_graph=graph.digest(self.value))["active"]

    def prepare(self, task="GRAPH-COMPLETION", seq=0, retry=False, reviewer="separate-reviewer"):
        return completion.prepare(self.directory, "codex-main", reviewer, self.active["id"], seq, task, retry=retry)

    def response(self, prepared):
        request = prepared["request"]
        return {"request_id": request["id"], "request_sha256": prepared["request_sha256"],
                "reviewer": request["reviewer"], "binding": request["binding"],
                "criteria": [{"id": key, "boundary": "Synthetic criterion boundary", "evidence": "Synthetic protocol fixture only",
                              "falsifier": "Missing typed artifacts must refuse", "tests": request["tests"][key], "scopes": ["fixture-scope"]} for key in request["criteria"]],
                "findings": [], "in_scope_limitations": [], "exclusions": completion.EXCLUSIONS}

    def submit(self, prepared, response=None, sha=None):
        raw = json.dumps(response or self.response(prepared)).encode()
        path = self.directory / "completion-review.json"
        path.write_bytes(raw)
        return completion.record_review(self.directory, prepared["request"]["id"], prepared["request_sha256"], sha or hashlib.sha256(raw).hexdigest(), path)

    def state(self, task="GRAPH-COMPLETION"):
        return next(item for item in completion.observe(self.directory)["tasks"] if item["id"] == task)

    def release(self, seq=0):
        handoffs.append(self.directory, self.active["id"], "codex-main", seq, "RELEASED", {"reason": "Explicit fixture handoff"})

    def checkpoint(self, seq=0, findings=None):
        handoffs.append(self.directory, self.active["id"], "codex-main", seq, "CHECKPOINT", {"summary": "Fixture checkpoint", "next_action": "Review next evidence", "findings": findings or []})

    def test_current_review_admits_only_named_task(self):
        result = self.submit(self.prepare())
        self.assertEqual(self.state()["state"], "CURRENT_ENGINEERING_COMPLETION")
        self.assertIn("GRAPH-COMPLETION", result["available"])
        self.assertNotIn("GRAPH-SETUP", result["available"])
        self.assertNotIn("D1", result["available"])
        self.assertFalse(result["implementation_authority"])
        self.assertFalse(result["product_complete"])

    def test_self_completion_does_not_require_its_own_receipt(self):
        prepared = self.prepare()
        self.assertNotIn("GRAPH-COMPLETION", prepared["request"]["prerequisites"])
        self.assertIn("GRAPH-TASKS", prepared["request"]["prerequisites"])
        self.assertEqual(self.state()["state"], "REVIEW_PENDING")

    def test_missing_fixed_prerequisite_never_admits_completion(self):
        self.fixed.return_value = {"state": "NOT_ADMITTED"}
        with self.assertRaisesRegex(graph.GraphError, "prerequisites"):
            self.prepare()

    def test_pending_request_is_reused_without_new_nonce(self):
        first, second = self.prepare(), self.prepare()
        self.assertEqual(first["request"], second["request"])
        self.assertTrue(second["reused"])

    def test_self_review_bad_sequence_and_unknown_target_refuse(self):
        for kwargs in ({"reviewer": "codex-main"}, {"seq": True}, {"seq": 1}, {"task": "D1"}, {"task": "GRAPH-TASKS"}):
            with self.assertRaises(graph.GraphError):
                self.prepare(**kwargs)

    def test_missing_typed_test_or_scope_evidence_refuses_prose(self):
        prepared = self.prepare()
        for field in ("tests", "scopes"):
            for value in ([], ["unexecuted"], [self.test_id, self.test_id]):
                response = self.response(prepared)
                response["criteria"][0][field] = value
                with self.assertRaisesRegex(graph.GraphError, "test/scope evidence"):
                    self.submit(prepared, response)

    def test_changed_criterion_order_identity_or_authority_refuses(self):
        prepared = self.prepare()
        for field in ("request_id", "request_sha256", "reviewer", "binding", "exclusions"):
            response = self.response(prepared)
            response[field] = "changed"
            with self.assertRaises(graph.GraphError):
                self.submit(prepared, response)
        response = self.response(prepared)
        response["criteria"].reverse()
        with self.assertRaisesRegex(graph.GraphError, "criterion"):
            self.submit(prepared, response)

    def test_empty_assessment_and_extra_pass_flag_refuse(self):
        prepared = self.prepare()
        response = self.response(prepared)
        response["criteria"][0]["evidence"] = " "
        with self.assertRaises(graph.GraphError):
            self.submit(prepared, response)
        with self.assertRaisesRegex(graph.GraphError, "review fields"):
            self.submit(prepared, {**self.response(prepared), "PASS": True})

    def test_pinned_artifact_hash_is_required(self):
        with self.assertRaisesRegex(graph.GraphError, "hash"):
            self.submit(self.prepare(), sha="substituted")

    def test_rejected_latest_never_falls_back_to_old_acceptance(self):
        self.submit(self.prepare())
        later = self.prepare(retry=True)
        self.assertEqual(self.state()["state"], "REVIEW_PENDING")
        response = self.response(later)
        response["findings"] = ["A real in-scope objection"]
        self.submit(later, response)
        self.assertEqual(self.state()["state"], "REVIEW_REJECTED")
        with runtime.connect(self.directory) as db:
            self.assertEqual(len(completion.rows(db)), 2)

    def test_old_response_and_implicit_retry_refuse(self):
        first = self.prepare()
        self.prepare(retry=True)
        with self.assertRaisesRegex(graph.GraphError, "replaced"):
            self.submit(first)
        latest = self.prepare()
        self.submit(latest)
        with self.assertRaisesRegex(graph.GraphError, "explicit retry"):
            self.prepare()

    def test_lost_response_duplicate_import_does_not_rewrite_review(self):
        prepared = self.prepare()
        self.submit(prepared)
        with self.assertRaisesRegex(graph.GraphError, "already answered"):
            self.submit(prepared)
        self.assertEqual(self.state()["state"], "CURRENT_ENGINEERING_COMPLETION")

    def test_changed_source_or_attempt_revokes_review(self):
        self.submit(self.prepare())
        for current in (("changed-binding", self.attempts, self.executed), (self.binding, {**self.attempts, "GRAPH-PROJECTION": "new-attempt"}, self.executed)):
            self.checks.return_value = current
            self.assertEqual(self.state()["state"], "NOT_ADMITTED")

    def test_changed_implementation_history_revokes_review(self):
        self.submit(self.prepare())
        self.scope_rows[0]["closure_sha256"] = "changed-closure"
        self.assertEqual(self.state()["state"], "NOT_ADMITTED")

    def test_changed_recovery_history_refuses_pending_import(self):
        requested = self.prepare()
        original = copy.deepcopy(requested['request']['scopes'])
        self.scope_rows[0]['reconciliations'] = [{'restoration_scope': 'fixture-new-restoration'}]
        with self.assertRaisesRegex(graph.GraphError, 'current prerequisites/evidence'):
            self.submit(requested)
        with runtime.connect(self.directory) as db:
            retained = completion.rows(db)[-1]
        self.assertIsNone(retained['response'])
        self.assertEqual(graph.strict_json(retained['request'])['scopes'], original)

    def test_legacy_review_is_historical_only_never_current_admission(self):
        from scripts.masterpiece import graph_dashboard
        prepared = self.prepare()
        legacy = copy.deepcopy(prepared['request'])
        for scope in legacy['scopes']:
            del scope['purpose']
            del scope['reconciliations']
        sha = graph.digest(legacy)
        response = self.response({'request': legacy, 'request_sha256': sha})
        raw = json.dumps(response)
        row = {'id': legacy['id'], 'task': legacy['task'], 'request': json.dumps(legacy), 'request_sha': sha,
               'response': raw, 'response_sha': hashlib.sha256(raw.encode()).hexdigest()}
        self.assertEqual(graph_dashboard.review_history_row(row, 'Task completion')['recorded_decision'],
                         'POSITIVE_REVIEW_RECORDED')
        for bad_scopes in ([{**legacy['scopes'][0], 'purpose': 'IMPLEMENTATION'}],
                           [{**legacy['scopes'][0], 'id': 'distinct-legacy-scope'}, prepared['request']['scopes'][0]]):
            with self.subTest(scopes=bad_scopes), self.assertRaisesRegex(graph.GraphError, 'test/scope evidence'):
                completion.validate_response(response, {**legacy, 'scopes': bad_scopes}, sha)
        with self.assertRaisesRegex(graph.GraphError, 'test/scope evidence'):
            completion.validate_response(response, legacy, sha, current=True)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('UPDATE graph_completion SET request=?,request_sha=? WHERE id=?',
                       (row['request'], sha, row['id']))
        # Even a protocol fixture supplying exact legacy history may not bypass
        # explicit current validation at import or replay.
        self.scope_rows = copy.deepcopy(legacy['scopes'])
        with self.assertRaisesRegex(graph.GraphError, 'test/scope evidence'):
            self.submit({'request': legacy, 'request_sha256': sha}, response=response)
        with runtime.connect(self.directory, writable=True) as db:
            self.assertIsNone(completion.rows(db)[-1]['response'])
            db.execute('UPDATE graph_completion SET response=?,response_sha=? WHERE id=?',
                       (row['response'], row['response_sha'], row['id']))
        state = self.state()
        self.assertEqual(state['state'], 'NOT_ADMITTED')
        self.assertIn('test/scope evidence', state['reason'])
        with runtime.connect(self.directory) as db:
            retained = completion.rows(db)[-1]
        self.assertEqual(retained, row)
        self.assertEqual(graph_dashboard.review_history_row(retained, 'Task completion')['recorded_decision'],
                         'POSITIVE_REVIEW_RECORDED')

    def test_terminal_reconciliation_change_revokes_completion(self):
        self.submit(self.prepare())
        calls = 0

        def changed_link_during_terminal_replay(*args, **kwargs):
            nonlocal calls
            calls += 1
            if calls == 2:
                self.scope_rows[0]['reconciliations'] = [{'restoration_scope': 'fixture-changed-link'}]
            return self.current

        self.checks.side_effect = changed_link_during_terminal_replay
        result = completion.observe(self.directory)
        self.assertEqual(calls, 2)
        self.assertNotIn('GRAPH-COMPLETION', result['available'])
        selected = next(item for item in result['tasks'] if item['id'] == 'GRAPH-COMPLETION')
        self.assertEqual(selected['state'], 'NOT_ADMITTED')
        self.assertIn('changed during observation', selected['reason'])

    def assert_late_checkpoint_revokes(self, replay):
        self.submit(self.prepare())
        calls = 0
        original = replay.return_value

        def checkpoint_on_terminal_replay(*args, **kwargs):
            nonlocal calls
            calls += 1
            if calls == 2:
                self.checkpoint()
            return original

        replay.side_effect = checkpoint_on_terminal_replay
        result = completion.observe(self.directory)
        self.assertEqual(calls, 2)
        with runtime.connect(self.directory) as db:
            self.assertEqual(handoffs.current_record(db)["seq"], 1)
        self.assertNotIn("GRAPH-COMPLETION", result["available"])
        selected = next(item for item in result["tasks"] if item["id"] == "GRAPH-COMPLETION")
        self.assertEqual(selected["state"], "NOT_ADMITTED")
        self.assertIn("changed during observation", selected["reason"])

    def test_late_context_checkpoint_revokes_observation(self):
        self.assert_late_checkpoint_revokes(self.checks)

    def test_late_bootstrap_checkpoint_revokes_observation(self):
        self.assert_late_checkpoint_revokes(self.fixed)

    def test_terminal_source_checkpoint_revokes_observation(self):
        self.submit(self.prepare())
        binding = runtime.binding

        def checkpoint_during_binding(value):
            current = binding(value)
            self.checkpoint()
            return current

        with patch.object(runtime, "binding", side_effect=checkpoint_during_binding):
            result = completion.observe(self.directory)
        with runtime.connect(self.directory) as db:
            self.assertEqual(handoffs.current_record(db)["seq"], 1)
        self.assertNotIn("GRAPH-COMPLETION", result["available"])
        selected = next(item for item in result["tasks"] if item["id"] == "GRAPH-COMPLETION")
        self.assertEqual(selected["state"], "NOT_ADMITTED")
        self.assertIn("changed during observation", selected["reason"])

    def test_new_origin_checkpoint_revokes_but_explicit_release_preserves(self):
        self.submit(self.prepare())
        self.checkpoint()
        self.assertEqual(self.state()["state"], "NOT_ADMITTED")
        self.submit(self.prepare(seq=1, retry=True))
        self.release(seq=1)
        self.assertEqual(self.state()["state"], "CURRENT_ENGINEERING_COMPLETION")

    def test_descendant_can_renew_predecessor_without_own_prerequisites(self):
        self.submit(self.prepare())
        self.release()
        self.assign("GRAPH-INTEGRATION")
        successor = self.active["id"]
        self.checks.return_value = (self.binding, {**self.attempts, "GRAPH-PROJECTION": "new-attempt"}, self.executed)
        renewed = self.prepare(retry=True)
        self.assertEqual(renewed["request"]["handoff"], successor)
        self.submit(renewed)
        self.assertEqual(self.state()["state"], "CURRENT_ENGINEERING_COMPLETION")
        with runtime.connect(self.directory) as db:
            self.assertEqual(handoffs.current_record(db)["id"], successor)

    def test_sibling_cannot_borrow_renewal_authority(self):
        self.release()
        self.assign("GRAPH-ADMISSION")
        with self.assertRaisesRegex(graph.GraphError, "descendant"):
            self.prepare()

    def test_unrelated_descendant_checkpoint_preserves_origin_review(self):
        self.submit(self.prepare())
        self.release()
        self.assign("GRAPH-INTEGRATION")
        self.checkpoint()
        self.assertEqual(self.state()["state"], "CURRENT_ENGINEERING_COMPLETION")

    def test_new_successor_finding_revokes_predecessor(self):
        self.submit(self.prepare())
        self.release()
        self.assign("GRAPH-INTEGRATION")
        self.checkpoint(findings=[{"id": "NEW-CONTRARY-EVIDENCE", "clause": "INV-VERIFY-052", "detail": "Completion missed an adverse case"}])
        self.assertEqual(self.state()["state"], "NOT_ADMITTED")

    def test_missing_registered_handler_cannot_complete_future_task(self):
        with self.assertRaisesRegex(graph.GraphError, "executed tests"):
            completion.task_tests("GRAPH-EXECUTION", [self.test_id])

    def test_one_arbitrary_passing_case_cannot_cover_every_criterion(self):
        prepared = self.prepare()
        response = self.response(prepared)
        for criterion in response["criteria"]:
            criterion["tests"] = [self.test_id]
        with self.assertRaisesRegex(graph.GraphError, "exact executed"):
            self.submit(prepared, response)

    def test_missing_fixed_case_refuses_even_when_other_module_cases_pass(self):
        self.checks.return_value = (self.binding, self.attempts, self.executed[:-1])
        with self.assertRaisesRegex(graph.GraphError, "executed tests"):
            self.prepare()

    def test_missing_applied_scope_refuses_preparation(self):
        self.history.side_effect = graph.GraphError("completion requires retained applied implementation evidence")
        with self.assertRaisesRegex(graph.GraphError, "applied implementation"):
            self.prepare()

    def test_changed_prerequisite_receipt_revokes_completion(self):
        self.submit(self.prepare())
        self.fixed.return_value = {**self.fixed.return_value, "review_sha256": "new-independent-review"}
        self.assertEqual(self.state()["state"], "NOT_ADMITTED")

    def test_read_only_observation_never_changes_database(self):
        self.submit(self.prepare())
        path = self.directory / "attempts.sqlite3"
        before = path.read_bytes()
        completion.observe(self.directory)
        self.assertEqual(path.read_bytes(), before)

    def test_corrupt_retained_request_or_response_is_not_admitted(self):
        prepared = self.prepare()
        self.submit(prepared)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("UPDATE graph_completion SET response_sha='tampered'")
        with self.assertRaisesRegex(graph.GraphError, "response changed"):
            completion.observe(self.directory)

    def select(self):
        local = {"binding": self.binding, "live_process_attempts": [], "checks": [
            {"id": key, "state": "VERIFIED_LOCAL_CHECK", "attempt": identifier} for key, identifier in self.checks.return_value[1].items()]}
        observe_completion = completion.observe

        def after_dashboard_fixture(*args, **kwargs):
            # These tests exercise C -> A after the higher-priority dashboard.
            # Retain real C replay; only D availability is synthetic, never real evidence.
            result = observe_completion(*args, **kwargs)
            result["available"]["GRAPH-DASHBOARD"] = "fixture-only"
            result["tasks"] = [item for item in result["tasks"] if item["id"] != "GRAPH-DASHBOARD"] + [
                {"id": "GRAPH-DASHBOARD", "state": "CURRENT_ENGINEERING_COMPLETION", "review_sha256": "fixture-only"}]
            return result

        with patch.object(runtime, "observe", return_value=local), \
             patch.object(completion, "observe", side_effect=after_dashboard_fixture):
            return controller.next_work(self.directory)

    def test_controller_requires_release_then_selects_successor(self):
        self.submit(self.prepare())
        selected = self.select()
        self.assertEqual(selected["action"], "RELEASE_EVIDENCED_HANDOFF")
        self.assertEqual(selected["node"], "GRAPH-COMPLETION")
        self.assertFalse(selected["automatic_release"])
        self.release()
        selected = self.select()
        self.assertEqual(selected["action"], "REVIEW_OR_DECOMPOSE")
        self.assertEqual(selected["node"], "GRAPH-ADMISSION")
        self.assertFalse(selected["implementation_approval"])

    def test_controller_returns_to_stale_completion_before_successor(self):
        self.submit(self.prepare())
        self.release()
        self.checks.return_value = (self.binding, {**self.attempts, "GRAPH-PROJECTION": "new-attempt"}, self.executed)
        selected = self.select()
        self.assertEqual(selected["node"], "GRAPH-COMPLETION")
        self.assertEqual(selected["action"], "REVIEW_OR_DECOMPOSE")

    def dashboard_fixture(self):
        self.release()
        self.assign('GRAPH-DASHBOARD')
        self.executed = sorted({'scripts.masterpiece.' + case
                                for cases in completion.HANDLERS['GRAPH-DASHBOARD'] for case in cases})
        self.checks.return_value = (self.binding, self.attempts, self.executed)

    def select_dashboard_projection(self):
        # Actual completion replay with synthetic prerequisite/scope fixtures;
        # unlike C-specific select(), this must not inject dashboard availability.
        local = {'binding': self.binding, 'live_process_attempts': [], 'checks': [
            {'id': key, 'state': 'VERIFIED_LOCAL_CHECK', 'attempt': identifier}
            for key, identifier in self.checks.return_value[1].items()]}
        with patch.object(runtime, 'observe', return_value=local):
            return controller.next_work(self.directory)

    def test_dashboard_fixed_handler_requires_each_case(self):
        required_executor_cases = {
            'test_graph_execution.ExecutionTests.' + name for name in (
                'test_scope_inventory_once_per_snapshot_and_public_observer_is_independent',
                'test_scope_inventory_is_lazy_and_base_validation_stays_first',
                'test_scope_inventory_rejects_unrelated_corruption_and_each_base_mismatch',
                'test_scope_inventory_preserves_first_match_and_rejected_review',
                'test_scope_inventory_concurrent_change_is_visible_on_next_snapshot',
                'test_scope_inventory_joined_history_keeps_recovery_validation_independent',
                'test_recovery_validation_once_per_record_snapshot_not_per_join',
                'test_recovery_snapshot_preserves_mapping_refusals_and_exact_first_row',
                'test_records_owns_only_its_implicit_snapshot_and_validates_legacy_lazily',
                'test_records_snapshot_exception_releases_only_owned_transaction',
                'test_records_snapshot_concurrent_commit_is_seen_only_next_invocation',
            )
        }
        self.assertTrue(required_executor_cases <= set(completion.HANDLERS['GRAPH-DASHBOARD'][2]))
        required_snapshot_cases = {'test_graph_dashboard.RecoverySnapshotBoundaryTests.' + name for name in (
            'test_initial_and_terminal_generation_validation',
            'test_standalone_admission_validates_once',
            'test_legacy_mapping_absence_remains_supported',
            'test_missing_or_orphan_or_unknown_mapping_refuses',
            'test_duplicate_mapping_preserves_first_row_behavior',
            'test_attempt_commit_during_artifact_validation_refuses_and_next_call_sees_it',
            'test_mapping_corruption_during_artifact_validation_refuses',
            'test_corrupt_artifact_cannot_earn_pass',
            'test_artifact_mutation_inside_terminal_history_replay_refuses',
            'test_running_and_failed_states_are_preserved',
            'test_process_appearing_during_terminal_replay_refuses',
            'test_fifo_substitution_at_terminal_open_is_nonblocking_and_refused',
            'test_discovery_drift_cannot_earn_pass',
            'test_live_group_cannot_earn_pass',
        )}
        self.assertTrue(required_snapshot_cases <= set(completion.HANDLERS['GRAPH-DASHBOARD'][2]))
        required_observer_cases = {
            'test_engineering_graph_runtime.RuntimeTests.test_observer_releases_writer_lease_before_projection',
            'test_engineering_graph_runtime.ReportTests.test_runtime_report_requires_live_viewer_coexistence_receipt',
            'test_graph_dashboard.DashboardTests.test_overview_releases_writer_lease_before_projection',
        }
        self.assertTrue(required_observer_cases <= set(completion.HANDLERS['GRAPH-DASHBOARD'][2]))
        self.dashboard_fixture()
        for removed in self.executed:
            with self.subTest(removed=removed), self.assertRaisesRegex(graph.GraphError, 'executed tests'):
                completion.task_tests('GRAPH-DASHBOARD', [item for item in self.executed if item != removed])

    def test_dashboard_completion_requires_explicit_release_to_c(self):
        self.dashboard_fixture()
        self.submit(self.prepare(task='GRAPH-DASHBOARD'))
        self.assertEqual(self.state('GRAPH-DASHBOARD')['state'], 'CURRENT_ENGINEERING_COMPLETION')
        selected = self.select_dashboard_projection()
        self.assertEqual(selected['action'], 'RELEASE_EVIDENCED_HANDOFF')
        self.assertEqual(selected['node'], 'GRAPH-DASHBOARD')
        self.assertFalse(selected['automatic_release'])
        self.release()
        selected = self.select_dashboard_projection()
        self.assertEqual(selected['action'], 'REVIEW_OR_DECOMPOSE')
        self.assertEqual(selected['node'], 'GRAPH-COMPLETION')
        self.assertFalse(selected['implementation_approval'])
        self.assertFalse(selected['completion_authority'])

    def test_dashboard_stale_review_does_not_advance(self):
        self.dashboard_fixture()
        self.submit(self.prepare(task='GRAPH-DASHBOARD'))
        self.release()
        self.checks.return_value = (self.binding, {**self.attempts, 'GRAPH-PROJECTION': 'replacement-attempt'}, self.executed)
        self.assertEqual(self.state('GRAPH-DASHBOARD')['state'], 'NOT_ADMITTED')
        self.assertEqual(self.select_dashboard_projection()['node'], 'GRAPH-DASHBOARD')

    def test_dashboard_rejected_review_does_not_advance(self):
        self.dashboard_fixture()
        request = self.prepare(task='GRAPH-DASHBOARD')
        response = self.response(request)
        response['findings'] = ['Fixture: missing actual browser evidence']
        self.submit(request, response)
        self.release()
        self.assertEqual(self.state('GRAPH-DASHBOARD')['state'], 'REVIEW_REJECTED')
        self.assertEqual(self.select_dashboard_projection()['node'], 'GRAPH-DASHBOARD')

    def test_dashboard_has_no_self_prerequisite_or_bootstrap_extension(self):
        self.dashboard_fixture()
        request = self.prepare(task='GRAPH-DASHBOARD')['request']
        self.assertNotIn('GRAPH-DASHBOARD', request['prerequisites'])
        self.assertIn('GRAPH-TASKS', request['prerequisites'])
        self.assertEqual(bootstrap.TASK, 'GRAPH-TASKS')
        self.assertEqual(request['criteria'], ['GE-DASHBOARD-001', 'GE-DASHBOARD-002', 'GE-DASHBOARD-003', 'GE-DASHBOARD-004'])


class CompletionSnapshotTests(unittest.TestCase):
    """Small snapshot fixtures for incremental shared-history capture.

    These tests deliberately stub the validated input bundle and private
    evaluator.  The real recovery/history semantics remain covered by
    CompletionRecoveryTests below; this class proves only snapshot ownership,
    laziness, retry and isolation boundaries.
    """

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="brightpath-completion-snapshot-test-")
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name).resolve()
        runtime.initialize(self.directory)
        self.value = graph.build()
        self.inputs = ([{"id": "finding-1"}], {"scope-root": []}, [{"id": "scope-1"}])
        self.handlers = {"GRAPH-ADMISSION": [], "GRAPH-COMPLETION": []}
        # Real byte/hash parsing with explicitly synthetic reviewer authority.
        # This fixture is not a complete approved change capsule.
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('CREATE TABLE graph_scopes (id TEXT PRIMARY KEY, request TEXT, request_sha TEXT, response TEXT, response_sha TEXT, closure TEXT, closure_sha TEXT)')
            for task in self.handlers:
                request = json.dumps({'id': task, 'exclusions': scopes.policy.EXCLUSIONS,
                                      'proposal': {'task': task, 'handoff': 'synthetic-owner'}})
                response = '{}'
                closure = json.dumps({'application': {'state': 'MATCHES_PROPOSAL'}})
                db.execute('INSERT INTO graph_scopes VALUES (?,?,?,?,?,?,?)',
                           (task, request, hashlib.sha256(request.encode()).hexdigest(),
                            response, hashlib.sha256(response.encode()).hexdigest(),
                            closure, hashlib.sha256(closure.encode()).hexdigest()))

    def snapshot(self):
        with patch.object(completion, "HANDLERS", self.handlers):
            return completion.snapshot(self.directory, self.value)

    def test_snapshot_shared_inputs_once_and_independent_task_outputs(self):
        with patch.object(completion, '_history_inputs', wraps=completion._history_inputs) as capture, \
                patch.object(completion.scope_policy, 'review', return_value=True), \
                patch.object(bootstrap, 'finding_inventory', side_effect=lambda db: [{'id': 'finding-1'}]):
            retained, histories, heads = self.snapshot()
        self.assertEqual(capture.call_count, 1)
        self.assertEqual(histories['GRAPH-ADMISSION'][0][0]['id'], 'GRAPH-ADMISSION')
        self.assertEqual(histories['GRAPH-COMPLETION'][0][0]['id'], 'GRAPH-COMPLETION')
        histories['GRAPH-ADMISSION'][1][0]['id'] = 'changed output'
        self.assertEqual(histories['GRAPH-COMPLETION'][1], [{'id': 'finding-1'}])
        self.assertEqual(heads, {})
        self.assertEqual(retained, [])

    def test_snapshot_bundle_has_one_direct_finding_recovery_and_two_scope_reads(self):
        # Both tasks return real derived histories; only reviewer authority is
        # synthetic. This public-boundary test also runs against original code.
        with patch.object(bootstrap, "finding_inventory", wraps=bootstrap.finding_inventory) as findings, \
                patch.object(repairs, "recovery_links", wraps=repairs.recovery_links) as recoveries, \
                patch.object(scopes, "rows", wraps=scopes.rows) as scope_rows, \
                patch.object(completion.scope_policy, 'review', return_value=True):
            _, histories, _ = self.snapshot()
        self.assertTrue(all(histories[task][0] for task in self.handlers))
        self.assertEqual(findings.call_count, 1)
        self.assertEqual(recoveries.call_count, 1)
        self.assertEqual(scope_rows.call_count, 2)

    def test_repeated_snapshot_and_public_history_are_fresh(self):
        with patch.object(completion, "_history_inputs", return_value=copy.deepcopy(self.inputs)) as capture, \
                patch.object(completion, "_history_from_inputs", return_value=([], [])):
            self.snapshot()
            self.snapshot()
        self.assertEqual(capture.call_count, 2)

    def test_scope_requests_are_indexed_once_then_parsed_only_for_their_target(self):
        # This measures routing, not reviewer authority or raw-row validation.
        with runtime.connect(self.directory) as db:
            inventory = scopes.rows(db)
            requests = {row['request'] for row in inventory}
            parsed = []
            original = graph.strict_json
            def parse(raw):
                if isinstance(raw, str) and raw in requests:
                    parsed.append(raw)
                return original(raw)
            with patch.object(scopes, 'rows', return_value=inventory), \
                    patch.object(repairs, 'recovery_links', return_value={}), \
                    patch.object(bootstrap, 'finding_inventory', return_value=[]), \
                    patch.object(graph, 'strict_json', side_effect=parse), \
                    patch.object(completion.scope_policy, 'review', return_value=True):
                inputs = completion._history_inputs(db)
                self.assertEqual(len(parsed), len(inventory))
                parsed.clear()
                for task in self.handlers:
                    history, _ = completion._history_from_inputs(self.value, task, inputs)
                    self.assertEqual([item['id'] for item in history], [task])
                self.assertEqual(len(parsed), len(inventory))
                # A new capture must parse fresh bytes, never reuse the index.
                parsed.clear()
                second = completion._history_inputs(db)
                self.assertEqual(len(parsed), len(inventory))
                self.assertIsNot(second[2], inputs[2])

    def test_scope_index_cannot_reassign_a_receipt_to_another_target(self):
        with runtime.connect(self.directory) as db:
            inputs = completion._history_inputs(db)
        inputs[2]['GRAPH-ADMISSION'] = inputs[2]['GRAPH-COMPLETION']
        with self.assertRaisesRegex(graph.GraphError, 'scope routing'):
            completion._history_from_inputs(self.value, 'GRAPH-ADMISSION', inputs)

    def test_scope_index_refuses_malformed_task_before_publishing_bundle(self):
        # Hash-matched malformed historical rows remain adverse evidence, not
        # an absent task, an unhashable-key crash, or an accepted sibling.
        for malformed in (None, [], {}, False, ''):
            with self.subTest(task=malformed), runtime.connect(self.directory, writable=True) as db:
                db.execute('SAVEPOINT malformed_task')
                try:
                    row = dict(db.execute("SELECT * FROM graph_scopes WHERE id='GRAPH-ADMISSION'").fetchone())
                    request = graph.strict_json(row['request'])
                    request['proposal']['task'] = malformed
                    raw = json.dumps(request)
                    db.execute('UPDATE graph_scopes SET request=?,request_sha=? WHERE id=?',
                               (raw, hashlib.sha256(raw.encode()).hexdigest(), row['id']))
                    with self.assertRaisesRegex(graph.GraphError, 'invalid task routing'):
                        completion._history_inputs(db)
                finally:
                    db.execute('ROLLBACK TO malformed_task')
                    db.execute('RELEASE malformed_task')

    def test_public_history_reads_fresh_inputs_independently(self):
        with patch.object(completion, '_history_inputs', wraps=completion._history_inputs) as capture, \
                patch.object(completion.scope_policy, 'review', return_value=True):
            self.snapshot()
            with runtime.connect(self.directory) as db:
                before = db.in_transaction
                first = completion.history(db, self.value, 'GRAPH-ADMISSION')
                second = completion.history(db, self.value, 'GRAPH-ADMISSION')
                self.assertEqual(db.in_transaction, before)
            self.assertEqual(capture.call_count, 3)
        self.assertTrue(first[0])
        self.assertEqual(first, second)

    def test_shared_graph_error_retries_on_next_task_but_task_error_keeps_bundle(self):
        successful = ([{'id': 'successful-sibling'}], [{'id': 'retained-finding'}])
        shared = [graph.GraphError("transient shared input"), copy.deepcopy(self.inputs)]
        with patch.object(completion, "_history_inputs", side_effect=shared) as capture, \
                patch.object(completion, "_history_from_inputs", return_value=successful) as evaluate:
            _, histories, _ = self.snapshot()
        self.assertEqual(capture.call_count, 2)
        self.assertEqual(evaluate.call_count, 1)
        self.assertIsNone(histories["GRAPH-ADMISSION"])
        self.assertEqual(histories["GRAPH-COMPLETION"], successful)

        with patch.object(completion, "_history_inputs", return_value=copy.deepcopy(self.inputs)) as capture, \
                patch.object(completion, "_history_from_inputs",
                             side_effect=[graph.GraphError("task history invalid"), successful]) as evaluate:
            _, histories, _ = self.snapshot()
        self.assertEqual(capture.call_count, 1)
        self.assertEqual(evaluate.call_count, 2)
        self.assertIsNone(histories["GRAPH-ADMISSION"])
        self.assertEqual(histories["GRAPH-COMPLETION"], successful)

    def test_empty_handlers_is_lazy(self):
        with patch.object(completion, "HANDLERS", {}), \
                patch.object(completion, "_history_inputs", side_effect=AssertionError("must stay lazy")) as capture:
            retained, histories, heads = completion.snapshot(self.directory, self.value)
        self.assertEqual((retained, histories, heads), ([], {}, {}))
        capture.assert_not_called()

    def test_concurrent_commit_is_seen_by_next_snapshot(self):
        # Primitive SQLite snapshot fixture only: storage admission is explicitly
        # doubled. Real admitted-WAL migration/concurrency is covered separately.
        with runtime.storage_connection(self.directory, writable=True) as db:
            self.assertEqual(db.execute('PRAGMA journal_mode=WAL').fetchone()[0], 'wal')
        original = bootstrap.finding_inventory
        captures = []
        def capture_then_commit(db):
            inputs = original(db)
            # Pin the read snapshot before a writer commits, while recovery and
            # direct scope capture have not yet run. Without BEGIN those later
            # reads see a different version and the first-snapshot assertion fails.
            db.execute('SELECT closure FROM graph_scopes ORDER BY id').fetchall()
            captures.append(inputs)
            if len(captures) == 1:
                closure = json.dumps({'application': {'state': 'NOT_APPLIED'}})
                with runtime.storage_connection(self.directory, writable=True) as writer:
                    writer.execute('UPDATE graph_scopes SET closure=?,closure_sha=? WHERE id=?',
                                   (closure, hashlib.sha256(closure.encode()).hexdigest(), 'GRAPH-COMPLETION'))
            return inputs
        with patch.object(runtime, 'connect', runtime.storage_connection), \
                patch.object(bootstrap, 'finding_inventory', side_effect=capture_then_commit), \
                patch.object(completion.scope_policy, 'review', return_value=True):
            before = self.snapshot()[1]
            after = self.snapshot()[1]
        self.assertEqual(len(captures), 2)
        self.assertTrue(before['GRAPH-COMPLETION'][0])
        self.assertIsNone(after['GRAPH-COMPLETION'])
        self.assertEqual(before['GRAPH-ADMISSION'], after['GRAPH-ADMISSION'])

    def test_non_graph_input_error_propagates_and_connection_is_cleaned_up(self):
        connections = []
        def fail(db):
            connections.append(db)
            raise RuntimeError('unexpected fixture failure')
        with patch.object(completion, "_history_inputs", side_effect=fail):
            with self.assertRaisesRegex(RuntimeError, "unexpected fixture failure"):
                self.snapshot()
        self.assertEqual(len(connections), 1)
        with self.assertRaises(sqlite3.ProgrammingError):
            connections[0].execute('SELECT 1')

    def test_unrelated_corrupt_scope_refuses_history_without_fabricating_success(self):
        with patch.object(completion.scope_policy, 'review', return_value=True):
            self.assertTrue(self.snapshot()[1]['GRAPH-ADMISSION'][0])
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("UPDATE graph_scopes SET request=request || ' ' WHERE id=?", ('GRAPH-COMPLETION',))
        with patch.object(completion, 'HANDLERS', {'GRAPH-ADMISSION': []}):
            _, histories, _ = completion.snapshot(self.directory, self.value)
        self.assertIsNone(histories["GRAPH-ADMISSION"])
        with runtime.connect(self.directory) as db:
            with self.assertRaisesRegex(graph.GraphError, 'retained scope bytes changed'):
                completion.history(db, self.value, 'GRAPH-ADMISSION')


class CompletionRecoveryTests(unittest.TestCase):
    """Real Git/SQLite consumer history; authority/reviewer inputs remain fixtures."""

    def fixture(self):
        from scripts.masterpiece import test_graph_scopes
        case = test_graph_scopes.RepairScopeTests('test_partial_application_recovery_preserves_unrelated_changes')
        self.addCleanup(case.doCleanups)
        case.setUp()
        return case

    def history(self, case):
        with runtime.connect(case.directory) as db:
            return completion.history(db, case.value, 'GRAPH-ADMISSION')[0]

    def later(self, case):
        from scripts.masterpiece import test_graph_admission
        case.proposal = test_graph_admission.AdmissionProposalTests.prepare(case)
        requested = case.request()
        case.record(requested)
        (case.root / 'src/edit.txt').write_bytes(b'exact proposed delta\n')
        case.close(requested)
        return requested['request']['id']

    def inverse(self, case):
        origin = case.applied_origin()
        case.recovery_proposal(origin)
        inverse = case.request(recovery=case.recovery_input)
        case.record(inverse)
        case.apply_inverse()
        case.close(inverse)
        return origin['request']['id'], inverse['request']['id']

    def test_reconciled_diverged_history_preserves_original_and_later_work(self):
        case = self.fixture()
        case.test_partial_application_recovery_preserves_unrelated_changes()
        original = case.retained()
        later = self.later(case)
        history = self.history(case)
        self.assertEqual(completion.implementation_scopes(history), [later])
        self.assertEqual(history[0]['application'], 'DIVERGED')
        self.assertEqual(history[0]['closure_sha256'], original[0]['closure_sha'])
        self.assertEqual(history[0]['reconciliations'][0]['root'], original[0]['id'])
        self.assertEqual(history[0]['reconciliations'][0]['restoration_scope'], original[1]['id'])
        self.assertEqual(case.retained()[:len(original)], original)
        with patch('scripts.masterpiece.graph_workspace.snapshot', side_effect=AssertionError('historical replay consulted current workspace')):
            self.assertEqual(self.history(case), history)

    def test_partial_inverse_chain_only_reconciles_its_exact_records(self):
        case = self.fixture()
        case.test_partial_recovery_continuation_preserves_root_and_duplicate_close()
        original = case.retained()
        later = self.later(case)
        history = self.history(case)
        self.assertEqual(completion.implementation_scopes(history), [later])
        chain = history[0]['reconciliations'][0]
        self.assertEqual(chain['root'], original[0]['id'])
        self.assertEqual(chain['restoration_scope'], original[2]['id'])
        self.assertEqual([item['scope'] for item in chain['chain']], [original[2]['id'], original[1]['id']])
        for item, retained in zip(history[:3], original):
            self.assertEqual(item['reconciliations'], [chain])
            self.assertEqual(item['closure_sha256'], retained['closure_sha'])
        self.assertEqual(case.retained()[:len(original)], original)
        # Reordering intact raw records must not rewrite their causal history.
        with runtime.connect(case.directory) as db:
            position = db.execute('SELECT rowid FROM graph_scopes WHERE id=?', (original[0]['id'],)).fetchone()[0]
            moved = db.execute('SELECT MAX(rowid)+1 FROM graph_scopes').fetchone()[0]
        try:
            with runtime.connect(case.directory, writable=True) as db:
                db.execute('UPDATE graph_scopes SET rowid=? WHERE id=?', (moved, original[0]['id']))
            with self.assertRaisesRegex(graph.GraphError, 'causal order'):
                self.history(case)
        finally:
            with runtime.connect(case.directory, writable=True) as db:
                db.execute('UPDATE graph_scopes SET rowid=? WHERE id=?', (position, original[0]['id']))
        self.assertEqual(self.history(case), history)
        # An unrelated applied scope with its own unresolved partial state is not
        # reconciled by the earlier root's validated link.
        row = case.retained()[-1]
        changed = graph.strict_json(row['closure'])
        changed['application']['state'] = 'PARTIALLY_APPLIED'
        raw = json.dumps(changed)
        with runtime.connect(case.directory, writable=True) as db:
            db.execute('UPDATE graph_scopes SET closure=?,closure_sha=? WHERE id=?',
                       (raw, hashlib.sha256(raw.encode()).hexdigest(), row['id']))
        with self.assertRaisesRegex(graph.GraphError, 'reconciled application history'):
            self.history(case)

    def test_inverse_and_restored_root_never_supply_criterion_implementation(self):
        case = self.fixture()
        origin, inverse = self.inverse(case)
        with self.assertRaisesRegex(graph.GraphError, 'implementation evidence'):
            self.history(case)
        later = self.later(case)
        history = self.history(case)
        self.assertEqual(completion.implementation_scopes(history), [later])
        criteria = completion.criteria('GRAPH-ADMISSION')
        request = {'id': 'fixture-request', 'reviewer': 'fixture-reviewer', 'binding': 'fixture-binding',
                   'criteria': criteria, 'tests': {key: ['fixture-test-' + key] for key in criteria}, 'scopes': history, 'exclusions': completion.EXCLUSIONS}
        response = {'request_id': request['id'], 'request_sha256': 'fixture-sha', 'reviewer': request['reviewer'],
                    'binding': request['binding'], 'exclusions': completion.EXCLUSIONS, 'findings': [], 'in_scope_limitations': [],
                    'criteria': [{'id': key, 'boundary': 'Fixture criterion', 'evidence': 'Fixture evidence',
                                  'falsifier': 'Restored work cannot satisfy this criterion',
                                  'tests': request['tests'][key], 'scopes': [later]} for key in criteria]}
        completion.validate_response(response, request, 'fixture-sha')
        for identifier in (origin, inverse):
            for index in range(4):
                for cited in ([identifier], [later, identifier]):
                    with self.subTest(scopes=cited, criterion=index):
                        changed = copy.deepcopy(response)
                        changed['criteria'][index]['scopes'] = cited
                        with self.assertRaisesRegex(graph.GraphError, 'test/scope evidence'):
                            completion.validate_response(changed, request, 'fixture-sha')
        for field in ('purpose', 'reconciliations'):
            missing = copy.deepcopy(next(item for item in history if item['id'] == later))
            del missing[field]
            self.assertEqual(completion.implementation_scopes([missing]), [])

    def test_missing_or_substituted_restoration_proof_refuses_consumer(self):
        case = self.fixture()
        self.inverse(case)
        self.later(case)
        accepted = self.history(case)
        row = case.retained()[1]
        original = graph.strict_json(row['closure'])
        missing, forged = copy.deepcopy(original), copy.deepcopy(original)
        del missing['restoration']
        forged['restoration']['recovery_sha256'] = '0' * 64
        for closure in (missing, forged):
            with self.subTest(closure=closure.get('restoration')):
                raw = json.dumps(closure)
                try:
                    with runtime.connect(case.directory, writable=True) as db:
                        db.execute('UPDATE graph_scopes SET closure=?,closure_sha=? WHERE id=?',
                                   (raw, hashlib.sha256(raw.encode()).hexdigest(), row['id']))
                    with self.assertRaisesRegex(graph.GraphError, 'restoration'):
                        self.history(case)
                finally:
                    with runtime.connect(case.directory, writable=True) as db:
                        db.execute('UPDATE graph_scopes SET closure=?,closure_sha=? WHERE id=?',
                                   (row['closure'], row['closure_sha'], row['id']))
                self.assertEqual(self.history(case), accepted)

    def test_recovery_of_failed_repair_does_not_restore_earlier_origin_success(self):
        case = self.fixture()
        case.test_existing_failed_repair_recovers_its_before_image_not_initial_root()
        history = self.history(case)
        rows = case.retained()
        # Restoring a repair's before-image reconciles that repair, not its own
        # predecessor. The predecessor remains merely applied, never completion.
        self.assertEqual(completion.implementation_scopes(history), [rows[0]['id']])
        self.assertEqual(history[0]['reconciliations'], [])
        self.assertEqual(history[1]['reconciliations'][0]['root'], rows[1]['id'])
        self.assertTrue(all(item['state'] == 'FAILED' for item in runtime.rows(case.directory)))


class CompletionInputBindingTests(unittest.TestCase):
    def test_declared_non_python_inputs_and_absence_are_bound(self):
        with tempfile.TemporaryDirectory(prefix="brightpath-completion-input-") as directory:
            root = Path(directory).resolve()
            (root / "scripts/masterpiece").mkdir(parents=True)
            (root / "AGENTS.md").write_text("fixture instructions")
            (root / "scripts/masterpiece/lifecycle-contract.json").write_text("{}")
            paths = ["scripts/ci-local-gates.sh", "CLAUDE.md", ".cursor/rules/brightpath-masterpiece.mdc"]
            value = {"schema_version": 1, "execution": "PLANNING_ONLY", "edges": [], "nodes": [
                {"id": "GRAPH-TOOL-PARITY", "kind": "task", "authority": "engineering", "priority": 1,
                 "gaps": [], "payload": {"write_paths": paths}}]}
            with patch.object(runtime, "ROOT", root):
                baseline = runtime.binding(value)
                for relative in paths:
                    with self.subTest(path=relative):
                        path = root / relative
                        path.parent.mkdir(parents=True, exist_ok=True)
                        path.write_text("original fixture")
                        present = runtime.binding(value)
                        self.assertNotEqual(present, baseline, "creation must invalidate old checks")
                        path.write_text("changed fixture")
                        self.assertNotEqual(runtime.binding(value), present, "changed bytes must invalidate old checks")
                        path.write_text("original fixture")
                        path.chmod(0o600)
                        self.assertNotEqual(runtime.binding(value), present, "changed mode must invalidate old checks")
                        path.unlink()
                        self.assertEqual(runtime.binding(value), baseline)


class ReadOnlyChapterTests(unittest.TestCase):
    """Real chapter adapters with explicitly synthetic check/owner prerequisites."""

    def setUp(self):
        from scripts.masterpiece.test_graph_admission import scope_declaration_fixture
        self.enterContext(scope_declaration_fixture())
        self.value = graph.build()
        self.nodes = graph.validate(self.value)[0]
        self.task = next(key for key, node in self.nodes.items()
                         if completion.product_tasks.is_reconciliation_task(node))
        # Deliberately synthetic readiness: the protocol must remain testable
        # when a future live chapter is correctly returned to CANDIDATE.
        allocation = self.nodes[self.task]['payload']
        for identifier in allocation['candidate_ids']:
            candidate = self.nodes[identifier]['payload']
            candidate['disposition'] = 'ACCEPTED'
            candidate['requirement'] = candidate.get('requirement') or {'id': 'synthetic-requirement'}
            candidate['acceptance_criteria'] = candidate.get('acceptance_criteria') or [{'id': 'synthetic-criterion'}]
        for identifier in allocation['requirement_ids']:
            self.nodes[identifier]['payload']['disposition'] = 'APPROVED_REQUIREMENT'
        self.enterContext(patch.object(graph, 'build', return_value=self.value))
        self.subject = completion.chapter_review.subject(self.value, self.task)

    def test_existing_chapter_needs_no_fabricated_mutation_but_other_tasks_do(self):
        inputs = ([], {}, {})
        self.assertEqual(completion._history_from_inputs(self.value, self.task, inputs), ([], []))
        for task in ('GRAPH-COMPLETION', completion.CAPTURE_TASK):
            with self.subTest(task=task), self.assertRaisesRegex(graph.GraphError, 'implementation evidence'):
                completion._history_from_inputs(self.value, task, inputs)
        forged = copy.deepcopy(self.value)
        next(n for n in forged['nodes'] if n['id'] == self.task)['authority'] = 'product'
        with self.assertRaises(graph.GraphError):
            completion.chapter_review.subject(forged, self.task)

    def test_chapter_subject_rejects_reallocation_changed_trace_and_nonterminal_source(self):
        request = {'kind': completion.chapter_review.KIND, 'task': self.task,
                   'chapter_subject': self.subject, 'scopes': []}
        completion.chapter_review.replay(self.value, request)
        for target, field, value in (
                (self.task, 'candidate_ids', list(reversed(self.subject['candidate_ids']))),
                (self.subject['candidate_ids'][0], 'disposition', 'CANDIDATE')):
            changed = copy.deepcopy(self.value)
            next(n for n in changed['nodes'] if n['id'] == target)['payload'][field] = value
            with self.subTest(field=field), self.assertRaises(graph.GraphError):
                completion.chapter_review.replay(changed, request)
        changed = copy.deepcopy(self.value)
        payload = next(n for n in changed['nodes'] if n['id'] == self.subject['candidate_ids'][0])['payload']
        payload['classification_rationale'] = 'changed exact subject'
        with self.assertRaises(graph.GraphError):
            completion.chapter_review.replay(changed, request)

    def test_open_or_rejected_history_cannot_be_treated_as_untouched_chapter(self):
        request = {'proposal': {'task': self.task}}
        row = {'id': 'synthetic-prior', 'request': json.dumps(request), 'closure': None}
        with self.assertRaisesRegex(graph.GraphError, 'remains open'):
            completion._history_from_inputs(self.value, self.task, ([], {}, {self.task: [row]}))
        row.update(closure='{}', response=None)
        with self.assertRaisesRegex(graph.GraphError, 'implementation evidence'):
            completion._history_from_inputs(self.value, self.task, ([], {}, {self.task: [row]}))

    def test_typed_public_completion_and_invalid_history_never_grant_semantic_authority(self):
        temporary = self.enterContext(tempfile.TemporaryDirectory(prefix='brightpath-chapter-review-fixture-'))
        directory = Path(temporary).resolve()
        runtime.initialize(directory)
        # The readiness graph above is deliberately synthetic, so it cannot
        # borrow a real source-check receipt from the unchanged repository.
        binding = 'c' * 64
        self.enterContext(patch.object(runtime, 'binding', return_value=binding))
        cases = sorted({'scripts.masterpiece.' + case for group in completion.product_tasks.CASE_GROUPS for case in group})
        current = (binding, {'GRAPH-PROJECTION': 'synthetic-projection', 'GRAPH-RUNTIME': 'synthetic-runtime'}, cases)
        available = {key: graph.digest(node) for key, node in self.nodes.items() if node['kind'] == 'artifact'}
        available.update({key: 'synthetic-prerequisite'
                          for key in graph.validate(self.value)[1][self.task]})
        self.enterContext(patch.object(completion, 'context', return_value=current))
        self.enterContext(patch.object(bootstrap, 'observe', return_value={'state': 'NOT_ADMITTED'}))
        self.enterContext(patch.object(completion, 'base_available', side_effect=lambda *args: dict(available)))
        selected = {'action': 'REVIEW_OR_DECOMPOSE', 'node': self.task,
                    'graph_sha256': graph.digest(self.value), 'source_binding': binding,
                    'implementation_approval': False, 'completion_authority': False}
        with patch.object(controller, 'next_work', return_value=selected):
            active = handoffs.assign(directory, 'chapter-owner', expected_graph=graph.digest(self.value))['active']
        prepared = completion.prepare(directory, 'chapter-owner', 'separate-reviewer', active['id'], 0, self.task)
        request = prepared['request']
        self.assertEqual(request['kind'], completion.chapter_review.KIND)
        self.assertEqual(request['scopes'], [])
        response = {'request_id': request['id'], 'request_sha256': prepared['request_sha256'],
                    'reviewer': request['reviewer'], 'binding': binding,
                    'chapter_subject_sha256': request['chapter_subject']['sha256'],
                    'criteria': [{'id': key, 'boundary': 'Synthetic documentation review boundary',
                                  'evidence': 'Synthetic prerequisite fixture, not real review evidence',
                                  'falsifier': 'Changed allocation or invalid history must refuse',
                                  'tests': request['tests'][key], 'scopes': []} for key in request['criteria']],
                    'findings': [], 'in_scope_limitations': [], 'exclusions': completion.EXCLUSIONS}
        for alter in ('digest', 'scope', 'reviewer'):
            wrong = copy.deepcopy(response)
            if alter == 'digest': wrong['chapter_subject_sha256'] = '0' * 64
            if alter == 'scope': wrong['criteria'][0]['scopes'] = ['invented-scope']
            if alter == 'reviewer': wrong['reviewer'] = request['owner']
            with self.subTest(alter=alter), self.assertRaises(graph.GraphError):
                completion.validate_response(wrong, request, prepared['request_sha256'], current=True)
        raw = json.dumps(response).encode()
        path = directory / 'chapter-review.json'; path.write_bytes(raw)
        observed = completion.record_review(directory, request['id'], prepared['request_sha256'], hashlib.sha256(raw).hexdigest(), path)
        self.assertEqual(observed['state'], 'CURRENT_ENGINEERING_COMPLETION')
        for denied in ('BLUEPRINT-SEMANTICS', completion.CAPTURE_TASK, 'D1'):
            self.assertNotIn(denied, observed['available'])
        self.assertFalse(observed['product_complete'])
        with patch.object(completion, '_history_inputs', side_effect=graph.GraphError('corrupt retained history')):
            observed = completion.observe(directory)
        self.assertNotIn(self.task, observed['available'])
        item = next(item for item in observed['tasks'] if item['id'] == self.task)
        self.assertEqual(item['state'], 'NOT_ADMITTED')
        self.assertIn('history validation failed', item['reason'])


class ReconciliationTargetsTests(unittest.TestCase):
    def setUp(self):
        self.value = graph.build()
        self.nodes = graph.validate(self.value)[0]
        self.expected = {key for key, node in self.nodes.items()
                         if completion.product_tasks.is_reconciliation_task(node)}

    def test_complete_registry_includes_reconciliation_with_separate_bootstrap(self):
        self.assertTrue(self.expected)
        self.assertNotIn(bootstrap.TASK, completion.HANDLERS)
        targets = completion.completion_targets(self.value, include_reconciliation=True)
        self.assertTrue(completion.is_capture_task(self.nodes[completion.CAPTURE_TASK]))
        self.assertEqual(set(targets), set(completion.HANDLERS) | self.expected | {completion.CAPTURE_TASK})
        self.assertEqual(len(targets), len(set(targets)))

    def test_agent_completion_handler_is_required_to_unlock_graph_setup(self):
        pending = completion.PENDING_DECLARATION_ONLY_HANDLERS
        self.assertFalse(pending)
        for task in ('GRAPH-AGENT-LAUNCH', 'GRAPH-PR-PUBLICATION', completion.DETECTOR_TASK):
            self.assertIn(task, completion.HANDLERS)
        targets = completion.completion_targets(self.value, include_reconciliation=True)
        self.assertTrue(self.expected <= set(targets))
        self.assertIn('GRAPH-AGENT-LAUNCH', targets)
        prerequisites = graph.validate(self.value)[1]
        available = prerequisites['GRAPH-SETUP'] - {'GRAPH-AGENT-LAUNCH'}
        self.assertNotIn('GRAPH-SETUP', graph.completed_packages(self.value, available))
        without_agent = {key: value for key, value in completion.HANDLERS.items()
                         if key != 'GRAPH-AGENT-LAUNCH'}
        with patch.object(completion, 'HANDLERS', without_agent):
            targets = completion.completion_targets(self.value, include_reconciliation=True)
            self.assertNotIn('GRAPH-AGENT-LAUNCH', targets)
            self.assertFalse(self.expected & set(targets))
            with self.assertRaisesRegex(graph.GraphError, 'unregistered setup completion target'):
                completion.target(self.value, 'GRAPH-AGENT-LAUNCH')

    def test_incomplete_registry_never_opens_reconciliation(self):
        for missing in completion.HANDLERS:
            with self.subTest(missing=missing):
                partial = {key: value for key, value in completion.HANDLERS.items() if key != missing}
                with patch.object(completion, 'HANDLERS', partial):
                    targets = completion.completion_targets(self.value, include_reconciliation=True)
                self.assertEqual(set(targets), set(partial))
                self.assertFalse(self.expected & set(targets))

    def test_projection_uses_actual_core_dependencies_without_global_approval(self):
        self.assertTrue(completion.reconciliation_projection_ready(self.value, {'GRAPH-TOOL-PARITY'}))
        self.assertFalse(completion.reconciliation_projection_ready(self.value, set()))
        self.assertFalse(completion.reconciliation_projection_ready(self.value, {'GRAPH-SETUP'}))
        changed = copy.deepcopy(self.value)
        changed['edges'].extend({'from': key, 'to': 'GRAPH-DASHBOARD', 'type': 'requires'}
                                for key in sorted(self.expected))
        self.assertFalse(completion.reconciliation_projection_ready(changed, {'GRAPH-TOOL-PARITY'}))
        self.assertTrue(completion.reconciliation_projection_ready(
            changed, {'GRAPH-TOOL-PARITY', 'GRAPH-DASHBOARD'}))
        available = graph.completed_packages(self.value, {'GRAPH-TOOL-PARITY'})
        self.assertFalse({'GRAPH-SETUP', 'BLUEPRINT-SEMANTICS', 'D1', 'CENTRAL', 'ZERO', 'R1'} & set(available))

    def test_setup_only_observation_does_not_open_reconciliation(self):
        self.assertEqual(completion.completion_targets(self.value), list(completion.HANDLERS))

    def test_target_visibility_does_not_approve_candidates_or_setup(self):
        # Real unresolved repository candidates remain refused. No synthetic
        # acceptance, scope, execution, reviewer or successful receipt is used.
        view = completion.project(None, self.value, ('nonqualifying-probe', {}, []),
                                  [], {}, {'state': 'NOT_ADMITTED'}, include_reconciliation=True)
        results = {item['id']: item for item in view['tasks']}
        self.assertTrue(self.expected <= results.keys())
        for task in self.expected:
            self.assertEqual(results[task]['state'], 'NOT_ADMITTED')
            self.assertRegex(results[task]['reason'], 'nonterminal|pending|trace|no independent')
        self.assertNotIn('GRAPH-SETUP', view['available'])
        self.assertFalse(view['implementation_authority'])
        self.assertFalse(view['product_complete'])


if __name__ == "__main__":
    unittest.main()


class HarnessCompletionTests(unittest.TestCase):
    def test_harness_completion_requires_actual_owned_subject(self):
        from scripts.masterpiece import graph_lifecycle as life
        from unittest.mock import patch
        with patch.object(life,'records',return_value=[]):
            for task in ('H1-HARNESS','H2-LAUNCHER-RECOVERY'):
                with self.assertRaisesRegex(graph.GraphError,'actual owned producer'):
                    life.harness_subject(Path('/unused'),task)
        self.assertEqual(len(completion.criteria('H1-HARNESS')),4)
        with self.assertRaises(graph.GraphError): completion.criteria('H3-CALLER-PASS')

    def test_h1_requires_all_nine_independent_native_dispositions(self):
        from scripts.masterpiece import graph_lifecycle as life
        evidence={'producer_request':{},'evidence':{}}
        request={'task':'H1-HARNESS','harness_evidence':evidence}
        with self.assertRaises(graph.GraphError):
            life.validate_harness_review({'harness_evidence_sha256':life.digest(evidence),
                'harness_disposition':{'kind':'H1_FINDING_DISPOSITION_V1','findings':[]}},request)
        self.assertEqual(life.H1_FINDINGS,[f'REVIEW-0905-{i:02d}' for i in range(1,10)])
        self.assertEqual(life.H1_FRAMEWORKS,['custom','deno','flutter','jest','playwright','vitest'])
        self.assertIn('native-interruption-replay',life.H1_FLUTTER)

    def test_h2_cannot_import_h1_or_generic_pass(self):
        from scripts.masterpiece import graph_lifecycle as life
        evidence={'explicit_fixture_only':True}
        request={'task':'H2-LAUNCHER-RECOVERY','harness_evidence':evidence}
        with self.assertRaises(graph.GraphError):
            life.validate_harness_review({'harness_evidence_sha256':'0'*64,'harness_disposition':None},request)
        with self.assertRaises(graph.GraphError):
            life.validate_harness_review({'harness_evidence_sha256':life.digest(evidence),
                'harness_disposition':{'kind':'H1_FINDING_DISPOSITION_V1'}},request)


class HarnessAggregateTests(unittest.TestCase):
    def test_full_dynamic_inventory_keeps_each_adverse_outcome(self):
        # Actual unittest module discovery/result execution with an explicit
        # synthetic bundle/source oracle. This is not a native H1 acceptance.
        from scripts.masterpiece import graph_lifecycle as life
        from contextlib import nullcontext
        from types import SimpleNamespace
        import contextlib,io
        variants={
            'success':'    def test_second(self): self.assertTrue(True)',
            'skip':'    @unittest.skip("explicit adverse fixture")\n    def test_second(self): pass',
            'failure':'    def test_second(self): self.fail("explicit adverse fixture")',
            'error':'    def test_second(self): raise ValueError("explicit adverse fixture")',
            'expected_failure':'    @unittest.expectedFailure\n    def test_second(self): self.fail("expected but not admissible")',
            'unexpected_success':'    @unittest.expectedFailure\n    def test_second(self): pass',
            'subtest':'    def test_second(self):\n        with self.subTest(value=1): self.fail("adverse subtest")',
        }
        for variant,body in variants.items():
            with self.subTest(variant=variant),tempfile.TemporaryDirectory() as temporary:
                root=Path(temporary).resolve();output=root/'owned';output.mkdir()
                module=root/'test_reseal_builder.py'
                module.write_text('import unittest\nreseal=None\nclass Fixed(unittest.TestCase):\n    def test_first(self): self.assertEqual(1,1)\n'+body+'\n')
                manifest=root/'bundle.json';manifest.write_text('{}\n')
                request={'id':'11111111-1111-4111-8111-111111111111','inputs':{
                    'protocol_bundle':life.file_pin(manifest),'harness_contract':life.file_pin(manifest)}}
                bundle=SimpleNamespace(binding={'explicit_synthetic_bundle':True},assert_unchanged=lambda:None)
                with patch.object(life,'h1_contract',return_value={'groups':[]}), \
                     patch.object(life.canonical,'ProtocolBundleCapture',return_value=nullcontext(bundle)), \
                     patch.object(life,'tracked_snapshot',return_value={'explicit_synthetic_source':True}), \
                     contextlib.redirect_stderr(io.StringIO()):
                    if variant=='success': result=life.run_h1_aggregate(request,output)
                    else:
                        with self.assertRaisesRegex(graph.GraphError,'incomplete or adverse'):
                            life.run_h1_aggregate(request,output)
                aggregate=life.load(output/'aggregate.json')
                self.assertEqual(len(aggregate['planned']),2)
                self.assertEqual(aggregate['executed'],aggregate['planned'])
                if variant=='success':
                    self.assertEqual(aggregate['successes'],aggregate['planned']);self.assertEqual(aggregate['adverse'],[])
                else:
                    self.assertTrue(aggregate['adverse']);self.assertNotEqual(aggregate['successes'],aggregate['planned'])


class HarnessNativeBindingTests(unittest.TestCase):
    def test_native_receipt_cannot_move_between_cases_recipes_or_adversaries(self):
        # Real retained-file/hash/schema boundaries; the process/source values
        # below are explicit test doubles, never native execution evidence.
        from scripts.masterpiece import graph_lifecycle as life
        import copy
        with tempfile.TemporaryDirectory() as temporary:
            stage=Path(temporary).resolve();leaf=stage/'native-0000';leaf.mkdir()
            for name in ('stdout','stderr'):(leaf/name).write_bytes(b'fixture')
            bundle={'explicit_fixture_bundle':True};owner={'explicit_fixture_owner':True}
            recipe={'toolchain':{'explicit_fixture':True},'mutation':None}
            recipe_path=stage/'recipe.json';life.write_new(recipe_path,recipe)
            request={'id':'11111111-1111-4111-8111-111111111111'}
            group={'id':'fixed-native-group','execution_root':'/private/fixture'}
            expected={'tests':['test_reseal_builder.Fixed.test_native'],'adversaries':[
                {'id':'fixed-adverse','role':'mutation_red','expected_refusal':'exact refusal',
                 'tests':['test_reseal_builder.Fixed.test_native'],'recipe':life.file_pin(recipe_path)}]}
            reviewed={'roles':{role:recipe for role in life.H1_ROLES}}
            source={'explicit_fixture_source':True}
            intent={'kind':'H1_NATIVE_PROCESS_INTENT_V1','operation_id':request['id'],
                'case':expected['tests'][0],'group':group['id'],'role':'test_green','adversary':None,
                'execution_root':group['execution_root'],'recipe_sha256':life.digest(recipe),
                'source':source,'bundle':bundle,'owner_process':owner}
            receipt={'kind':'H1_NATIVE_PROCESS_RECEIPT_V1','intent':None,'exit_code':0,
                'children':[{'pid':4242,'exit_code':0}],'settled':True,
                'stdout':life.file_pin(leaf/'stdout'),'stderr':life.file_pin(leaf/'stderr'),
                'refusal':None,'toolchain':recipe['toolchain'],'source_before':source,'source_after':source}
            row={'role':'test_green','process_receipt':None,'stdout':receipt['stdout'],'stderr':receipt['stderr'],
                'native_reports':[receipt['stdout']],'toolchain':recipe['toolchain'],
                'source_before':source,'source_after':source,'mutation':None}
            def check(changed_intent=None,changed_receipt=None,changed_row=None):
                actual_intent=changed_intent if changed_intent is not None else intent
                (leaf/'intent.json').write_bytes(life.canonical.canonical_bytes(actual_intent)+b'\n')
                actual_receipt=copy.deepcopy(changed_receipt if changed_receipt is not None else receipt)
                actual_receipt['intent']=life.file_pin(leaf/'intent.json')
                (leaf/'receipt.json').write_bytes(life.canonical.canonical_bytes(actual_receipt)+b'\n')
                actual_row=copy.deepcopy(changed_row if changed_row is not None else row)
                actual_row['process_receipt']=life.file_pin(leaf/'receipt.json')
                return life._h1_bound_native_row(request,group,expected,actual_row,reviewed,
                    set(expected['tests']),bundle,owner,stage)
            self.assertEqual(check()[1],intent)
            for key,value in [('recipe_sha256','0'*64),('case','test_reseal_builder.Other.test_native'),
                    ('adversary','fixed-adverse'),('execution_root','/private/other'),
                    ('bundle',{'forged':True}),('owner_process',{'other':True})]:
                with self.subTest(intent=key),self.assertRaises(graph.GraphError):
                    changed=copy.deepcopy(intent);changed[key]=value;check(changed_intent=changed)
            for key,value in [('toolchain',{'other':True}),('source_after',{'other':True})]:
                with self.subTest(receipt=key),self.assertRaises(graph.GraphError):
                    changed=copy.deepcopy(receipt);changed[key]=value;check(changed_receipt=changed)
            for key,value in [('toolchain',{'other':True}),('source_after',{'other':True}),('mutation',{'other':True})]:
                with self.subTest(row=key),self.assertRaises(graph.GraphError):
                    changed=copy.deepcopy(row);changed[key]=value;check(changed_row=changed)
            adverse={k:v for k,v in row.items() if k in {'role','process_receipt','stdout','stderr','native_reports'}}
            adverse.update(id='fixed-adverse',role='restore_green',expected_refusal='exact refusal')
            with self.assertRaisesRegex(graph.GraphError,'role/refusal'):check(changed_row=adverse)


class DetectorCompletionEvidenceTests(unittest.TestCase):
    """Protocol fixtures prove refusal/binding, never operational calibration."""

    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='brightpath-detector-completion-')
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name).resolve()
        runtime.initialize(self.directory)
        self.profile = graph.ROOT / detector_profiles.CANONICAL_REGISTRY
        self.profile_bytes = self.profile.read_bytes()
        self.round = self.directory / 'round-r900'
        self.round.mkdir(mode=0o700)
        self.contract = self.round / '_detector-contract.json'
        self.calibration = self.round / '_detector-calibration.json'
        self.contract.write_bytes(b'{}\n')
        self.calibration.write_bytes(b'{}\n')
        self.pins = {
            'kind': completion.DETECTOR_KIND,
            'profile': {'path': str(self.profile), 'sha256': hashlib.sha256(self.profile_bytes).hexdigest()},
            'contract': {'path': str(self.contract), 'sha256': hashlib.sha256(self.contract.read_bytes()).hexdigest()},
            'calibration': {'path': str(self.calibration), 'sha256': hashlib.sha256(self.calibration.read_bytes()).hexdigest()},
        }
        self.contract_value = {
            'schema_version': 3, 'provider_profile': {'profile_id': 'reviewed-profile'},
            'reviewed_registry_sha256': hashlib.sha256(self.profile_bytes[:-1]).hexdigest(),
            'event_protocol': 'CLAUDE_CODE_STREAM_JSON_COMPAT_V1', 'contract_id': 'contract-id',
        }
        self.receipt_value = {'calibration_id': 'calibration-id', 'source': {'fingerprint': 'source-fingerprint'}}

    def test_missing_profile_or_calibration_refuses(self):
        with patch.object(canonical, 'validate_detector_execution_contract', return_value={**self.contract_value, 'provider_profile': None}):
            with self.assertRaisesRegex(graph.GraphError, 'nonempty v3 provider profile'):
                completion.detector_evidence(self.directory, self.pins)
        with patch.object(canonical, 'validate_detector_execution_contract', return_value=self.contract_value), patch.object(
            canonical, 'validate_detector_calibration_receipt', side_effect=canonical.ContractError('no passing calibration')
        ):
            with self.assertRaisesRegex(graph.GraphError, 'no passing calibration'):
                completion.detector_evidence(self.directory, self.pins)

    def test_receipt_pins_and_canonical_replay_are_mandatory(self):
        for label in ('profile', 'contract', 'calibration'):
            altered = copy.deepcopy(self.pins)
            altered[label]['sha256'] = '0' * 64
            with self.subTest(label=label), self.assertRaises(graph.GraphError):
                completion.detector_evidence(self.directory, altered)
        with patch.object(canonical, 'validate_detector_execution_contract', return_value=self.contract_value) as contract, patch.object(
            canonical, 'validate_detector_calibration_receipt', return_value=self.receipt_value
        ) as receipt:
            subject = completion.detector_evidence(self.directory, self.pins)
        self.assertEqual(subject['profile_id'], 'reviewed-profile')
        self.assertEqual(subject['calibration_id'], 'calibration-id')
        contract.assert_called_once_with(str(self.contract), self.pins['contract']['sha256'])
        receipt.assert_called_once_with(graph.ROOT, str(self.calibration), self.pins['calibration']['sha256'],
                                        expected_detector_execution=self.contract_value, require_pass=True,
                                        require_current_source=True)

    def test_real_nested_round_replays_relative_journal(self):
        # Use the production round writer and unmocked canonical replay. Its
        # deterministic detector is v2, so this verifies retained layout and
        # journal replay without pretending to admit a v3 provider profile.
        from scripts.masterpiece.test_control_plane import PartitionFixture
        base = self.directory / 'canonical-fixture'
        base.mkdir(mode=0o700)
        fixture = PartitionFixture(base, file_count=1, bind_repeat=False)
        evidence_root = base / 'rounds'
        evidence_root.chmod(0o700)
        round_dir = fixture.round_dir
        contract_path = round_dir / '_detector-contract.json'
        receipt_path = round_dir / '_detector-calibration.json'
        pins = copy.deepcopy(self.pins)
        pins['contract'] = {'path': str(contract_path), 'sha256': canonical.sha256_file(contract_path)}
        pins['calibration'] = {'path': str(receipt_path), 'sha256': canonical.sha256_file(receipt_path)}
        checked, _ = completion.detector_pins(evidence_root, pins)
        self.assertEqual(checked['contract']['path'], str(contract_path))
        contract = canonical.validate_detector_execution_contract(contract_path, pins['contract']['sha256'])
        receipt = canonical.validate_detector_calibration_receipt(
            fixture.root, receipt_path, pins['calibration']['sha256'],
            expected_detector_execution=contract, require_pass=True, require_current_source=True)
        self.assertTrue(receipt['passed'])
        self.assertEqual((round_dir / receipt['attempt_journal']['path']).parent, round_dir)
        with self.assertRaisesRegex(graph.GraphError, 'nonempty v3 provider profile'):
            completion.detector_evidence(evidence_root, pins)

    def test_noncanonical_or_linked_round_refuses(self):
        wrong = copy.deepcopy(self.pins)
        wrong['contract']['path'] = str(self.round / 'detector-contract.json')
        with self.assertRaisesRegex(graph.GraphError, 'canonical child round'):
            completion.detector_pins(self.directory, wrong)
        sibling = self.directory / 'other-round'
        sibling.mkdir(mode=0o700)
        (sibling / self.calibration.name).write_bytes(self.calibration.read_bytes())
        wrong = copy.deepcopy(self.pins)
        wrong['calibration']['path'] = str(sibling / self.calibration.name)
        with self.assertRaisesRegex(graph.GraphError, 'share one round'):
            completion.detector_pins(self.directory, wrong)
        linked = self.directory / 'linked-round'
        linked.symlink_to(self.round, target_is_directory=True)
        wrong = copy.deepcopy(self.pins)
        wrong['contract']['path'] = str(linked / self.contract.name)
        wrong['calibration']['path'] = str(linked / self.calibration.name)
        with self.assertRaisesRegex(graph.GraphError, 'owned nonsymlink child'):
            completion.detector_pins(self.directory, wrong)
        self.round.chmod(0o777)
        try:
            with self.assertRaisesRegex(graph.GraphError, 'owned nonsymlink child'):
                completion.detector_pins(self.directory, self.pins)
        finally:
            self.round.chmod(0o700)

    def test_review_binds_exact_detector_evidence(self):
        with patch.object(canonical, 'validate_detector_execution_contract', return_value=self.contract_value), patch.object(
            canonical, 'validate_detector_calibration_receipt', return_value=self.receipt_value
        ):
            subject = completion.detector_evidence(self.directory, self.pins)
        criteria = completion.criteria(completion.DETECTOR_TASK)
        tests = {key: ['scripts.masterpiece.' + name for name in cases]
                 for key, cases in zip(criteria, completion.HANDLERS[completion.DETECTOR_TASK])}
        request = {key: None for key in completion.REQUEST_FIELDS}
        request.update(id=str(uuid.uuid4()), task=completion.DETECTOR_TASK, reviewer='independent-reviewer',
                       owner='worker-owner', handoff='handoff-id', seq=0, head_sha='head',
                       graph_sha256='graph', binding='source', attempts={}, criteria=criteria,
                       tests=tests, trace=[], prerequisites={},
                       scopes=[{'id': 'reviewed-scope', 'purpose': 'IMPLEMENTATION',
                                'application': 'MATCHES_PROPOSAL', 'reconciliations': []}],
                       findings=[], exclusions=completion.EXCLUSIONS,
                       kind=completion.DETECTOR_KIND, detector_evidence=subject)
        completion.validate_request(request)
        response = {'request_id': request['id'], 'request_sha256': 'request-sha',
                    'reviewer': request['reviewer'], 'binding': request['binding'],
                    'criteria': [{'id': key, 'boundary': 'Reviewed detector boundary',
                                  'evidence': 'Retained calibration evidence', 'falsifier': 'Receipt replay fails',
                                  'tests': tests[key], 'scopes': ['reviewed-scope']} for key in criteria],
                    'findings': [], 'in_scope_limitations': [], 'exclusions': completion.EXCLUSIONS,
                    'detector_evidence_sha256': graph.digest(subject)}
        completion.validate_response(response, request, 'request-sha', current=True)
        response['detector_evidence_sha256'] = '0' * 64
        with self.assertRaisesRegex(graph.GraphError, 'exact canonical evidence binding'):
            completion.validate_response(response, request, 'request-sha', current=True)

    def test_declared_tests_cannot_authorize_without_live_receipt(self):
        self.assertIn(completion.DETECTOR_TASK, completion.HANDLERS)
        with self.assertRaises(graph.GraphError):
            completion.detector_evidence(self.directory, self.pins)
        with self.assertRaisesRegex(graph.GraphError, 'retained canonical contract and calibration pins'):
            completion.prepare(self.directory, 'worker-owner', 'independent-reviewer', 'handoff-id', 0,
                               completion.DETECTOR_TASK)
