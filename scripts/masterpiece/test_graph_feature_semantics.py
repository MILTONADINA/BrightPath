"""Hostile feature-receipt contracts; synthetic process pins grant no real approval."""
import base64
import copy
import json
import os
import sqlite3
import tempfile
import unittest
import uuid
from contextlib import contextmanager, nullcontext
from pathlib import Path
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_feature_semantics as features


class FeatureSemanticReceiptTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix='brightpath-synthetic-feature-review-')
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve() / 'repository'
        self.root.mkdir(mode=0o700)
        self.evidence = Path(temp.name).resolve() / 'evidence'
        self.evidence.mkdir(mode=0o700)
        self.source = self.root / 'spec.md'
        self.source.write_text('corrected-blueprint\nfalsifiable-spec\nmaterial-shared-contract\n')
        self.source.chmod(0o644)
        self.other = self.root / 'shared.txt'
        self.other.write_text('material input without a separately claimed reference\n')
        self.other.chmod(0o644)
        self.task = 'PRODUCT-D3-FEATURE-TEST'
        self.reference = {'path': 'spec.md', 'sha256': features.digest_bytes(self.source.read_bytes()),
                          'anchor': 'falsifiable-spec'}
        self.declaration = {
            'id': self.task, 'title': 'Synthetic feature review boundary',
            'work_kind': 'PRODUCT_DEVELOPMENT_DECLARATION', 'package': 'D3', 'authority': 'engineering',
            'requires': ['GRAPH-TOOL-PARITY'], 'requirement_ids': ['FEATURE-TEST-001'],
            'ac_map': [{'requirement_id': 'FEATURE-TEST-001', 'acceptance_id': 'FEATURE-TEST-001-AC1',
                        'verification': self.reference}],
            'input_paths': ['spec.md', 'shared.txt'], 'write_paths': ['apps/portal/src/feature.ts'],
            'trace': {key: self.reference for key in ('approved_spec', 'outcome', 'decision',
                                                     'verification', 'production_signal', 'recovery')},
            'verification_recipe': 'CANONICAL-WEB-V1'}
        self.input = {'kind': 'FEATURE_REVIEW_INPUT_V1', 'feature_id': 'feature-test', 'task': self.task,
                      'blueprint_spans': [{**self.reference, 'anchor': 'corrected-blueprint'}],
                      'specification': [self.reference], 'shared_contracts': [], 'policy_decisions': [],
                      'owner_decisions': [], 'conflicts': [], 'exclusions': ['production activation']}
        self.value = {'synthetic': 'valid graph supplied by the test fixture only'}
        self.node = {'id': self.task, 'kind': 'task', 'authority': 'engineering',
                     'payload': {**self.declaration, 'declaration_binding': {'synthetic': True}}}
        self.integration = {'id': str(uuid.uuid4()), 'owner': 'integration-owner', 'seq': 0,
                            'head_sha': 'a' * 64}
        self.selection = {'action': 'PREPARE_FEATURE_REVIEW', 'node': self.task, 'workstream': 'product',
                          'graph_sha256': graph.digest(self.value), 'source_binding': 'b' * 64,
                          'inputs': self.node['payload'], 'prerequisites': {'GRAPH-TOOL-PARITY': 'c' * 64},
                          'feature_reference': None, 'integration_handoff': self.integration,
                          'implementation_authority': False, 'completion_authority': False}
        self.control = {'synthetic': 'unchanged'}
        self.stack = [patch.object(graph, 'ROOT', self.root),
                      patch.object(graph, 'build', return_value=self.value),
                      patch.object(graph, 'validate', return_value=({self.task: self.node}, {}, {})),
                      patch.object(runtime, 'binding', return_value='b' * 64),
                      patch.object(runtime, 'connect', side_effect=self.connect),
                      patch.object(runtime, 'lease', side_effect=lambda *a, **k: nullcontext()),
                      patch.object(controller, 'next_work', side_effect=lambda *a, **k: copy.deepcopy(self.selection)),
                      patch.object(controller, 'control_snapshot', side_effect=lambda *a, **k: copy.deepcopy(self.control))]
        for fixture in self.stack:
            fixture.start()
            self.addCleanup(fixture.stop)

    @contextmanager
    def connect(self, directory, *, writable=False):
        self.assertEqual(Path(directory), self.evidence)
        db = sqlite3.connect(self.evidence / 'synthetic.sqlite3')
        db.row_factory = sqlite3.Row
        try:
            with db:
                yield db
        finally:
            db.close()

    def artifact(self, name, value):
        path = self.evidence / name
        raw = json.dumps(value, sort_keys=True).encode() if not isinstance(value, bytes) else value
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, 'wb') as stream:
            stream.write(raw)
        return {'path': str(path), 'sha256': features.digest_bytes(raw)}

    def prepare(self, *, retry=False):
        return features.prepare(self.evidence, 'integration-owner', 'independent-reviewer', self.input, retry=retry)

    def response(self, prepared, *, reject=False):
        request, request_sha = prepared['request'], prepared['request_sha256']
        response = {'request_id': request['id'], 'request_sha256': request_sha,
                    'reviewer': request['reviewer'], 'decision': 'REJECT' if reject else 'ACCEPT',
                    'criteria': [{'acceptance_id': ac, 'decision': 'UNRESOLVED' if reject else 'SUPPORTED',
                                  'evidence': 'Synthetic exact source review, not real approval.',
                                  'falsifier': 'A changed material shared contract invalidates this case.'}
                                 for ac in request['acceptance_ids']],
                    'findings': ['Synthetic material contradiction.'] if reject else [],
                    'limitations': [], 'exclusions': features.EXCLUSIONS}
        trace = self.artifact(str(uuid.uuid4()) + '.log', b'synthetic independent process trace only\n')
        process = {'kind': 'OPERATOR_ATTESTED_INDEPENDENT_REVIEW_PROCESS_V1',
                   'reviewer': request['reviewer'], 'invocation_id': 'synthetic-' + str(uuid.uuid4()),
                   'request_id': request['id'], 'request_sha256': request_sha,
                   'subject_sha256': request['subject_sha256'], 'response_body_sha256': graph.digest(response),
                   'terminal_state': 'COMPLETED', 'evidence': [trace]}
        response['review_process'] = self.artifact(str(uuid.uuid4()) + '.process.json', process)
        return response

    def record(self, prepared, *, reject=False):
        response = self.response(prepared, reject=reject)
        artifact = self.artifact(str(uuid.uuid4()) + '.review.json', response)
        result = features.record_review(self.evidence, prepared['request']['id'], prepared['request_sha256'],
                                        artifact['sha256'], artifact['path'])
        return result, response

    def test_actual_selected_request_captures_complete_material_input_closure(self):
        # These exact extensionless controls are material inputs, never writes.
        material = ('.npmrc', 'apps/portal/.typecheck-baseline',
                    'apps/portal/.typecheck-diagnostics-baseline')
        for relative in material:
            target = self.root / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(b'SYNTHETIC pinned feature input\n')
            self.declaration['input_paths'].append(relative)
        prepared = self.prepare()
        self.assertEqual(set(prepared['request']['input_images']), {'spec.md', 'shared.txt', *material})
        for relative in material:
            image = prepared['request']['input_images'][relative]
            self.assertEqual(image['sha256'], features.digest_bytes((self.root / relative).read_bytes()))
            self.assertEqual(image['mode'], (self.root / relative).stat().st_mode & 0o777)
        self.assertEqual(prepared['request']['prerequisites'], self.selection['prerequisites'])
        self.assertEqual(prepared['request']['integration_handoff'], self.integration)
        self.assertEqual(features.observe(self.evidence)['tasks'][0]['reference'], None)
        self.assertFalse(features.observe(self.evidence)['implementation_authority'])

    def test_pending_retry_is_idempotent_but_answered_request_needs_explicit_retry(self):
        original = self.prepare()
        repeat = self.prepare()
        self.assertTrue(repeat['reused'])
        self.assertEqual(original['request_sha256'], repeat['request_sha256'])
        self.record(original)
        proof = features.evidence_for_task(self.evidence, self.value, self.task)
        self.selection.update(action='RESERVE_TASK', feature_reference=proof['reference'])
        with self.assertRaisesRegex(graph.GraphError, 'primary scheduler'):
            self.prepare()
        self.selection['feature_reference'] = {**proof['reference'], 'review_sha256': '0' * 64}
        with self.assertRaisesRegex(graph.GraphError, 'selected latest accepted'):
            self.prepare(retry=True)
        self.selection['feature_reference'] = proof['reference']
        self.assertEqual(self.prepare(retry=True)['request']['supersedes'], original['request']['id'])

    def test_self_review_wrong_owner_and_caller_task_cannot_select_authority(self):
        for owner, reviewer in [('integration-owner', 'integration-owner'), ('another-owner', 'independent-reviewer')]:
            with self.subTest(owner=owner, reviewer=reviewer), self.assertRaises(graph.GraphError):
                features.prepare(self.evidence, owner, reviewer, self.input)
        self.input['task'] = 'PRODUCT-D3-OTHER'
        with self.assertRaises(graph.GraphError):
            self.prepare()

    def test_legacy_global_and_presemantic_d1_routes_are_not_relabelled(self):
        self.node['payload']['requires'] = ['GRAPH-TOOL-PARITY', 'BLUEPRINT-SEMANTICS']
        with self.assertRaisesRegex(graph.GraphError, 'global semantic authority'):
            self.prepare()
        self.node['payload']['requires'] = ['GRAPH-TOOL-PARITY']
        with patch.object(features.products.declarations, 'specification_task', return_value=True):
            with self.assertRaisesRegex(graph.GraphError, 'presemantic'):
                self.prepare()

    def test_every_actual_prerequisite_and_real_selection_remain_mandatory(self):
        self.selection['prerequisites'] = {}
        with self.assertRaisesRegex(graph.GraphError, 'all actual task prerequisites'):
            self.prepare()
        self.selection['action'] = 'BLOCKED'
        with self.assertRaisesRegex(graph.GraphError, 'primary scheduler'):
            self.prepare()

    def test_source_refs_reject_ambiguous_changed_missing_and_unbounded_inputs(self):
        for ref in [{**self.reference, 'anchor': 'missing'}, {**self.reference, 'sha256': '0' * 64},
                    {**self.reference, 'path': '../elsewhere.md'}]:
            with self.subTest(ref=ref):
                self.input['specification'] = [ref]
                with self.assertRaises(graph.GraphError):
                    self.prepare()
        self.input['specification'] = [self.reference]
        self.other.unlink()
        with self.assertRaises(OSError):
            self.prepare()

    def test_conflicts_require_exact_scoped_source_resolution(self):
        self.input['conflicts'] = [{'id': 'cross-feature', 'affected_requirements': ['UNRELATED-001'],
                                    'resolution': self.reference}]
        with self.assertRaisesRegex(graph.GraphError, 'unbounded conflict'):
            self.prepare()

    def test_success_is_feature_only_and_exact_task_bound(self):
        prepared = self.prepare()
        result, _ = self.record(prepared)
        self.assertEqual(result['state'], 'CURRENT_FEATURE_SEMANTICS')
        proof = features.evidence_for_task(self.evidence, self.value, self.task)
        self.assertEqual(proof['acceptance_ids'], prepared['request']['acceptance_ids'])
        self.assertEqual(proof['authority'], features.AUTHORITY)
        self.assertNotIn('BLUEPRINT-SEMANTICS', result['available'])
        self.assertFalse(result['completion_authority'])
        with self.assertRaises(graph.GraphError):
            features.evidence_for_task(self.evidence, self.value, 'PRODUCT-D3-OTHER')

    def test_every_ac_needs_independent_supported_assessment_without_findings(self):
        prepared = self.prepare()
        valid = self.response(prepared)
        variants = []
        for key, changed in [('criteria', []), ('criteria', valid['criteria'] * 2),
                             ('findings', ['Unresolved contradiction']), ('limitations', ['Missing decision'])]:
            variants.append({**valid, key: changed})
        variants.append({**valid, 'criteria': [{**valid['criteria'][0], 'decision': 'UNRESOLVED'}]})
        for response in variants:
            with self.subTest(response=response), self.assertRaises(graph.GraphError):
                features.validate_response(response, prepared['request'], prepared['request_sha256'])

    def test_missing_mismatched_or_mutated_process_evidence_never_approves(self):
        prepared = self.prepare()
        response = self.response(prepared)
        reference = response['review_process']
        original = Path(reference['path']).read_bytes()
        process = graph.strict_json(original)
        Path(process['evidence'][0]['path']).write_bytes(b'changed synthetic trace')
        artifact = self.artifact('changed-process.review.json', response)
        with self.assertRaisesRegex(graph.GraphError, 'process artifact changed'):
            features.record_review(self.evidence, prepared['request']['id'], prepared['request_sha256'],
                                   artifact['sha256'], artifact['path'])
        self.assertEqual(features.observe(self.evidence)['tasks'][0]['state'], 'REVIEW_PENDING')

    def test_process_context_cannot_be_reused_for_another_response_body(self):
        prepared = self.prepare()
        response = self.response(prepared)
        response['criteria'][0]['evidence'] = 'Substituted assessment'
        with self.assertRaisesRegex(graph.GraphError, 'exact response/subject'):
            features._process(self.evidence, prepared['request'], prepared['request_sha256'], response)

    def test_current_material_change_is_stale_but_explicit_historical_effect_replays(self):
        prepared = self.prepare()
        self.record(prepared)
        proof = features.evidence_for_task(self.evidence, self.value, self.task)
        self.other.write_text('changed material shared input\n')
        self.assertEqual(features.observe(self.evidence)['tasks'][0]['state'], 'STALE')
        with self.assertRaises(graph.GraphError):
            features.evidence_for_task(self.evidence, self.value, self.task)
        historical = features.evidence_for_task(self.evidence, self.value, self.task, current=False,
                                                reference=proof['reference'])
        self.assertEqual(historical, {**proof, 'state': 'HISTORICAL_FEATURE_SEMANTICS'})
        with self.assertRaises(graph.GraphError):
            features.validate_proof(historical, current=True)

    def test_historical_replay_requires_original_exact_reference(self):
        prepared = self.prepare()
        self.record(prepared)
        with self.assertRaisesRegex(graph.GraphError, 'original explicit reference'):
            features.evidence_for_task(self.evidence, self.value, self.task, current=False)
        proof = features.evidence_for_task(self.evidence, self.value, self.task)
        with self.assertRaisesRegex(graph.GraphError, 'substituted'):
            features.evidence_for_task(self.evidence, self.value, self.task, current=False,
                                      reference={**proof['reference'], 'review_sha256': '0' * 64})
        process = features._process
        def supersede_during_process(*args):
            result = process(*args)
            replacement = {**copy.deepcopy(prepared['request']), 'id': str(uuid.uuid4()),
                           'supersedes': prepared['request']['id']}
            with self.connect(self.evidence, writable=True) as db:
                db.execute('INSERT INTO graph_feature_semantics VALUES (?,?,?,?,NULL,NULL,?)',
                           (replacement['id'], self.task, json.dumps(replacement), graph.digest(replacement),
                            replacement['supersedes']))
            return result
        with patch.object(features, '_process', side_effect=supersede_during_process):
            with self.assertRaisesRegex(graph.GraphError, 'reviews changed during authority replay'):
                features.evidence_for_task(self.evidence, self.value, self.task)

    def test_pending_supersession_and_later_rejection_never_fall_back(self):
        first = self.prepare()
        self.record(first)
        proof = features.evidence_for_task(self.evidence, self.value, self.task)
        self.selection.update(action='RESERVE_TASK', feature_reference=proof['reference'])
        second = self.prepare(retry=True)
        self.selection.update(action='PREPARE_FEATURE_REVIEW', feature_reference=None)
        pending = features.observe(self.evidence)
        self.assertEqual(pending['tasks'][0]['state'], 'REVIEW_PENDING')
        self.assertEqual(pending['available'], {})
        self.record(second, reject=True)
        self.assertEqual(features.observe(self.evidence)['tasks'][0]['state'], 'REVIEW_REJECTED')
        with self.assertRaisesRegex(graph.GraphError, 'revokes historical'):
            features.evidence_for_task(self.evidence, self.value, self.task, current=False,
                                      reference=proof['reference'])

    def test_declaration_change_invalidates_current_receipt(self):
        prepared = self.prepare()
        self.record(prepared)
        self.node['payload'] = {**self.node['payload'], 'write_paths': ['apps/portal/src/other.ts']}
        with self.assertRaisesRegex(graph.GraphError, 'declaration changed'):
            features.evidence_for_task(self.evidence, self.value, self.task)
        self.node['payload'] = {**self.declaration, 'declaration_binding': {'synthetic': True}}
        process = features._process
        def mutate_after_process(*args):
            result = process(*args)
            self.other.write_text('material input changed during process replay\n')
            return result
        with patch.object(features, '_process', side_effect=mutate_after_process):
            with self.assertRaisesRegex(graph.GraphError, 'material inputs changed'):
                features.evidence_for_task(self.evidence, self.value, self.task)

    def test_prepare_control_or_source_race_retains_no_request(self):
        with patch.object(controller, 'control_snapshot', side_effect=[{'epoch': 1}, {'epoch': 2}]):
            with self.assertRaisesRegex(graph.GraphError, 'control evidence changed'):
                self.prepare()
        with self.connect(self.evidence) as db:
            self.assertIsNone(features.control_snapshot(db))
        with patch.object(runtime, 'binding', side_effect=['b' * 64, 'd' * 64]):
            with self.assertRaisesRegex(graph.GraphError, 'source changed'):
                self.prepare()

    def test_record_control_or_source_race_preserves_pending_request(self):
        prepared = self.prepare()
        response = self.response(prepared)
        artifact = self.artifact('race.review.json', response)
        with patch.object(controller, 'control_snapshot', side_effect=[{'epoch': 1}, {'epoch': 2}]):
            with self.assertRaisesRegex(graph.GraphError, 'control/review evidence changed'):
                features.record_review(self.evidence, prepared['request']['id'], prepared['request_sha256'],
                                       artifact['sha256'], artifact['path'])
        self.assertEqual(features.observe(self.evidence)['tasks'][0]['state'], 'REVIEW_PENDING')
        process = features._process
        calls = []
        def mutate_during_terminal_process(*args):
            result = process(*args)
            calls.append(True)
            if len(calls) == 2:
                self.other.write_text('changed during the final process evidence replay\n')
            return result
        with patch.object(features, '_process', side_effect=mutate_during_terminal_process):
            with self.assertRaisesRegex(graph.GraphError, 'material inputs changed'):
                features.record_review(self.evidence, prepared['request']['id'], prepared['request_sha256'],
                                       artifact['sha256'], artifact['path'])
        self.assertEqual(features.observe(self.evidence)['tasks'][0]['state'], 'REVIEW_PENDING')

    def test_changed_prerequisite_or_handoff_refuses_record(self):
        prepared = self.prepare()
        response = self.response(prepared)
        artifact = self.artifact('selection.review.json', response)
        self.selection['integration_handoff'] = {**self.integration, 'seq': 1}
        with self.assertRaisesRegex(graph.GraphError, 'owner, source or prerequisites changed'):
            features.record_review(self.evidence, prepared['request']['id'], prepared['request_sha256'],
                                   artifact['sha256'], artifact['path'])

    def test_captured_history_replays_refs_without_reading_current_repository(self):
        prepared = self.prepare()
        request = copy.deepcopy(prepared['request'])
        self.source.unlink()
        self.other.unlink()
        features.validate_request(request)
        request['input_images']['shared.txt']['bytes_base64'] = base64.b64encode(b'substituted').decode()
        with self.assertRaisesRegex(graph.GraphError, 'bytes changed'):
            features.validate_request(request)

    def test_schema_tampering_and_unsafe_artifact_aliases_fail_closed(self):
        with self.connect(self.evidence, writable=True) as db:
            db.execute('CREATE TABLE graph_feature_semantics (id TEXT)')
        with self.connect(self.evidence) as db:
            with self.assertRaisesRegex(graph.GraphError, 'schema changed'):
                features.control_snapshot(db)
        target = self.artifact('target.json', b'private evidence')
        alias = self.evidence / 'alias.json'
        alias.symlink_to(target['path'])
        with self.assertRaises(graph.GraphError):
            features._read_artifact(self.evidence, {**target, 'path': str(alias)})


if __name__ == '__main__':
    unittest.main()
