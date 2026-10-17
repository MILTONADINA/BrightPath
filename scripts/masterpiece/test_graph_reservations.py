"""Hostile reservation units; synthetic selector/executor proofs are not live evidence.

No ROOT monkeypatch, Git process, model/provider or actual execution is used.
These require the privately composed feature+reservation+consumer source before execution.
"""
import base64
from contextlib import contextmanager, nullcontext
import copy
import hashlib
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

from scripts.masterpiece import graph_reservations as reservations
from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_workspace as workspace


class ReservationBoundaryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir=Path(tempfile.gettempdir()).resolve())
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.directory = self.base / 'evidence'; self.directory.mkdir(mode=0o700)
        self.clone = self.base / 'clone'; self.clone.mkdir()
        (self.clone / '.git').mkdir()
        self.path = 'scripts/masterpiece/reservation-fixture.py'
        target = self.clone / self.path; target.parent.mkdir(parents=True); target.write_bytes(b'before\n'); target.chmod(0o644)
        image = workspace.after_identity(b'before\n', None, 'sha1')
        def baseline(root):
            return {'schema_version': 1, 'root': str(root), 'git': {'git_dir': str(root / '.git'),
                'common_dir': str(root / '.git'), 'object_format': 'sha1', 'head': 'a' * 40,
                'branch': 'fixture', 'paths': {}, 'inputs': {}, 'stage_sha256': 'b' * 64, 'config_sha256': 'c' * 64},
                'files': {self.path: image}, 'dirty_paths': [], 'ignore_inputs': {}}
        self.canonical = baseline(graph.ROOT)
        self.original = baseline(self.clone)
        self.actual = copy.deepcopy(self.original)
        self.value = {'synthetic-unit-graph': True}
        self.payload = {'id': 'GRAPH-ADMISSION', 'requires': ['GRAPH-TASKS'], 'write_paths': [self.path]}
        self.selection = {'action': 'RESERVE_TASK', 'node': 'GRAPH-ADMISSION', 'workstream': 'graph',
            'graph_sha256': graph.digest(self.value), 'source_binding': 'd' * 64,
            'inputs': self.payload, 'prerequisites': {'GRAPH-TASKS': 'e' * 64}, 'feature_reference': None,
            'integration_handoff': {'id': '00000000-0000-4000-8000-000000000001', 'owner': 'integrator',
                                    'seq': 7, 'head_sha': 'f' * 64},
            'implementation_authority': False, 'completion_authority': False}
        self.db = sqlite3.connect(':memory:'); self.db.row_factory = sqlite3.Row
        self.addCleanup(self.db.close)
        self.worker_epoch = 0
        @contextmanager
        def connect(directory, writable=False):
            try:
                yield self.db
                if writable: self.db.commit()
            except BaseException:
                if writable: self.db.rollback()
                raise
        self.connect = connect
        self.patches = [
            patch.object(reservations.runtime, 'safe_directory', side_effect=lambda value: Path(value)),
            patch.object(reservations.runtime, 'lease', return_value=nullcontext()),
            patch.object(reservations.runtime, 'connect', side_effect=connect),
            patch('scripts.masterpiece.graph_controller.next_work', side_effect=lambda *a, **kw: copy.deepcopy(self.selection)),
            patch('scripts.masterpiece.graph_controller.control_snapshot', side_effect=lambda directory:
                  {'reservations': reservations.control_snapshot(self.db), 'worker_epoch': self.worker_epoch}),
            patch.object(graph, 'build', side_effect=lambda: copy.deepcopy(self.value)),
            patch.object(graph, 'validate', side_effect=lambda value: ({self.payload['id']: {'payload': copy.deepcopy(self.payload)}}, {}, {})),
            patch.object(reservations.products, 'is_setup_task', return_value=True),
            patch.object(workspace, 'snapshot', side_effect=self.snapshot),
        ]
        for item in self.patches:
            item.start(); self.addCleanup(item.stop)

    def snapshot(self, root):
        return copy.deepcopy(self.canonical if Path(root) == graph.ROOT else self.actual)

    def reserve(self):
        result = reservations.reserve(self.directory, 'writer', 'independent', 'graph', str(self.clone), graph.digest(self.value))
        self.request, self.request_sha = result['request'], result['request_sha256']
        return result

    def write_artifact(self, name, value):
        raw = json.dumps(value, sort_keys=True).encode() if isinstance(value, dict) else value
        target = self.directory / name; target.write_bytes(raw); target.chmod(0o600)
        return {'path': str(target), 'sha256': hashlib.sha256(raw).hexdigest()}

    def response(self):
        response = {'reservation_id': self.request['id'], 'request_sha256': self.request_sha,
            'reviewer': 'independent', 'decision': 'ACCEPT',
            'criteria': [{'id': key, 'decision': 'SUPPORTED', 'reasoning': 'Synthetic bounded source assessment.'}
                         for key in reservations.CRITERIA], 'findings': [], 'limitations': [],
            'exclusions': reservations.EXCLUSIONS}
        invocation = self.write_artifact('invocation.json', {'synthetic': True, 'purpose': 'unit fixture only'})
        process = {'kind': 'OPERATOR_ATTESTED_INDEPENDENT_REVIEW_PROCESS_V1', 'reviewer': 'independent',
            'invocation_id': 'synthetic-unit-review', 'request_id': self.request['id'],
            'request_sha256': self.request_sha, 'subject_sha256': self.request_sha,
            'response_body_sha256': graph.digest(response), 'terminal_state': 'COMPLETED', 'evidence': [invocation]}
        response['review_process'] = self.write_artifact('process.json', process)
        return response

    def activate(self):
        self.reserve()
        response = self.response(); reference = self.write_artifact('response.json', response)
        reservations.record_review(self.directory, self.request['id'], self.request_sha, reference['sha256'], Path(reference['path']))

    def change(self, path=None, data=b'after\n'):
        path = path or self.path
        target = self.clone / path; target.parent.mkdir(parents=True, exist_ok=True); target.write_bytes(data); target.chmod(0o644)
        self.actual['files'][path] = workspace.after_identity(data, self.original['files'].get(path), 'sha1')
        self.actual['dirty_paths'] = [path]

    def worker(self, state='TERMINAL'):
        return {'kind': 'RESERVATION_WORKER_OBSERVATION_V1', 'reservation_id': self.request['id'],
            'request_sha256': self.request_sha, 'workspace_root': str(self.clone), 'state': state,
            'evidence': {'synthetic-unit-fixture': True, 'not_actual_executor_evidence': True}}

    def producer(self, state='TERMINAL'):
        return patch('scripts.masterpiece.graph_execution.reservation_worker_state', create=True,
                     side_effect=lambda *a: self.worker(state))

    def test_reserve_records_actual_primary_selection_and_creation_without_authority(self):
        result = self.reserve()
        self.assertEqual(result['state'], 'REVIEW_PENDING')
        self.assertFalse(result['implementation_authority']); self.assertFalse(result['isolated_write_authority'])
        row = reservations.rows(self.db)[0]
        self.assertEqual(row['events'][0]['kind'], 'CREATED')
        self.assertEqual(row['request_value']['selection'], self.selection)

    def test_self_review_refused_before_storage(self):
        with self.assertRaisesRegex(graph.GraphError, 'distinct'):
            reservations.reserve(self.directory, 'same', 'same', 'graph', str(self.clone), graph.digest(self.value))
        self.assertEqual(reservations.rows(self.db), [])

    def test_wrong_expected_graph_refused(self):
        with self.assertRaisesRegex(graph.GraphError, 'expected graph'):
            reservations.reserve(self.directory, 'writer', 'independent', 'graph', str(self.clone), '0' * 64)

    def test_primary_blocked_cannot_be_overridden_by_caller(self):
        self.selection['action'] = 'BLOCKED'
        with self.assertRaisesRegex(graph.GraphError, 'primary'):
            self.reserve()

    def test_missing_actual_prerequisite_refused(self):
        self.selection['prerequisites'] = {}
        with self.assertRaisesRegex(graph.GraphError, 'prerequisites'):
            self.reserve()

    def test_duplicate_workstream_refused_even_before_review(self):
        self.reserve()
        with self.assertRaisesRegex(graph.GraphError, 'already reserved'):
            self.reserve()

    def test_workspace_starting_source_must_match_canonical(self):
        self.change()
        with self.assertRaisesRegex(graph.GraphError, 'starting source'):
            self.reserve()

    def test_shared_canonical_git_administration_refused(self):
        self.actual['git']['common_dir'] = self.canonical['git']['common_dir']
        with self.assertRaisesRegex(graph.GraphError, 'Git administration'):
            self.reserve()

    def test_evidence_overlap_refused(self):
        self.actual['root'] = str(self.directory)
        with self.assertRaisesRegex(graph.GraphError, 'overlaps'):
            self.reserve()

    def test_overlap_is_case_and_unicode_normalized(self):
        self.assertTrue(reservations.overlap('/tmp/É', '/tmp/e\u0301/child'))
        self.assertFalse(reservations.overlap('/tmp/one', '/tmp/one-other'))

    def test_symlink_workspace_root_refused(self):
        link = self.base / 'alias'; link.symlink_to(self.clone, target_is_directory=True)
        with self.assertRaisesRegex(graph.GraphError, 'non-symlink'):
            reservations.reserve(self.directory, 'writer', 'independent', 'graph', str(link), graph.digest(self.value))

    def test_scope_review_activates_only_isolated_permission(self):
        self.activate()
        with self.producer('NOT_STARTED'):
            observed = reservations.observe(self.directory)
        self.assertEqual(observed['reservations'][0]['state'], 'ACTIVE')
        self.assertTrue(observed['reservations'][0]['isolated_write_authority'])
        self.assertFalse(observed['implementation_authority']); self.assertFalse(observed['completion_authority'])
        self.assertTrue(reservations.runtime.lease.call_args.kwargs['reservation_operation'])
        for worker_state, expected in [('RUNNING', 'MATERIALIZER_RUNNING'),
                ('TERMINAL', 'MATERIALIZED_CANDIDATE_PENDING'),
                ('RECONCILIATION_REQUIRED', 'RECONCILIATION_REQUIRED')]:
            with self.subTest(worker_state=worker_state), self.producer(worker_state):
                row = reservations.observe(self.directory)['reservations'][0]
                self.assertEqual(row['state'], expected)
                self.assertFalse(row['isolated_write_authority'])
        with patch('scripts.masterpiece.graph_execution.reservation_worker_state', None, create=True):
            row = reservations.observe(self.directory)['reservations'][0]
            self.assertEqual(row['state'], 'RECONCILIATION_REQUIRED')
            self.assertFalse(row['isolated_write_authority'])

    def test_missing_review_process_refused(self):
        self.reserve(); response = self.response(); del response['review_process']
        with self.assertRaisesRegex(graph.GraphError, 'review binding'):
            reservations.validate_response(response, self.request, self.request_sha)

    def test_review_cannot_hide_unresolved_criterion(self):
        self.reserve(); response = self.response(); response['criteria'][0]['decision'] = 'UNRESOLVED'
        with self.assertRaisesRegex(graph.GraphError, 'contradicts'):
            reservations.validate_response(response, self.request, self.request_sha)

    def test_pre_review_workspace_change_refused(self):
        self.reserve(); response = self.response(); ref = self.write_artifact('response.json', response); self.change()
        with self.assertRaisesRegex(graph.GraphError, 'before independent acceptance'):
            reservations.record_review(self.directory, self.request['id'], self.request_sha, ref['sha256'], Path(ref['path']))
        self.assertEqual(reservations.rows(self.db)[0]['state'], 'REVIEW_PENDING')

    def test_review_invocation_cannot_bind_different_subject(self):
        self.reserve(); response = self.response(); path = Path(response['review_process']['path'])
        body = json.loads(path.read_bytes()); body['subject_sha256'] = '0' * 64
        response['review_process'] = self.write_artifact('other-process.json', body)
        with self.assertRaisesRegex(graph.GraphError, 'invocation proof'):
            reservations.process_proof(self.directory, self.request, self.request_sha, response)

    def test_current_integration_cursor_change_stales_reservation(self):
        self.activate()
        original = reservations.process_proof
        def mutate_after_proof(*args):
            result = original(*args)
            self.selection['integration_handoff']['seq'] += 1
            return result
        with patch.object(reservations, 'process_proof', side_effect=mutate_after_proof), self.producer('NOT_STARTED'):
            observed = reservations.observe(self.directory)
        self.assertEqual(observed['reservations'][0]['state'], 'RECONCILIATION_REQUIRED')
        self.assertFalse(observed['reservations'][0]['isolated_write_authority'])
        self.selection = copy.deepcopy(self.request['selection'])
        def mutate_worker_table(*args):
            result = self.snapshot(*args)
            self.worker_epoch += 1
            return result
        with self.producer('NOT_STARTED'), patch.object(workspace, 'snapshot', side_effect=mutate_worker_table):
            with self.assertRaisesRegex(graph.GraphError, 'materializer controls changed'):
                reservations.observe(self.directory)

    def test_candidate_missing_real_producer_fails_closed(self):
        self.activate(); self.change()
        with patch('scripts.masterpiece.graph_execution.reservation_worker_state', None, create=True):
            with self.assertRaisesRegex(graph.GraphError, 'not installed'):
                reservations.capture_candidate(self.directory, 'writer', self.request['id'], self.request_sha)

    def test_not_started_cannot_attest_changed_candidate(self):
        self.activate(); self.change()
        with self.producer('NOT_STARTED'), self.assertRaisesRegex(graph.GraphError, 'actual terminal'):
            reservations.capture_candidate(self.directory, 'writer', self.request['id'], self.request_sha)

    def test_unknown_worker_state_cannot_capture(self):
        self.activate(); self.change()
        with self.producer('UNKNOWN'), self.assertRaisesRegex(graph.GraphError, 'worker evidence'):
            reservations.capture_candidate(self.directory, 'writer', self.request['id'], self.request_sha)

    def test_exact_candidate_is_retained_without_canonical_mutation(self):
        self.activate(); self.change(); before = copy.deepcopy(self.canonical)
        with self.producer():
            result = reservations.capture_candidate(self.directory, 'writer', self.request['id'], self.request_sha)
        self.assertEqual(result['state'], 'CANDIDATE_READY')
        self.assertEqual(self.canonical, before)
        self.assertFalse(result['implementation_authority']); self.assertFalse(result['completion_authority'])
        self.assertEqual(result['candidate']['capsule']['changes'][0]['after_base64'], base64.b64encode(b'after\n').decode())
        with patch.object(workspace, 'canonical_path', side_effect=AssertionError('historical capsule replay must remain pure')):
            reservations.validate_capsule(result['candidate']['capsule'], self.request)

    def test_candidate_extra_file_and_index_changes_refused(self):
        self.activate(); self.change('unrelated.py')
        with self.producer(), self.assertRaisesRegex(graph.GraphError, 'outside selected scope'):
            reservations.capture_candidate(self.directory, 'writer', self.request['id'], self.request_sha)

    def test_index_authority_change_refused(self):
        self.activate(); self.change(); self.actual['git']['stage_sha256'] = '0' * 64
        with self.producer(), self.assertRaisesRegex(graph.GraphError, 'Git/ignore'):
            reservations.capture_candidate(self.directory, 'writer', self.request['id'], self.request_sha)

    def test_candidate_worker_race_refuses_retention(self):
        self.activate(); self.change(); calls = []
        def raced(*args):
            calls.append(1)
            return self.worker('TERMINAL' if len(calls) == 1 else 'UNKNOWN')
        with patch('scripts.masterpiece.graph_execution.reservation_worker_state', side_effect=raced, create=True):
            with self.assertRaisesRegex(graph.GraphError, 'worker evidence'):
                reservations.capture_candidate(self.directory, 'writer', self.request['id'], self.request_sha)
        self.assertEqual(reservations.rows(self.db)[0]['state'], 'ACTIVE')

    def test_untouched_no_dispatch_release_preserves_no_completion(self):
        self.reserve()
        with self.producer('NOT_STARTED'):
            result = reservations.release(self.directory, 'writer', self.request['id'], self.request_sha, 'Cancel unstarted fixture.')
        self.assertEqual(result['state'], 'RELEASED'); self.assertFalse(result['completion_authority'])

    def test_changed_no_dispatch_release_refused(self):
        self.reserve(); self.change()
        with self.producer('NOT_STARTED'), self.assertRaisesRegex(graph.GraphError, 'untracked changed'):
            reservations.release(self.directory, 'writer', self.request['id'], self.request_sha, 'Cannot bypass recovery.')

    def test_terminal_unretained_changes_cannot_release(self):
        self.activate(); self.change()
        with self.producer(), self.assertRaisesRegex(graph.GraphError, 'exact retained candidate'):
            reservations.release(self.directory, 'writer', self.request['id'], self.request_sha, 'Needs candidate first.')

    def test_writer_substitution_cannot_release(self):
        self.reserve()
        with self.assertRaisesRegex(graph.GraphError, 'writer changed'):
            reservations.release(self.directory, 'another-writer', self.request['id'], self.request_sha, 'Not owner.')
        for name in (None, ''):
            with self.subTest(missing_owner=name):
                with self.assertRaisesRegex(graph.GraphError, 'logical handoff owner'):
                    reservations.release(self.directory, name, self.request['id'], self.request_sha, 'Missing owner.')
                with self.assertRaisesRegex(graph.GraphError, 'logical handoff owner'):
                    reservations.capture_candidate(self.directory, name, self.request['id'], self.request_sha)

    def test_deleted_creation_event_refuses_replay(self):
        self.reserve(); self.db.execute("DELETE FROM graph_reservation_events WHERE kind='CREATED'"); self.db.commit()
        with self.assertRaisesRegex(graph.GraphError, 'creation/no-dispatch'):
            reservations.rows(self.db)

    def test_partial_schema_refuses_replay(self):
        self.db.execute(reservations.TABLES['graph_reservations'])
        with self.assertRaisesRegex(graph.GraphError, 'partial'):
            reservations.rows(self.db)

    def test_altered_event_hash_refuses_replay(self):
        self.reserve(); self.db.execute("UPDATE graph_reservation_events SET sha=?", ('0' * 64,)); self.db.commit()
        with self.assertRaisesRegex(graph.GraphError, 'event chain'):
            reservations.rows(self.db)

    def test_review_bytes_digest_is_replayed(self):
        self.activate(); row = reservations.rows(self.db)[0]; event = row['events'][1]
        payload = graph.strict_json(event['payload']); payload['response_raw'] += ' '
        digest = reservations.event_sha(row['id'], 2, 'REVIEW', payload, event['previous_sha'])
        self.db.execute('UPDATE graph_reservation_events SET payload=?,sha=? WHERE seq=2', (reservations.canonical(payload), digest)); self.db.commit()
        with self.assertRaisesRegex(graph.GraphError, 'review bytes'):
            reservations.rows(self.db)

    def test_terminal_selector_race_does_not_retain_reservation(self):
        calls = []
        def raced(*args, **kwargs):
            calls.append(1)
            result = copy.deepcopy(self.selection)
            if len(calls) >= 3:
                result['integration_handoff']['seq'] += 1
            return result
        with patch('scripts.masterpiece.graph_controller.next_work', side_effect=raced):
            with self.assertRaisesRegex(graph.GraphError, 'selection changed'):
                self.reserve()
        self.assertEqual(reservations.rows(self.db), [])

    def test_candidate_cannot_be_replaced_or_silently_reused(self):
        self.activate(); self.change()
        with self.producer():
            reservations.capture_candidate(self.directory, 'writer', self.request['id'], self.request_sha)
            self.change(data=b'different\n')
            observed = reservations.observe(self.directory)
            self.assertEqual(observed['reservations'][0]['state'], 'RECONCILIATION_REQUIRED')
            with self.assertRaisesRegex(graph.GraphError, 'one independently accepted active'):
                reservations.capture_candidate(self.directory, 'writer', self.request['id'], self.request_sha)

    def test_actual_candidate_release_preserves_retained_bytes(self):
        self.activate(); self.change()
        with self.producer():
            candidate = reservations.capture_candidate(self.directory, 'writer', self.request['id'], self.request_sha)
            result = reservations.release(self.directory, 'writer', self.request['id'], self.request_sha, 'Hand back reviewed candidate, no completion.')
        self.assertEqual(result['state'], 'RELEASED')
        row = reservations.rows(self.db)[0]
        self.assertEqual(row['release']['candidate_sha256'], candidate['candidate_sha256'])
        self.assertEqual(row['candidate'], candidate['candidate'])

    def test_second_workstream_cannot_share_reserved_workspace(self):
        self.reserve(); self.selection['workstream'] = 'product'
        self.selection['node'] = self.payload['id'] = 'PRODUCT-D3-FIXTURE'
        with patch.object(reservations.products, 'is_development_task', return_value=True):
            with self.assertRaisesRegex(graph.GraphError, 'overlaps another writer'):
                reservations.reserve(self.directory, 'product-writer', 'product-reviewer', 'product', str(self.clone), graph.digest(self.value))

    def test_one_separate_slot_per_workstream_preserves_integration_cursor(self):
        self.reserve(); first = self.request['selection']['integration_handoff']
        second_root = self.base / 'second'; second_root.mkdir(); (second_root / '.git').mkdir()
        target = second_root / self.path; target.parent.mkdir(parents=True); target.write_bytes(b'before\n'); target.chmod(0o644)
        second = copy.deepcopy(self.original); second['root'] = str(second_root)
        second['git']['git_dir'] = str(second_root / '.git'); second['git']['common_dir'] = str(second_root / '.git')
        self.selection['workstream'] = 'product'
        self.selection['node'] = self.payload['id'] = 'PRODUCT-D3-FIXTURE'
        def snapshot(root):
            return copy.deepcopy(self.canonical if Path(root) == graph.ROOT else second if Path(root) == second_root else self.actual)
        with patch.object(reservations.products, 'is_development_task', return_value=True), patch.object(workspace, 'snapshot', side_effect=snapshot):
            result = reservations.reserve(self.directory, 'product-writer', 'product-reviewer', 'product', str(second_root), graph.digest(self.value))
        self.assertEqual(result['request']['selection']['integration_handoff'], first)
        self.assertEqual({v['workstream'] for v in reservations.rows(self.db)}, {'graph', 'product'})


if __name__ == '__main__':
    unittest.main()
