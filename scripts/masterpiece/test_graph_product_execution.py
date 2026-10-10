"""Synthetic product adapter conformance; never real product/sweep evidence.

Actual declaration, controller, handoff, scope, executor worker, SQLite joins,
workspace, review import and completion functions run. Canonical process authority
and setup prerequisites are explicitly synthetic; no Docker/product test runs.
Every disposable byte stays below this private candidate directory.
"""
import base64
import copy
import hashlib
import io
import itertools
import json
import os
import shutil
import subprocess
from pathlib import Path
import sys
import tempfile
import types
import unittest
import uuid
from unittest.mock import patch

# Disposable fixtures only; no private installation paths in registered tests.
HERE = Path(tempfile.gettempdir())
from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_product_tasks as products
from scripts.masterpiece import graph_product_declarations as declarations
from scripts.masterpiece import graph_admission as admission
from scripts.masterpiece import graph_scope_policy as policy
from scripts.masterpiece import graph_scopes as scopes
from scripts.masterpiece import graph_execution as execution
from scripts.masterpiece import graph_product_execution as product
from scripts.masterpiece import graph_completion as completion
from scripts.masterpiece import graph_bootstrap as bootstrap
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_authorities as authorities
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece import graph_repairs as repairs
from scripts.masterpiece import control_plane as canonical


class ProductIntegration(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='SYNTHETIC-NONQUALIFYING-', dir=HERE)
        self.addCleanup(self.tmp.cleanup)
        self.home = Path(self.tmp.name).resolve()
        self.root, self.directory, self.round = [self.home / name for name in ('repo', 'evidence', 'review')]
        for path in (self.root, self.directory, self.round):
            path.mkdir(mode=0o700)
        self.write('backend/src/synthetic.ts', b'original\n')
        self.write('backend/src/second.ts', b'original second\n')
        self.write('backend/src/synthetic.spec.ts', b'SYNTHETIC TEST INPUT, NOT PRODUCT PROOF\n')
        self.write('AGENTS.md', b'SYNTHETIC ONLY\n')
        self.write('scripts/masterpiece/lifecycle-contract.json', b'{}\n')
        for path in declarations.RECIPE_INPUTS:
            self.write(path, b'SYNTHETIC RECIPE SOURCE\n')
        self.write('outside.txt', b'preserve\n')
        text = 'SYNTHETIC ONLY\nBoundary\nJEST-CASE backend/src/synthetic.spec.ts::synthetic exact case\n' + '\n'.join(sorted(declarations.TRACE))
        self.write('docs/spec.md', text.encode())
        ref = lambda anchor: {'path': 'docs/spec.md', 'sha256': hashlib.sha256(text.encode()).hexdigest(), 'anchor': anchor}
        task = {'id': 'PRODUCT-SYNTHETIC', 'title': 'Synthetic task', 'work_kind': products.DEVELOPMENT_KIND,
            'authority': 'engineering', 'package': 'D1', 'requires': ['GRAPH-SETUP', 'BLUEPRINT-SEMANTICS'],
            'requirement_ids': ['REQ-SYNTHETIC'], 'input_paths': ['docs/spec.md', *declarations.RECIPE_INPUTS],
            'write_paths': ['backend/src/synthetic.ts', 'backend/src/second.ts'],
            'trace': {key: ref(key) for key in declarations.TRACE}, 'verification_recipe': declarations.RECIPE,
            'ac_map': [{'requirement_id': 'REQ-SYNTHETIC', 'acceptance_id': 'AC-SYNTHETIC',
                        'verification': ref('JEST-CASE backend/src/synthetic.spec.ts::synthetic exact case')}]}
        self.task = task
        boundary = {'package': 'D1', 'authority': 'engineering', 'requirement_ids': task['requirement_ids'],
                    'input_paths': task['input_paths'], 'write_paths': task['write_paths'],
                    'requires': task['requires'], 'source': ref('Boundary')}
        self.write(products.DEVELOPMENT_PATH, json.dumps({'schema_version': 1, 'kind': 'PRODUCT_TASK_DECLARATIONS', 'tasks': [task]}).encode())
        self.write(products.BOUNDARIES_PATH, json.dumps({'schema_version': 1, 'kind': 'PRODUCT_TASK_BOUNDARIES', 'boundaries': [boundary]}).encode())
        def node(key, kind='task', payload=None):
            return {'id': key, 'kind': kind, 'authority': 'engineering', 'priority': 50, 'gaps': [], 'payload': payload or {}}
        self.base = {'schema_version': 1, 'execution': 'DECLARATION_ONLY', 'nodes': [
            node('D1'), node('GRAPH-SETUP'), node('BLUEPRINT-SEMANTICS', 'gate'), node('BLUEPRINT-RECONCILIATION'),
            node('GRAPH-TASKS', payload={'write_paths': []}),
            node('GRAPH-PROJECTION', 'gate', {'check': 'graph-projection-v1'}),
            node('GRAPH-RUNTIME', 'gate', {'check': 'graph-runtime-v1'}),
            node('REQ-SYNTHETIC', 'requirement', {'acceptance_ids': 'AC-SYNTHETIC', 'disposition': 'ACCEPTED'}),
            node('AC-SYNTHETIC', 'acceptance', {'requirement_ids': ['REQ-SYNTHETIC']})], 'edges': [
                {'from': 'GRAPH-RUNTIME', 'to': 'GRAPH-PROJECTION', 'type': 'requires'},
                {'from': 'BLUEPRINT-SEMANTICS', 'to': 'BLUEPRINT-RECONCILIATION', 'type': 'requires'}]}
        self.base['execution'] = next(iter(graph.EXECUTION_MODES))
        workspace.git(self.root, 'init', '-q')
        workspace.git(self.root, 'add', '.')
        workspace.git(self.root, '-c', 'user.name=Synthetic', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'synthetic initial')
        self.s0 = workspace.snapshot(self.root)
        self.identity = {'receipt_sha256': '1' * 64, 'authorized_review_evidence_sha256': '2' * 64,
            'subject_id': 'synthetic-subject', 'matrix_id': 'synthetic-matrix', 'review_id': 'synthetic-review',
            'source': {'head': self.s0['git']['head'], 'fingerprint': graph.digest(self.s0)}, 'binding': {'synthetic': True}}
        self.ref = {'round_dir': str(self.round), 'receipt_sha256': '1' * 64}
        self.current = True
        self.available = True
        self.fault = None
        self.env = {'synthetic': 'UNABLE-TO-QUALIFY-PRODUCT-OR-SWEEPS',
                    'tools': {'node': {'path': '/SYNTHETIC/node'}, 'docker': {'path': '/SYNTHETIC/docker'}}}
        # Synthetic prior-task authorization for this preexisting product mechanics fixture.
        # NativeTaskStartTests exercise the unpatched actual producer/consumer.
        self.patch(admission, 'proposal_task_start', lambda *a, **k: None)
        self.patch(graph, 'ROOT', self.root)
        self.patch(runtime, 'ROOT', self.root)
        self.patch(graph, 'build', self.build)
        self.patch(runtime, 'group_alive', lambda group: False)  # No signals, even signal 0.
        self.patch(bootstrap, 'observe', lambda *a, **k: {'state': 'CURRENT_ENGINEERING_EVIDENCE', 'id': 'GRAPH-TASKS'})
        self.patch(completion, '_observe_local', self.local)
        self.patch(runtime, 'observe', self.local_checks)
        self.patch(authorities, 'convergence', lambda *a: {})
        self.patch(authorities, 'blueprint_review', self.blueprint)
        self.patch(authorities, 'assert_current', self.assert_current)
        self.patch(authorities, 'status', self.authority_status)
        self.patch(canonical, 'validate_blueprint_review_receipt', self.replay_current)
        self.patch(canonical, 'validate_blueprint_review_readiness', lambda *a: {'bound_files': []})
        self.patch(canonical, '_blueprint_review_input_captures', lambda *a: (b'SYNTHETIC MANIFEST', b'SYNTHETIC BLUEPRINT', {}, []))
        self.patch(canonical, 'RetainedFileCapture', lambda *a: SyntheticCapture())
        self.patch(canonical, 'RetainedTreeCapture', lambda *a: SyntheticCapture())
        self.patch(canonical, '_validate_blueprint_review_execution_contract_value', lambda *a: {'protocol': {'runtime': {}}})
        self.patch(canonical, '_capture_blueprint_runtime', lambda *a: (None, {}))
        self.patch(canonical, '_load_blueprint_runtime', lambda *a: (None, None))
        self.patch(canonical, '_validate_blueprint_review_evidence_core', lambda **k: self.identity.copy())
        self.patch(product, 'environment', lambda: self.env.copy())
        self.real_popen = execution.subprocess.Popen
        self.patch(execution.subprocess, 'Popen', self.spawn)
        self.patch(runtime, 'admitted', lambda d, a, s: a is not None and a['state'] == 'PASSED' and a['binding'] == s and a['exit_code'] == 0)
        # Keep actual product artifact parser and joined replay. Only canonical
        # backend subprocess execution is a fixture (no real product check).
        self.real_run = subprocess_run = product.subprocess.run
        def run(argv, **kwargs):
            if 'canonical-backend-verification.mjs' in ' '.join(map(str, argv)):
                return types.SimpleNamespace(returncode=0, stdout=b'SYNTHETIC backend check\n')
            return subprocess_run(argv, **kwargs)
        self.patch(product.subprocess, 'run', run)
        runtime.initialize(self.directory)
        execution.initialize(self.directory)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('CREATE TABLE graph_completion (id TEXT PRIMARY KEY, task TEXT NOT NULL, request TEXT NOT NULL, request_sha TEXT NOT NULL, response TEXT, response_sha TEXT)')
        self.active = handoffs.assign(self.directory, 'synthetic-owner', expected_graph=graph.digest(self.build()), review_round=self.ref)['active']

    def patch(self, obj, name, value):
        context = patch.object(obj, name, value)
        context.start()
        self.addCleanup(context.stop)

    def write(self, name, raw):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(raw)

    def build(self, *args, **kwargs):
        value = copy.deepcopy(self.base)
        products.project_development(self.root, value, graph.read_source, graph.strict_json, graph.validate, graph.GraphError)
        return value

    def local(self, *args, **kwargs):
        return {'tasks': [{'id': key, 'state': 'CURRENT_ENGINEERING_COMPLETION', 'synthetic': True}
                          for key in ('GRAPH-SETUP', 'BLUEPRINT-RECONCILIATION')] if self.available else [],
                'available': {'GRAPH-SETUP': '3' * 64, 'BLUEPRINT-RECONCILIATION': '4' * 64} if self.available else {},
                'binding': runtime.binding(self.build()), 'exclusions': completion.EXCLUSIONS,
                'implementation_authority': False, 'product_complete': False}

    def local_checks(self, *args, **kwargs):
        return {'checks': [{'id': key, 'state': 'VERIFIED_LOCAL_CHECK', 'attempt': 'SYNTHETIC'} for key in execution.PLAN],
                'binding': runtime.binding(self.build()), 'live_process_attempts': []}

    def assert_current(self, *args):
        if not self.current or workspace.snapshot(self.root) != self.s0:
            raise graph.GraphError('SYNTHETIC canonical source stale')

    def blueprint(self, *args):
        self.assert_current()
        return {'BLUEPRINT-SEMANTICS': {**self.identity, 'blueprint_review_reference': self.ref, '_source_paths': []}}

    def replay_current(self, *args, **kwargs):
        self.assert_current()
        return self.identity.copy()

    def authority_status(self, *args, **kwargs):
        try:
            return authorities.project(self.build(), self.blueprint(), [])
        except graph.GraphError as error:
            return authorities.project(self.build(), {}, [{'reason': str(error)}])

    def proposal(self, both=False):
        changes = [{'path': 'backend/src/synthetic.ts', 'after_base64': base64.b64encode(b'after\n').decode()}]
        if both:
            changes.append({'path': 'backend/src/second.ts', 'after_base64': base64.b64encode(b'second after\n').decode()})
        return admission.prepare(self.directory, 'synthetic-owner', self.active['id'], 0, {'changes': changes})

    def request(self, both=False):
        return scopes.create(self.directory, 'synthetic-owner', self.active['id'], 0, 'synthetic-independent', self.proposal(both))

    def response(self, requested):
        r = requested['request']
        response = {'request_id': r['id'], 'request_sha256': requested['request_sha256'], 'reviewer': r['reviewer'],
            'decision': 'ACCEPT', 'changes': [{'path': c['path'], 'before': policy.image_digest(c['before']), 'after': policy.image_digest(c['after']),
                'preservation': 'PRESERVED' if c['dirty_preservation_review_required'] else 'NOT_APPLICABLE',
                'reason': 'SYNTHETIC per-change review'} for c in r['proposal']['capsule']['changes']],
            'findings': [], 'limitations': [], 'exclusions': policy.exclusions(r)}
        if policy.product_request(r):
            response['product_assessment'] = {'authority_sha256': graph.digest(r['product_authority']),
                'product_binding_sha256': graph.digest(r['proposal']['product_binding']),
                **{key: 'SYNTHETIC independent assessment' for key in ('scope_fit', 'prerequisite_fit', 'trace_fit', 'recipe_fit', 'falsifier')}}
        if 'recovery' in r:
            response['recovery_assessment'] = {'recovery_sha256': graph.digest(r['recovery']), 'purpose': 'RESTORE_TO_REVIEW',
                                              'preservation': 'SYNTHETIC outside preservation', 'falsifier': 'SYNTHETIC wrong bytes'}
        return response

    def record(self, requested, response=None):
        path = self.directory / ('review-' + str(uuid.uuid4()) + '.json')
        raw = json.dumps(response or self.response(requested)).encode()
        path.write_bytes(raw)
        return scopes.record_review(self.directory, requested['request']['id'], requested['request_sha256'], hashlib.sha256(raw).hexdigest(), path)

    def spawn(self, argv, **kwargs):
        if argv[0] == '/usr/bin/git':
            return self.real_popen(argv, **kwargs)
        fixture = self
        class Process:
            pid = 424242
            returncode = None
            def communicate(self, input=None, timeout=None):
                if input is not None:
                    fixture.assertIsNone(timeout, "product/publication completion has no elapsed deadline")
                try:
                    with patch.object(execution.os, 'getpid', return_value=self.pid), patch.object(execution.os, 'getpgrp', return_value=self.pid), patch.object(sys, 'stdin', io.StringIO(input.decode())):
                        if '--execution-id' in argv:
                            key = argv[argv.index('--execution-id') + 1]
                            dispatch = argv[argv.index('--dispatch') + 1]
                            with patch.object(execution, 'point', side_effect=lambda name: fixture.failpoint(name)):
                                execution.worker(fixture.directory, key, dispatch, ())
                        else:
                            # Internal product dispatch now explicitly carries
                            # inherited lease descriptors after the attempt ID.
                            for fd in map(int, argv[-1].split(',')):
                                os.fstat(fd)
                            run = fixture.directory / argv[-2]
                            fixture.synthetic_artifacts(run)
                    self.returncode = 0
                except (ValueError, OSError) as error:
                    kwargs['stdout'].write(str(error).encode())
                    self.returncode = 1
                kwargs['stdout'].write(b'\nSYNTHETIC adapter process; no product verification\n')
                return b'', b''
            def poll(self):
                return self.returncode
        return Process()

    def failpoint(self, name):
        if name == self.fault:
            raise graph.GraphError('SYNTHETIC interruption')

    def synthetic_artifacts(self, run):
        cases = {'success': True, 'numFailedTests': 0, 'numPendingTests': 0, 'numTodoTests': 0,
            'numFailedTestSuites': 0, 'numPendingTestSuites': 0, 'numTotalTests': 1, 'numPassedTests': 1,
            'testResults': [{'name': '/app/src/synthetic.spec.ts', 'status': 'passed', 'assertionResults': [
                {'fullName': 'synthetic exact case', 'status': 'passed', 'failureMessages': []}]}]}
        (run / 'cases.json').write_text(json.dumps(cases))
        (run / 'backend.log').write_bytes(b'SYNTHETIC canonical backend log\n')
        (run / 'backend.json').write_text(json.dumps({'result': 'PASS', 'profile': 'backend-clean-no-app-env-v1',
            'logFile': 'backend.log', 'logSha256': hashlib.sha256((run / 'backend.log').read_bytes()).hexdigest()}))
        (run / 'recipe.log').write_bytes(b'SYNTHETIC fixed recipe log\n')
        (run / 'build.json').write_text(json.dumps({'kind': 'BACKEND_BUILD_V1', 'files': [
            {'path': 'dist/main.js', 'sha256': '9' * 64, 'mode': 0o644}], 'openapi_sha256': '8' * 64}))
        (run / 'commands.json').write_text(json.dumps([{'argv': argv, 'exit_code': 0} for argv in product.commands(self.root, run, self.env)]))

    def apply(self, request):
        return execution.apply(self.directory, 'synthetic-owner', self.active['id'], 0, request['request']['id'])

    def close(self, request):
        return scopes.close(self.directory, 'synthetic-owner', self.active['id'], 0, request['request']['id'], 'SYNTHETIC explicit close')

    def joined_graph_check(self, key, task):
        # Actual public execution.check invokes the canonical reservation path;
        # graph battery execution is explicitly excluded and doubled here.
        def execute_locked(directory, descriptor, selected, retry=False, join=None):
            identifier = str(uuid.uuid4())
            attempt = {'id': identifier, 'task': selected, 'binding': join['plan']['source']}
            with runtime.connect(directory, writable=True) as db:
                db.execute('BEGIN IMMEDIATE')
                repairs.ensure_attempt_epochs(db)
                epoch = repairs.recovery_epoch(db)
                db.execute('INSERT INTO attempts VALUES (?,?,?,?,0,NULL,NULL,NULL)', (identifier, selected, attempt['binding'], 'PASSED'))
                db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)', (identifier, epoch))
                execution.reserve_check(db, join, attempt, epoch)
            return {'attempt': identifier}
        with patch.object(runtime, 'execute_locked', side_effect=execute_locked):
            return execution.check(self.directory, 'synthetic-owner', self.active['id'], 0, key, task)

    def finish_checks(self, key):
        for task in execution.PLAN:
            self.joined_graph_check(key, task)
        result = execution.check(self.directory, 'synthetic-owner', self.active['id'], 0, key, product.CHECK)
        self.assertEqual(result['check']['state'], 'PASSED', result)
        return result

    def test_public_declaration_admission_application_checks_completion_next(self):
        request = self.request()
        self.assertEqual(self.record(request)['state'], 'IMPLEMENT_EXACT_SCOPE')
        key = self.apply(request)['executions'][0]['id']
        self.assertEqual((self.root / 'backend/src/synthetic.ts').read_bytes(), b'after\n')
        self.assertEqual(self.apply(request)['executions'][0]['id'], key)
        with self.assertRaises(graph.GraphError):
            execution.check(self.directory, 'synthetic-owner', self.active['id'], 0, key, product.CHECK)
        self.close(request)
        self.assertRaises(graph.GraphError, self.blueprint)
        self.finish_checks(key)
        before = runtime.rows(self.directory)
        reused = execution.check(self.directory, 'synthetic-owner', self.active['id'], 0, key, product.CHECK)
        self.assertIn('reused', reused['check'])
        self.assertEqual(runtime.rows(self.directory), before)
        requested = completion.prepare(self.directory, 'synthetic-owner', 'synthetic-completion-reviewer', self.active['id'], 0, self.task['id'])
        r = requested['request']
        response = {'request_id': r['id'], 'request_sha256': requested['request_sha256'], 'reviewer': r['reviewer'],
            'binding': r['binding'], 'exclusions': r['exclusions'], 'findings': [], 'in_scope_limitations': [],
            'product_evidence_sha256': graph.digest(r['product_evidence']), 'criteria': [
                {'id': ac, 'boundary': 'SYNTHETIC AC boundary', 'evidence': 'SYNTHETIC executed case inspection',
                 'falsifier': 'SYNTHETIC wrong artifact', 'tests': r['tests'][ac], 'scopes': [r['product_evidence']['scope']]} for ac in r['criteria']]}
        path = self.directory / 'completion-independent.json'
        path.write_text(json.dumps(response))
        result = completion.record_review(self.directory, r['id'], requested['request_sha256'], hashlib.sha256(path.read_bytes()).hexdigest(), path)
        self.assertEqual(result['state'], 'CURRENT_ENGINEERING_COMPLETION', result)
        self.assertEqual(controller.next_work(self.directory)['action'], 'RELEASE_EVIDENCED_HANDOFF')
        with self.assertRaises(graph.GraphError):
            self.request()  # Old S0 is never new scope authority on S1.
        handoffs.append(self.directory, self.active['id'], 'synthetic-owner', 0, 'RELEASED', {'reason': 'SYNTHETIC explicit release'})
        self.assertEqual(next(t for t in completion.observe(self.directory)['tasks'] if t['id'] == self.task['id'])['state'], 'CURRENT_ENGINEERING_COMPLETION')
        self.assertEqual(controller.next_work(self.directory)['action'], 'BLOCKED')
        # A clean new HEAD does not magically refresh prior exact-source checks.
        workspace.git(self.root, 'add', 'backend/src/synthetic.ts')
        workspace.git(self.root, '-c', 'user.name=Synthetic', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'synthetic settlement')
        self.assertEqual(next(t for t in completion.observe(self.directory)['tasks'] if t['id'] == self.task['id'])['state'], 'NOT_ADMITTED')
        self.assertEqual(controller.next_work(self.directory)['action'], 'BLOCKED')
        self.assertFalse(result['product_complete'])

    def test_product_timeout_uses_owned_cleanup_and_cannot_complete(self):
        requested=self.request();self.record(requested)
        key=self.apply(requested)['executions'][0]['id'];self.close(requested)
        for task in execution.PLAN:self.joined_graph_check(key,task)
        class TimeoutProcess:
            pid=424249
            returncode=None
            def communicate(self,*args,**kwargs):raise subprocess.TimeoutExpired('synthetic fixed product',1)
        process=TimeoutProcess();cleaned=[]
        def spawn(argv,**kwargs):
            return self.real_popen(argv,**kwargs) if argv[0]=='/usr/bin/git' else process
        def cleanup(value,group):
            cleaned.append((value,group));value.returncode=-9
        with patch.object(product.subprocess,'Popen',side_effect=spawn),patch.object(runtime,'stop_owned_worker',side_effect=cleanup):
            result=execution.check(self.directory,'synthetic-owner',self.active['id'],0,key,product.CHECK)
        self.assertEqual(cleaned,[(process,process.pid)])
        self.assertEqual(result['check']['state'],'INDETERMINATE')
        with self.assertRaises(graph.GraphError):
            completion.prepare(self.directory,'synthetic-owner','synthetic-independent',self.active['id'],0,self.task['id'])

    def test_rejected_owner_stale_pending_requirements_and_recipe_refuse(self):
        with self.assertRaises(graph.GraphError):
            scopes.create(self.directory, 'wrong-owner', self.active['id'], 0, 'separate', self.proposal())
        with self.assertRaises(graph.GraphError):
            scopes.create(self.directory, 'synthetic-owner', self.active['id'], 0, 'synthetic-owner', self.proposal())
        self.current = False
        with self.assertRaises(graph.GraphError):
            self.request()
        self.current = True
        self.available = False
        with self.assertRaises(graph.GraphError):
            self.request()
        self.available = True
        request = self.request()
        response = self.response(request)
        response.update(decision='REJECT', findings=['SYNTHETIC explicit rejection'])
        self.assertEqual(self.record(request, response)['state'], 'SCOPE_REVIEW_REJECTED')
        with self.assertRaises(graph.GraphError):
            self.record(request)
        with self.assertRaises(graph.GraphError):
            self.apply(request)

    def test_partial_inverse_preserves_outside_and_original_git(self):
        request = self.request(both=True)
        self.record(request)
        self.fault = 'after_publish:0'
        result = self.apply(request)
        self.assertEqual(result['executions'][0]['state'], 'PARTIALLY_APPLIED')
        self.close(request)
        self.write('outside.txt', b'new unrelated dirty bytes\n')
        recovery_input = {'origin_scope': request['request']['id'], 'clause': 'INV-VERIFY-052', 'diagnosis': 'SYNTHETIC interrupted publication'}
        proposal = repairs.prepare_recovery(self.directory, 'synthetic-owner', self.active['id'], 0, recovery_input, {'before_images': []})
        inverse = scopes.create(self.directory, 'synthetic-owner', self.active['id'], 0, 'synthetic-inverse-reviewer', proposal, recovery=recovery_input)
        self.record(inverse)
        self.fault = None
        self.assertEqual(self.apply(inverse)['executions'][0]['state'], 'MATCHES_PROPOSAL')
        self.close(inverse)
        self.assertEqual((self.root / 'backend/src/synthetic.ts').read_bytes(), b'original\n')
        self.assertEqual((self.root / 'outside.txt').read_bytes(), b'new unrelated dirty bytes\n')
        self.assertEqual(workspace.snapshot(self.root)['git'], self.s0['git'])
        with runtime.connect(self.directory) as db:
            self.assertTrue(repairs.recovery_links(db))
            self.assertEqual(graph.strict_json(scopes.rows(db)[0]['closure'])['application']['state'], 'PARTIALLY_APPLIED')

    def test_terminal_revocation_before_first_publication_preserves_baseline(self):
        requested = self.request()
        self.record(requested)
        def revoke(name):
            if name == 'before_publish:0':
                self.current = False
        self.failpoint = revoke
        result = self.apply(requested)
        self.assertEqual(result['executions'][0]['state'], 'NOT_APPLIED')
        self.assertEqual(workspace.snapshot(self.root), self.s0)
        self.assertEqual(self.apply(requested)['executions'][0]['id'], result['executions'][0]['id'])

    def test_closed_variants_and_pending_requirements_cannot_borrow_authority(self):
        requested = self.request()
        for key in ('kind', 'product_authority'):
            invalid = copy.deepcopy(requested['request'])
            invalid.pop(key)
            self.assertRaises(graph.GraphError, policy.review, self.response(requested), invalid, graph.digest(invalid))
        response = self.response(requested)
        response['product_assessment']['authority_sha256'] = '0' * 64
        self.assertRaises(graph.GraphError, self.record, requested, response)
        self.close(requested)
        requirement = next(n for n in self.base['nodes'] if n['id'] == 'REQ-SYNTHETIC')
        requirement['payload']['disposition'] = 'PENDING_OWNER_DECISION'
        with self.assertRaisesRegex(graph.GraphError, 'pending product requirements'):
            admission.product_authority(self.directory, self.proposal())

    def test_exact_case_artifact_and_failed_attempt_cannot_complete(self):
        requested = self.request()
        self.record(requested)
        key = self.apply(requested)['executions'][0]['id']
        self.close(requested)
        result = self.finish_checks(key)
        identifier = result['check']['attempt']
        run = self.directory / identifier
        original = (run / 'cases.json').read_bytes()
        (run / 'cases.json').write_bytes(b'{}')
        with self.assertRaises(graph.GraphError):
            completion.prepare(self.directory, 'synthetic-owner', 'synthetic-reviewer', self.active['id'], 0, self.task['id'])
        (run / 'cases.json').write_bytes(original)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('UPDATE attempts SET state=?,exit_code=? WHERE id=?', ('FAILED', 1, identifier))
        self.assertEqual(controller.next_work(self.directory)['action'], 'PREPARE_EXACT_RECOVERY')
        with self.assertRaises(graph.GraphError):
            execution.check(self.directory, 'synthetic-owner', self.active['id'], 0, key, product.CHECK)
        with self.assertRaises(graph.GraphError):
            completion.prepare(self.directory, 'synthetic-owner', 'synthetic-reviewer', self.active['id'], 0, self.task['id'])

    def test_case_parser_rejects_skipped_partial_duplicate_and_missing_case(self):
        run = self.home / 'case-fixture'
        run.mkdir()
        self.synthetic_artifacts(run)
        good = json.loads((run / 'cases.json').read_text())
        self.assertEqual(len(product.cases_from_jest(good)), 1)
        for field, value in [('numPendingTests', 1), ('success', False), ('numTotalTests', 2), ('testResults', [])]:
            with self.subTest(field=field), self.assertRaises(graph.GraphError):
                product.cases_from_jest({**good, field: value})
        bad = copy.deepcopy(good)
        bad['numTotalTests'] = bad['numPassedTests'] = 2
        bad['testResults'][0]['assertionResults'] *= 2
        self.assertRaises(graph.GraphError, product.cases_from_jest, bad)
        node = self.build()['nodes'][-1]
        node = graph.validate(self.build())[0][self.task['id']]
        for path in ('apps/flutter/lib/main.dart', 'apps/portal/src/a.ts', 'apps/marketing/src/a.ts', 'packages/shared/a.ts', 'supabase/migrations/x.sql'):
            bad = copy.deepcopy(node)
            bad['payload']['write_paths'].append(path)
            with self.subTest(path=path), self.assertRaisesRegex(graph.GraphError, 'missing fixed surface'):
                product.recipe(bad)

    def test_typed_product_descendant_renews_only_actual_bootstrap_ancestry(self):
        value = self.build()
        graph.validate(value)[0]['GRAPH-TASKS']['payload']['package'] = 'GRAPH-SETUP'
        value['edges'].extend([{'from': 'GRAPH-TASKS', 'to': 'GRAPH-RUNTIME', 'type': 'requires'},
                               {'from': 'GRAPH-SETUP', 'to': 'GRAPH-TASKS', 'type': 'requires'}])
        record = {'node': self.task['id'], 'released': False}
        bootstrap.permitted_handoff(record, value)
        bad = copy.deepcopy(value)
        graph.validate(bad)[0][self.task['id']]['authority'] = 'owner'
        self.assertRaises(graph.GraphError, bootstrap.permitted_handoff, record, bad)
        bad = copy.deepcopy(value)
        bad['edges'] = [e for e in bad['edges'] if not (e['from'] == 'GRAPH-SETUP' and e['to'] == 'GRAPH-TASKS')]
        self.assertRaises(graph.GraphError, bootstrap.permitted_handoff, record, bad)
        bad = copy.deepcopy(value)
        graph.validate(bad)[0][self.task['id']]['payload']['borrowed_approval'] = True
        self.assertRaises(graph.GraphError, bootstrap.permitted_handoff, record, bad)
        self.assertRaises(graph.GraphError, bootstrap.permitted_handoff, {**record, 'released': True}, value)


class SurfaceRecipes(unittest.TestCase):
    """Small process doubles exercise real dispatch/materialize/parse/replay.

    These tests prove adapter refusal/conformance only. Their fictional phone,
    database, suite and build observations can never qualify product evidence.
    """
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='SYNTHETIC-SURFACES-', dir=HERE)
        self.addCleanup(self.tmp.cleanup)
        self.home = Path(self.tmp.name).resolve()
        self.root = self.home / 'source'
        self.root.mkdir()
        self.env = {'tools': {key: {'path': '/SYNTHETIC/' + key} for key in
            ('node', 'pnpm', 'python3', 'flutter', 'dart', 'java', 'npx', 'docker')},
            'flutter': {'metadata': {'frameworkRevision': 'a' * 40, 'dartSdkVersion': '3.12.2'}, 'files': {}},
            'backend': {'tools': {'node': {'path': '/SYNTHETIC/node'}, 'docker': {'path': '/SYNTHETIC/docker'}}},
            'synthetic': 'NOT PRODUCT PROOF'}
        files = ['apps/portal/src/unit.test.ts', 'apps/portal/e2e/offline.spec.ts',
            'apps/portal/e2e/pwa-critical-precache.check.ts', 'apps/marketing/src/lib/constants.test.ts',
            'apps/marketing/e2e/page.spec.ts', 'apps/flutter/test/unit_test.dart',
            'apps/flutter/integration_test/device_test.dart', 'packages/dart-sdk/test/generated_contract_routing_test.dart',
            'packages/dart-sdk/tool/contract_surface.test.mjs', 'scripts/mobile-dart-sdk/extract-mobile-openapi.test.mjs',
            'supabase/migrations/tests/synthetic.test.mjs', 'backend/src/synthetic.spec.ts',
            'supabase/migrations/20260910120000_synthetic.sql', *product.SPEC_PATHS, *product.CONTRACTS]
        for name in files:
            self.put(self.root / name, b'SYNTHETIC SOURCE ONLY\n')
        self.snapshot = {'files': {str(p.relative_to(self.root)): workspace.identity(p) for p in self.root.rglob('*') if p.is_file()},
                         'git': {'object_format': 'sha1'}, 'root': str(self.root)}
        self.patch(graph, 'ROOT', self.root)
        self.patch(workspace, 'snapshot', lambda root: copy.deepcopy(self.snapshot))
        self.real_execute_step = product.execute_step
        self.patch(product, 'execute_step', self.process_double)
        self.real_specification_cases = product.specification_cases
        self.patch(product, 'specification_cases', self.spec_double)
        original = product.fixed_worker
        def worker(root, run, captured, node=None):
            if node is None:
                fake = types.SimpleNamespace(root=root, env=captured)
                ProductIntegration.synthetic_artifacts(fake, run)
                return json.loads((run / 'commands.json').read_text())
            return original(root, run, captured, node)
        self.patch(product, 'fixed_worker', worker)
        real = product.subprocess.run
        def process(argv, **kw):
            if 'canonical-backend-verification.mjs' in ' '.join(argv):
                return types.SimpleNamespace(returncode=0, stdout=b'SYNTHETIC canonical check')
            return real(argv, **kw)
        self.patch(product.subprocess, 'run', process)

    def patch(self, obj, name, value):
        context = patch.object(obj, name, value)
        context.start()
        self.addCleanup(context.stop)

    @staticmethod
    def put(path, content):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)

    def declaration(self, recipe, paths, anchor):
        ref = {'path': 'docs/product/PRODUCT_SPEC.md', 'sha256': 'a' * 64, 'anchor': anchor}
        payload = {'id': 'PRODUCT-SYNTHETIC', 'title': 'Synthetic only', 'authority': 'engineering',
            'work_kind': products.DEVELOPMENT_KIND, 'package': 'D1' if recipe == product.SPECIFICATION else 'D2',
            'requires': ['GRAPH-SETUP', 'BLUEPRINT-SEMANTICS'], 'requirement_ids': ['REQ-SYNTHETIC'],
            'input_paths': ['docs/product/PRODUCT_SPEC.md'], 'write_paths': paths,
            'verification_recipe': recipe, 'trace': {key: ref for key in declarations.TRACE},
            'ac_map': [{'requirement_id': 'REQ-SYNTHETIC', 'acceptance_id': 'AC-SYNTHETIC', 'verification': ref}],
            'declaration_binding': {}}
        return {'id': payload['id'], 'kind': 'task', 'authority': 'engineering', 'payload': payload}

    @staticmethod
    def dart_stream(file, title='synthetic case'):
        return [{'type': 'suite', 'suite': {'id': 0, 'path': file}},
                {'type': 'testStart', 'test': {'id': 1, 'suiteID': 0, 'name': title, 'metadata': {'skip': False}}},
                {'type': 'testDone', 'testID': 1, 'result': 'success', 'skipped': False, 'hidden': False},
                {'type': 'done', 'success': True}]

    @staticmethod
    def node_stream(file):
        return [{'type': 'test:pass', 'data': {'name': 'synthetic case', 'file': file, 'details': {'type': 'test'}}},
                {'type': 'test:summary', 'data': {'success': True, 'counts': {'tests': 1, 'passed': 1,
                    'failed': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}}}]

    @staticmethod
    def browser(file):
        return {'stats': {'expected': 1, 'unexpected': 0, 'skipped': 0, 'flaky': 0}, 'errors': [],
            'suites': [{'title': file, 'file': file, 'specs': [{'title': 'synthetic case', 'file': file, 'ok': True,
                'tests': [{'projectName': 'chromium', 'expectedStatus': 'passed', 'status': 'expected',
                           'results': [{'retry': 0, 'status': 'passed', 'errors': []}]}]}]}]}

    def process_double(self, step, work, run, captured):
        # Every command was generated by the actual dispatcher. The process
        # boundary alone is doubled; output is deliberately marked synthetic.
        stdout = b'SYNTHETIC PROCESS OUTPUT; NOT PRODUCT PROOF\n'
        if step.output and step.output.endswith('.jsonl'):
            file = {'precache.jsonl': 'apps/portal/e2e/pwa-critical-precache.check.ts',
                'marketing-node.jsonl': 'apps/marketing/src/lib/constants.test.ts',
                'sdk-node.jsonl': 'packages/dart-sdk/tool/contract_surface.test.mjs',
                'migration.jsonl': 'supabase/migrations/tests/synthetic.test.mjs',
                'flutter.jsonl': 'apps/flutter/test/unit_test.dart',
                'sdk-dart.jsonl': 'packages/dart-sdk/test/generated_contract_routing_test.dart'}[step.output]
            stream = self.dart_stream(file) if 'dart' in step.output or step.output == 'flutter.jsonl' else self.node_stream(file)
            stdout = b'\n'.join(json.dumps(row).encode() for row in stream)
        if step.output and step.output.endswith('-browser.json'):
            stdout = json.dumps(self.browser('apps/portal/e2e/offline.spec.ts' if step.output.startswith('portal')
                               else 'apps/marketing/e2e/page.spec.ts')).encode()
        self.put(run / (step.output or step.name + '.stdout'), stdout)
        self.put(run / (step.name + '.stderr'), b'')
        if step.name == 'portal-cases':
            value = {'success': True, 'numFailedTests': 0, 'numPendingTests': 0, 'numTodoTests': 0,
                'numFailedTestSuites': 0, 'numPendingTestSuites': 0, 'numTotalTests': 1, 'numPassedTests': 1,
                'testResults': [{'name': str(work / 'apps/portal/src/unit.test.ts'), 'status': 'passed',
                    'assertionResults': [{'fullName': 'synthetic case', 'status': 'passed', 'failureMessages': []}]}]}
            self.put(run / 'portal.json', json.dumps(value).encode())
        outputs = {'portal-build': ['apps/portal/dist/index.html', 'apps/portal/dist/sw.js'],
            'marketing-build': ['apps/marketing/.next/BUILD_ID', 'apps/marketing/.next/server/page.js', 'apps/marketing/.next/static/page.js'],
            'shared-build': ['packages/shared/dist/index.js'],
            'flutter-apk': ['apps/flutter/build/app/outputs/flutter-apk/app-debug.apk'],
            'flutter-bundle': ['apps/flutter/build/app/outputs/bundle/release/app-release.aab'],
            'flutter-ios': ['apps/flutter/build/ios/iphoneos/Runner.app/Runner'],
            'flutter-cases': ['apps/flutter/coverage/lcov.info'],
            'legacy-sdk-dependencies': ['packages/dart-sdk/pubspec.lock'],
            'legacy-sdk-freshness': ['packages/dart-sdk/lib/api.dart'],
            'mobile-sdk-freshness': ['packages/dart-sdk/mobile/lib/api.dart']}
        for path in outputs.get(step.name, []):
            self.put(work / path, b'SYNTHETIC ARTIFACT; NOT PRODUCT PROOF\n')
        return {'name': step.name, 'argv': list(step.argv), 'cwd': step.cwd,
            'environment': {**product.private_environment(run, captured), **dict(step.variables)}, 'exit_code': 0,
            'stdout': step.output or step.name + '.stdout', 'stderr': step.name + '.stderr'}

    @staticmethod
    def spec_double(work, node):
        return {'cases': ['SPEC-CASE ' + case for case in product.SPEC_CASES],
                'structure': {'synthetic': True}, 'documents': product.artifact_tree(work, sorted(product.SPEC_PATHS))}

    def execute(self, node):
        run = self.home / str(uuid.uuid4())
        run.mkdir(mode=0o700)
        attempt = {'id': run.name, 'binding': 'SYNTHETIC-S1'}
        commands = product.fixed_worker(self.root, run, self.env, node)
        value = product.report(run, attempt, node, self.env, commands)
        self.assertEqual(value, product.report(run, attempt, node, self.env, commands))
        return run, attempt, commands, value

    def exercise(self, name, paths, anchor):
        node = self.declaration(name, paths, anchor)
        run, attempt, commands, value = self.execute(node)
        self.assertIn(anchor, value['criteria']['AC-SYNTHETIC'])
        with self.assertRaises(graph.GraphError):
            product.report(run, attempt, node, self.env, commands[:-1])
        changed = copy.deepcopy(commands)
        changed[0]['argv'] += ['--SYNTHETIC-INJECTED']
        with self.assertRaises(graph.GraphError):
            product.report(run, attempt, node, self.env, changed)
        before = (run / 'build.json').read_bytes()
        (run / 'build.json').write_text('{}')
        if value['build']:
            with self.assertRaises(graph.GraphError):
                product.report(run, attempt, node, self.env, commands)
        (run / 'build.json').write_bytes(before)
        raw = (run / 'workspace/apps/portal/src/unit.test.ts').read_bytes()
        (run / 'workspace/apps/portal/src/unit.test.ts').write_bytes(b'SUBSTITUTED SOURCE')
        with self.assertRaises(graph.GraphError):
            product.report(run, attempt, node, self.env, commands)
        (run / 'workspace/apps/portal/src/unit.test.ts').write_bytes(raw)
        self.assertEqual(value, product.report(run, attempt, node, self.env, commands))
        # Real canonical attempt rows/generation plus the actual admitted replay;
        # only the already-reviewed scope lookup is a bounded synthetic join.
        runtime.initialize(self.home)
        (run / 'result.json').write_text(json.dumps(value, sort_keys=True))
        (run / 'output.log').write_bytes(b'SYNTHETIC worker output\n')
        passed = {**attempt, 'task': product.CHECK, 'state': 'PASSED', 'exit_code': 0,
                  'report_sha': product.artifact_identity(run, 'result.json'),
                  'log_sha': product.artifact_identity(run, 'output.log'), 'process_group': None}
        with runtime.connect(self.home, writable=True) as db:
            db.execute('INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?)', tuple(passed[key] for key in
                ('id', 'task', 'binding', 'state', 'exit_code', 'report_sha', 'log_sha', 'process_group')))
            repairs.ensure_attempt_epochs(db)
        link = {'base': {'id': 'synthetic-execution'}, 'checks': [{'attempt': attempt['id']}]}
        with patch.object(product, 'capture_environment', lambda _: self.env), \
             patch.object(runtime, 'group_alive', lambda _: False), \
             patch.object(execution, 'records', lambda db: [link]), \
             patch.object(execution, 'scope_record', lambda db, base: ({}, {'product_authority': {'declaration': node}})):
            self.assertEqual(product.admitted(self.home, passed, attempt['binding']), value)
            self.assertIsNone(product.admitted(self.home, passed, 'WRONG-SOURCE'))
            self.assertIsNone(product.admitted(self.home, {**passed, 'state': 'FAILED'}, attempt['binding']))
            with patch.object(execution, 'records', lambda db: [link, link]), self.assertRaises(graph.GraphError):
                product.admitted(self.home, passed, attempt['binding'])
            with patch.object(product, 'capture_environment', lambda _: {'changed': True}), self.assertRaises(graph.GraphError):
                product.admitted(self.home, passed, attempt['binding'])
            (run / 'recipe.log').write_bytes(b'SYNTHETIC SUBSTITUTED LOG\n')
            with self.assertRaises(graph.GraphError):
                product.admitted(self.home, passed, attempt['binding'])
        return value

    def test_specification_dispatch_parse_replay(self):
        self.exercise(product.SPECIFICATION, [sorted(product.SPEC_PATHS)[0]], 'SPEC-CASE requirement-trace')

    def test_fixed_verification_sources_bind_undeclared_contracts(self):
        node = self.declaration(product.WEB, ['apps/portal/src/new.ts'],
            'VITEST-CASE apps/portal/src/unit.test.ts::synthetic case')
        value = {'nodes': [node]}
        before = product.source_inputs(self.root, value)
        target = self.root / 'scripts/check-openapi-freshness.mjs'
        self.assertIsNone(before['scripts/check-openapi-freshness.mjs'])
        self.put(target, b'SYNTHETIC changed verifier\n')
        self.assertNotEqual(before, product.source_inputs(self.root, value))
        original = product.source_inputs(self.root, value)
        target.chmod(0o755)
        self.assertNotEqual(original, product.source_inputs(self.root, value))
        target.unlink()
        target.symlink_to(self.root / 'package.json')
        with self.assertRaises(graph.GraphError):
            product.source_inputs(self.root, value)

    def test_pipeline_registry_and_criteria_cover_every_canonical_case(self):
        from scripts.masterpiece import graph_check_worker as check_worker
        from scripts.masterpiece import graph_blueprint_capture as capture
        import importlib
        required_modules = ('scripts.masterpiece.test_graph_product_execution',
                            'scripts.masterpiece.test_graph_blueprint_capture')
        routes = {case for groups in completion.HANDLERS.values() for group in groups for case in group}
        routes.update(case for group in capture.CASE_GROUPS for case in group)
        gates = (Path(product.__file__).resolve().parents[2] / 'scripts/ci-local-gates.sh').read_text()
        def identities(suite):
            for case in suite:
                if isinstance(case, unittest.TestSuite):
                    yield from identities(case)
                else:
                    yield case.id()
        for name in required_modules:
            self.assertIn(name, check_worker.CHECKS['graph-runtime-v1'])
            self.assertIn(name.replace('.', '/') + '.py', gates)
            actual = set(identities(unittest.defaultTestLoader.loadTestsFromModule(importlib.import_module(name))))
            self.assertTrue(actual)
            self.assertFalse({case.removeprefix('scripts.masterpiece.') for case in actual} - routes)

    def test_interrupted_provider_publication_preserves_recovery_imports(self):
        """Real absent files and fresh processes; not task admission evidence."""
        providers = ('graph_blueprint_capture', 'graph_product_execution',
                     'graph_review_reference', 'graph_product_declarations')
        modules = ('engineering_graph', 'engineering_graph_runtime', 'graph_tasks',
                   'graph_product_tasks', 'graph_scopes', 'graph_scope_policy',
                   'graph_execution', 'graph_completion', 'graph_controller',
                   'graph_authorities')
        source = Path(product.__file__).resolve().parent
        code = 'import importlib,sys;sys.path.insert(0,sys.argv[1]);' + ';'.join(
            f'importlib.import_module("scripts.masterpiece.{name}")' for name in modules)
        for count in range(1, len(providers) + 1):
            for missing in itertools.combinations(providers, count):
                with self.subTest(missing=missing), tempfile.TemporaryDirectory() as temporary:
                    fixture = Path(temporary)
                    target = fixture / 'scripts/masterpiece'
                    target.mkdir(parents=True)
                    for original in source.glob('*.py'):
                        if original.stem not in missing:
                            shutil.copy2(original, target / original.name)
                    result = subprocess.run(
                        [sys.executable, '-I', '-B', '-c', code, str(fixture)],
                        cwd=fixture, capture_output=True, text=True, timeout=None)
                    self.assertEqual(result.returncode, 0, result.stderr)

    def _assert_completion_driven_protocol_child(self):
        from scripts.masterpiece import control_plane as control
        from unittest import mock
        self.assertIsNone(control.PROTOCOL_CHILD_TIMEOUT_SECONDS)
        self.assertIsNone(control.DETECTOR_TIMEOUT_SECONDS)
        # A large wall-clock jump cannot fail an otherwise completing child.
        with mock.patch.object(control.time, "monotonic", side_effect=AssertionError("no completion clock")):
            code, out, err = control._run_bounded_protocol_child(
                [sys.executable, "-I", "-c", "print('complete')"], cwd=self.home,
                environment={}, pass_fds=(), timeout_seconds=None)
        self.assertEqual((code, out, err), (0, b"complete\n", b""))
        # The independent byte bound still terminates excessive output.
        with self.assertRaisesRegex(control.BoundedChildError, "fixed output limit"):
            control._run_bounded_protocol_child([sys.executable, "-I", "-c", "print('too much')"],
                cwd=self.home, environment={}, pass_fds=(), timeout_seconds=None, output_limit_bytes=4)
        owned = []
        popen = subprocess.Popen
        def start(*args, **kwargs):
            child = popen(*args, **kwargs)
            owned.append(child)
            return child
        selector = control.selectors.DefaultSelector
        def interrupted_selector():
            actual = selector()
            actual.select = mock.Mock(side_effect=KeyboardInterrupt("explicit protocol cancellation"))
            return actual
        with mock.patch.object(control.subprocess, "Popen", side_effect=start), \
                mock.patch.object(control.selectors, "DefaultSelector", side_effect=interrupted_selector):
            with self.assertRaisesRegex(KeyboardInterrupt, "explicit protocol cancellation"):
                control._run_bounded_protocol_child(
                    [sys.executable, "-I", "-c", "import time; time.sleep(60)"],
                    cwd=self.home, environment={}, pass_fds=(), timeout_seconds=None)
        self.assertEqual(len(owned), 1)
        self.assertIsNotNone(owned[0].returncode)
        # Cleanup failure cannot replace the retained output-bound diagnostic.
        terminate = control._terminate_protocol_process
        try:
            with mock.patch.object(control.subprocess, "Popen", side_effect=start), \
                    mock.patch.object(control, "_terminate_protocol_process", side_effect=subprocess.TimeoutExpired("cleanup", 5)):
                with self.assertRaisesRegex(control.BoundedChildError, "fixed output limit"):
                    control._run_bounded_protocol_child(
                        [sys.executable, "-I", "-c", "print('too much')"], cwd=self.home,
                        environment={}, pass_fds=(), timeout_seconds=None, output_limit_bytes=4)
        finally:
            for child in owned:
                if child.returncode is None:
                    terminate(child)

    def test_fixed_child_inherits_execution_lease(self):
        run = self.home / 'lease-child'
        run.mkdir()
        read_fd, write_fd = os.pipe()
        self.addCleanup(os.close, read_fd)
        self.addCleanup(os.close, write_fd)
        step = product.Step('synthetic-lease', '.', (sys.executable, '-I', '-B', '-c',
            'import os; os.fstat(' + str(read_fd) + '); print("SYNTHETIC LEASE OBSERVED")'))
        with patch.object(runtime, 'INHERITED_LEASES', (read_fd,)):
            result = self.real_execute_step(step, self.root, run, self.env)
        self.assertEqual(result['exit_code'], 0)
        self.assertIn(b'SYNTHETIC LEASE OBSERVED', (run / 'synthetic-lease.stdout').read_bytes())
        with self.assertRaises(graph.GraphError):
            product.worker(run, 'synthetic', ())
        self._assert_completion_driven_protocol_child()

    def test_sdk_contract_checks_dispatch_and_protected_publication_refuses(self):
        value = self.exercise(product.MULTISURFACE, ['apps/flutter/lib/new.dart'],
            'DART-CASE packages/dart-sdk/test/generated_contract_routing_test.dart::synthetic case')
        self.assertTrue({'legacy-sdk-freshness', 'mobile-sdk-freshness', 'portal-browser', 'flutter-ios'}
                        <= {command['name'] for command in value['commands']})
        for target in ('packages/dart-sdk/lib/api.dart', 'packages/dart-sdk/tool/contract_surface.mjs'):
            with self.assertRaisesRegex(graph.GraphError, 'protected product target'):
                product.recipe(self.declaration(product.MULTISURFACE, [target],
                    'DART-CASE packages/dart-sdk/test/generated_contract_routing_test.dart::synthetic case'))

    def test_specification_scope_uses_declared_d1_namespace(self):
        path = 'docs/product/PRODUCT_SPEC.md'
        node = self.declaration(product.SPECIFICATION, [path], 'SPEC-CASE requirement-trace')
        value = {'schema_version': 1, 'execution': next(iter(graph.EXECUTION_MODES)),
                 'nodes': [{**node, 'priority': 1, 'gaps': []}], 'edges': []}
        record = {'node': node['id'], 'id': 'synthetic-handoff', 'owner': 'synthetic-owner', 'seq': 0}
        proposal = {'kind': 'SPECIFICATION_PROPOSAL_V1', 'task': node['id'], 'handoff': record['id'],
            'owner': record['owner'], 'seq': 0, 'product_binding': {}, 'graph_sha256': graph.digest(value),
            'source_binding': 'synthetic-source', 'baseline': self.snapshot,
            'capsule': {'schema_version': 1, 'changes': [{'path': path}]},
            'implementation_authority': False, 'completion_authority': False,
            'independent_scope_review_required': True}
        with patch.object(workspace, 'compare', return_value={'state': 'NOT_APPLIED'}), \
             patch.object(workspace, 'ignored', return_value=False):
            policy.candidate(proposal, value, 'synthetic-source', record, self.snapshot)
            bad = copy.deepcopy(proposal)
            bad['capsule']['changes'][0]['path'] = 'docs/product/undeclared.md'
            with self.assertRaises(graph.GraphError):
                policy.candidate(bad, value, 'synthetic-source', record, self.snapshot)

    def test_actual_canonical_specification_structure_and_catalogue(self):
        from scripts.masterpiece.test_blueprint_reconciliation import BlueprintFixture
        from scripts.masterpiece import build_blueprint_task_catalog as catalogue
        fixture = BlueprintFixture(self.home / 'blueprint-fixture')
        self.put(fixture.root / 'docs/product/PRODUCT_SPEC.md', b'SYNTHETIC BP-IMPORT-001 BP-IMPORT-AC-001\n')
        register = fixture.root / 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv'
        catalogue_path = fixture.root / catalogue.CATALOG_PATH

        def register_disposition(disposition):
            self.put(register, ('requirement_id,acceptance_ids,disposition,source_refs\n'
                                f'BP-IMPORT-001,BP-IMPORT-AC-001,{disposition},BLUEPRINT.md\n').encode())
            # The real generator binds every exact row state. Its register parser
            # validates columns/unique IDs, not dispositions. Thus each refusal
            # below reaches the recipe's product approval guard, not stale bytes.
            self.put(catalogue_path, catalogue.catalogue_bytes(fixture.root))

        node = self.declaration(product.SPECIFICATION, [sorted(product.SPEC_PATHS)[0]], 'SPEC-CASE requirement-trace')
        node['payload']['ac_map'][0].update(requirement_id='BP-IMPORT-001', acceptance_id='BP-IMPORT-AC-001')
        register_disposition('APPROVED_REQUIREMENT')
        actual = self.real_specification_cases(fixture.root, node)
        self.assertEqual(actual['cases'], ['SPEC-CASE blueprint-structure', 'SPEC-CASE catalogue-freshness',
                                           'SPEC-CASE requirement-trace'])
        self.assertEqual(set(actual), {'cases', 'structure', 'documents'})
        # The fixture's Blueprint candidate stays IMPLEMENTED in its own ledger;
        # that value cannot stand in for approval in the separate product CSV.
        for disposition in ('PENDING_OWNER_DECISION', 'PENDING_INDEPENDENT_SEMANTIC_REVIEW',
                            'ROADMAP_CANDIDATE', 'OUT_OF_SCOPE', 'N/A', 'REJECTED',
                            'ACCEPTED', 'IMPLEMENTED', 'CANDIDATE', 'CONFLICT',
                            'ENABLED', 'DISABLED', 'STAGED', 'SUSPENDED', 'REVOKED',
                            'EXPIRED', 'SUPERSEDED', 'UNKNOWN', '',
                            'approved_requirement', 'APPROVED_REQUIREMENT '):
            with self.subTest(disposition=disposition):
                register_disposition(disposition)
                self.assertEqual(catalogue_path.read_bytes(), catalogue.catalogue_bytes(fixture.root))
                with self.assertRaisesRegex(graph.GraphError, 'one approved product requirement trace'):
                    self.real_specification_cases(fixture.root, node)
        register_disposition('APPROVED_REQUIREMENT')
        missing = copy.deepcopy(node)
        missing['payload']['ac_map'][0]['acceptance_id'] = 'BP-IMPORT-AC-UNALLOCATED'
        with self.assertRaisesRegex(graph.GraphError, 'one approved product requirement trace'):
            self.real_specification_cases(fixture.root, missing)
        catalogue_path.write_bytes(catalogue_path.read_bytes() + b' ')
        with self.assertRaisesRegex(graph.GraphError, 'generated catalogue is stale'):
            self.real_specification_cases(fixture.root, node)

    def test_portal_dispatch_parse_replay(self):
        self.exercise(product.WEB, ['apps/portal/src/new.ts'], 'VITEST-CASE apps/portal/src/unit.test.ts::synthetic case')

    def test_marketing_dispatch_parse_replay(self):
        self.exercise(product.WEB, ['apps/marketing/src/new.ts'], 'PLAYWRIGHT-CASE apps/marketing/e2e/page.spec.ts::chromium::synthetic case')

    def test_native_and_sdk_generation_dispatch_parse_replay(self):
        value = self.exercise(product.NATIVE, ['apps/flutter/lib/new.dart'], 'DART-CASE apps/flutter/test/unit_test.dart::synthetic case')
        self.assertEqual(value['external_required'], ['ANDROID_DEVICE_OFFLINE_V1', 'IOS_DEVICE_OFFLINE_V1'])
        self.assertRaises(graph.GraphError, product.capture_external, value, [])
        names = {command['name'] for command in value['commands']}
        self.assertTrue({'flutter-analysis', 'flutter-apk', 'flutter-bundle', 'flutter-ios', 'mobile-sdk-freshness', 'legacy-sdk-freshness'} <= names)

    def test_shared_consumer_generation_dispatch_parse_replay(self):
        self.exercise(product.WEB, ['packages/shared/src/new.ts'], 'NODE-CASE packages/dart-sdk/tool/contract_surface.test.mjs::synthetic case')

    def test_migration_dispatch_parse_replay(self):
        value = self.exercise(product.MULTISURFACE, ['supabase/migrations/20260910120000_synthetic.sql'],
                              'NODE-CASE supabase/migrations/tests/synthetic.test.mjs::synthetic case')
        self.assertIn('STAGING_MIGRATION_RECOVERY_V1', value['external_required'])
        self.assertRaises(graph.GraphError, product.capture_external, value, [])
        self.assertIsNotNone(value['backend'])

    def test_multisurface_dispatch_parse_replay(self):
        self.exercise(product.MULTISURFACE, ['backend/src/new.ts', 'apps/marketing/src/new.ts', 'apps/flutter/lib/new.dart'],
                      'JEST-CASE backend/src/synthetic.spec.ts::synthetic exact case')

    def test_closed_recipe_protected_and_d1_mixing_refuse(self):
        for name, paths, anchor in [(product.MULTISURFACE, ['packages/dart-sdk/lib/api.dart'], 'DART-CASE packages/dart-sdk/test/generated_contract_routing_test.dart::x'),
                (product.MULTISURFACE, ['backend/openapi.json'], 'JEST-CASE backend/src/a.spec.ts::x'),
                (product.SPECIFICATION, [*sorted(product.SPEC_PATHS), 'apps/portal/src/a.ts'], 'SPEC-CASE requirement-trace'),
                (product.WEB, ['apps/flutter/lib/a.dart'], 'DART-CASE apps/flutter/test/unit_test.dart::x'),
                ('UNREGISTERED', ['apps/portal/src/a.ts'], 'VITEST-CASE apps/portal/src/unit.test.ts::x')]:
            with self.subTest(name=name, paths=paths), self.assertRaises(graph.GraphError):
                product.recipe(self.declaration(name, paths, anchor))

    def test_shared_acceptance_merges_requirement_pair_cases_under_one_criterion(self):
        # The register may allocate one AC to a control prerequisite and its
        # atomic child; the catalogue covers each (requirement, AC) pair, so the
        # criterion stays the AC and must carry every pair's exact case.
        first, second = ('JEST-CASE backend/src/synthetic.spec.ts::parent case',
                         'JEST-CASE backend/src/synthetic.spec.ts::child case')
        for name, paths in ((product.MULTISURFACE, ['backend/src/new.ts']), (product.RECIPE, ['backend/src/new.ts'])):
            prefix = 'JEST-CASE ' if name == product.MULTISURFACE else ''
            with self.subTest(recipe=name):
                node = self.declaration(name, paths, first)
                entry = node['payload']['ac_map'][0]
                child = {**entry, 'requirement_id': 'REQ-CHILD', 'verification': {**entry['verification'], 'anchor': second}}
                node['payload']['ac_map'].append(child)
                self.assertEqual(product.recipe(node), {'AC-SYNTHETIC': [
                    prefix + first.removeprefix('JEST-CASE '), prefix + second.removeprefix('JEST-CASE ')]})
                child['verification'] = entry['verification']
                self.assertEqual(product.recipe(node), {'AC-SYNTHETIC': [prefix + first.removeprefix('JEST-CASE ')]})
                child['requirement_id'] = entry['requirement_id']
                with self.assertRaisesRegex(graph.GraphError, 'duplicate AC case mapping|unique per-AC'):
                    product.recipe(node)

    def test_shared_acceptance_report_requires_every_pair_case_executed(self):
        # A shared AC's criterion lists every (requirement, AC) pair's case; the
        # backend and surface reports must refuse when any listed case did not run.
        def shared(node, anchor):
            entry = node['payload']['ac_map'][0]
            node['payload']['ac_map'].append({**entry, 'requirement_id': 'REQ-CHILD',
                                              'verification': {**entry['verification'], 'anchor': anchor}})
            return node
        attempt = {'id': 'SYNTHETIC-ATTEMPT', 'binding': 'SYNTHETIC-S1'}
        subrun = self.home / 'backend-shared'
        subrun.mkdir(mode=0o700)
        commands = product.fixed_worker(self.root, subrun, self.env['backend'])
        executed = 'JEST-CASE backend/src/synthetic.spec.ts::synthetic exact case'
        node = self.declaration(product.RECIPE, ['backend/src/new.ts'], executed)
        product.report(subrun, attempt, shared(node, executed), self.env['backend'], commands)
        node = shared(self.declaration(product.RECIPE, ['backend/src/new.ts'], executed),
                      'JEST-CASE backend/src/synthetic.spec.ts::child case never executed')
        with self.assertRaisesRegex(graph.GraphError, 'did not execute every exact AC case'):
            product.report(subrun, attempt, node, self.env['backend'], commands)
        executed = 'VITEST-CASE apps/portal/src/unit.test.ts::synthetic case'
        run, attempt, commands, value = self.execute(shared(self.declaration(product.WEB, ['apps/portal/src/new.ts'], executed), executed))
        self.assertEqual(value['criteria'], {'AC-SYNTHETIC': [executed]})
        node = shared(self.declaration(product.WEB, ['apps/portal/src/new.ts'], executed),
                      'VITEST-CASE apps/portal/src/unit.test.ts::child case never executed')
        with self.assertRaisesRegex(graph.GraphError, 'did not execute every exact local AC case'):
            product.report(run, attempt, node, self.env, commands)

    def test_parsers_skip_partial_duplicate_wrong_source_and_expected_failures(self):
        dart = self.dart_stream('apps/flutter/test/unit_test.dart')
        for value in (dart[:-1], [*dart[:-1], dart[-2], dart[-1]],
                      [dart[0], dart[1], {**dart[2], 'skipped': True}, dart[3]],
                      [dart[0], dart[1], {**dart[2], 'result': 'failure'}, dart[3]]):
            with self.assertRaises(graph.GraphError):
                product.parse_dart(value, self.root)
        node = self.node_stream('apps/marketing/src/lib/constants.test.ts')
        for value in (node[:-1], [node[0], *node], [{**node[0], 'data': {**node[0]['data'], 'skip': True}}, node[1]]):
            self.assertRaises(graph.GraphError, product.parse_node, value, self.root)
        browser = self.browser('apps/marketing/e2e/page.spec.ts')
        for field, value in [('expectedStatus', 'failed'), ('status', 'skipped'), ('results', [])]:
            changed = copy.deepcopy(browser)
            changed['suites'][0]['specs'][0]['tests'][0][field] = value
            self.assertRaises(graph.GraphError, product.parse_playwright, changed, self.root, 'marketing')
        changed = copy.deepcopy(browser)
        changed['suites'][0]['specs'][0]['file'] = '/elsewhere/page.spec.ts'
        self.assertRaises(graph.GraphError, product.parse_playwright, changed, self.root, 'marketing')

    @staticmethod
    def raw_artifact(content):
        return {'sha256': hashlib.sha256(content).hexdigest(), 'base64': base64.b64encode(content).decode()}

    def external_fixtures(self, check):
        challenge = product.external_challenge(check)
        captures = []
        for kind in check['external_required']:
            entry = {'kind': kind, 'challenge': challenge, 'operator': 'synthetic-external-operator',
                     'criteria': list(check['criteria']), 'facts': {}, 'artifacts': {}}
            if kind != 'STAGING_MIGRATION_RECOVERY_V1':
                device = {'id': 'SYNTHETIC-NOT-A-REAL-PHONE', 'isLocalEmulator': False, 'isSupported': True,
                          'targetPlatform': 'android-arm64' if kind.startswith('ANDROID') else 'ios'}
                case = 'DEVICE-CASE apps/flutter/integration_test/device_test.dart::synthetic case'
                observations = [{'phase': phase, 'challenge_sha256': graph.digest(challenge), 'case': case,
                    'elapsed_ms': 5, 'rss_bytes': 1024, 'network_bytes': 0, 'durable_intents': 1,
                    'lost_intents': 0, 'duplicate_effects': 0, 'private_rows_after_revocation': 0}
                    for phase in ('online', 'offline', 'process-restart-offline', 'reconnected', 'revoked')]
                path = ('apps/flutter/build/app/outputs/flutter-apk/app-debug.apk' if kind.startswith('ANDROID')
                        else 'apps/flutter/build/ios/iphoneos/Runner.app/Runner')
                entry['facts'] = {'device_id': device['id'], 'model': 'SYNTHETIC ONLY', 'os_version': 'SYNTHETIC ONLY',
                    'physical': True, 'profile_ref': check['profile_ref'], 'app_sha256': check['build'][path]['sha256'],
                    'framework_revision': 'a' * 40, 'dart_version': '3.12.2', 'observations': observations}
                raw = {'device.json': json.dumps(device).encode(),
                       'cases.jsonl': b'\n'.join(json.dumps(e).encode() for e in self.dart_stream('apps/flutter/integration_test/device_test.dart')),
                       'telemetry.jsonl': b'\n'.join(json.dumps(e).encode() for e in observations)}
            else:
                before = {'schema': '1' * 64, 'data': '2' * 64}
                after = {'schema': '3' * 64, 'data': '2' * 64}
                log = b'SYNTHETIC DATABASE DOUBLE; NOT STAGING PROOF\n'
                phases = ['restore-production-snapshot', 'apply', 'isolation', 'restore-backup', 'reapply']
                observations = [{'phase': phase, 'challenge_sha256': graph.digest(challenge),
                    'schema_sha256': state['schema'], 'data_sha256': state['data'], 'violations': [],
                    'log_sha256': hashlib.sha256(log).hexdigest()}
                    for phase, state in zip(phases, [before, after, after, before, after])]
                entry['facts'] = {'profile_ref': check['profile_ref'], 'staging_identity': 'SYNTHETIC-NOT-A-DATABASE',
                    'production_snapshot_sha256': '4' * 64, 'postgres_version': '17 synthetic',
                    'migration_sha256': check['migration_sha256'], 'before_sha256': graph.digest(before),
                    'after_sha256': graph.digest(after), 'restored_sha256': graph.digest(before), 'observations': observations}
                raw = {'rehearsal.jsonl': b'\n'.join(json.dumps(e).encode() for e in observations), 'database.log': log}
            entry['artifacts'] = {name: self.raw_artifact(content) for name, content in raw.items()}
            captures.append(entry)
        return captures

    def test_external_device_and_offline_capture_replay_and_refusals(self):
        _, _, _, check = self.execute(self.declaration(product.NATIVE, ['apps/flutter/lib/new.dart'],
            'DEVICE-CASE apps/flutter/integration_test/device_test.dart::synthetic case'))
        fixtures = self.external_fixtures(check)
        self.assertEqual(set(product.capture_external(check, fixtures)), set(check['external_required']))
        for change in ('missing', 'duplicate', 'source', 'toolchain', 'build', 'profile', 'artifact', 'unit', 'offline', 'emulator', 'command'):
            values = copy.deepcopy(fixtures)
            if change == 'missing':
                values.pop()
            elif change == 'duplicate':
                values[1] = values[0]
            elif change == 'source':
                values[0]['challenge'] = {**values[0]['challenge'], 'source_sha256': '0' * 64}
            elif change == 'toolchain':
                values[0]['facts']['dart_version'] = 'wrong'
            elif change == 'build':
                values[0]['facts']['app_sha256'] = '0' * 64
            elif change == 'profile':
                values[0]['facts']['profile_ref'] = 'a caller-selected profile'
            elif change == 'artifact':
                values[0]['artifacts']['cases.jsonl']['sha256'] = '0' * 64
            elif change == 'unit':
                values[0]['artifacts']['cases.jsonl'] = self.raw_artifact(b'\n'.join(json.dumps(e).encode()
                    for e in self.dart_stream('apps/flutter/test/unit_test.dart')))
            elif change == 'offline':
                rows = values[0]['facts']['observations']
                rows[2]['durable_intents'] = 0
                values[0]['artifacts']['telemetry.jsonl'] = self.raw_artifact(b'\n'.join(json.dumps(e).encode() for e in rows))
            elif change == 'emulator':
                values[0]['facts']['physical'] = False
            else:
                values[0]['argv'] = ['echo', 'PASS']
            with self.subTest(change=change), self.assertRaises(graph.GraphError):
                product.capture_external(check, values)

    def test_external_migration_recovery_capture_replay_and_refusals(self):
        _, _, _, check = self.execute(self.declaration(product.MULTISURFACE,
            ['supabase/migrations/20260910120000_synthetic.sql'],
            'NODE-CASE supabase/migrations/tests/synthetic.test.mjs::synthetic case'))
        fixtures = self.external_fixtures(check)
        self.assertIn('STAGING_MIGRATION_RECOVERY_V1', product.capture_external(check, fixtures))
        for key in ('migration_sha256', 'restored_sha256', 'after_sha256'):
            bad = copy.deepcopy(fixtures)
            bad[0]['facts'][key] = '0' * 64
            self.assertRaises(graph.GraphError, product.capture_external, check, bad)
        bad = copy.deepcopy(fixtures)
        rows = bad[0]['facts']['observations']
        rows[2]['violations'] = ['SYNTHETIC tenant isolation violation']
        bad[0]['artifacts']['rehearsal.jsonl'] = self.raw_artifact(b'\n'.join(json.dumps(e).encode() for e in rows))
        self.assertRaises(graph.GraphError, product.capture_external, check, bad)

    def completion_pair(self, check):
        request = {'kind': 'PRODUCT_COMPLETION_V1', 'id': str(uuid.uuid4()), 'owner': 'synthetic-owner',
            'reviewer': 'synthetic-independent', 'binding': 'SYNTHETIC-S1', 'criteria': list(check['criteria']),
            'tests': check['criteria'], 'exclusions': product.EXCLUSIONS, 'product_evidence': {'check': check},
            'scopes': [{'id': 'synthetic-scope', 'purpose': 'IMPLEMENTATION', 'application': 'MATCHES_PROPOSAL', 'reconciliations': []}]}
        captures = self.external_fixtures(check)
        response = {'request_id': request['id'], 'request_sha256': graph.digest(request),
            'reviewer': request['reviewer'], 'binding': request['binding'], 'exclusions': request['exclusions'],
            'findings': [], 'in_scope_limitations': [], 'product_evidence_sha256': graph.digest(request['product_evidence']),
            'external_captures': captures, 'criteria': [{
                'id': key, 'boundary': 'SYNTHETIC boundary', 'evidence': 'SYNTHETIC evidence',
                'falsifier': 'SYNTHETIC missing observations', 'tests': values, 'scopes': ['synthetic-scope'],
                'adequacy': {'adequate': True, 'reason': 'SYNTHETIC ONLY, not independent product review',
                    'evidence_sha256': graph.digest(check['ac_evidence'][key]),
                    'external_sha256': graph.digest(product.capture_external(check, captures))}}
                for key, values in check['criteria'].items()]}
        return request, response

    def test_completion_requires_independent_per_ac_adequacy_and_external_evidence(self):
        _, _, _, check = self.execute(self.declaration(product.NATIVE, ['apps/flutter/lib/new.dart'],
            'DART-CASE apps/flutter/test/unit_test.dart::synthetic case'))
        request, response = self.completion_pair(check)
        completion.validate_response(response, request, graph.digest(request), current=True)
        for mode in ('inadequate', 'wrong-ac', 'no-external', 'owner-capture', 'global-green'):
            bad = copy.deepcopy(response)
            if mode == 'inadequate':
                bad['criteria'][0]['adequacy']['adequate'] = False
            elif mode == 'wrong-ac':
                bad['criteria'][0]['adequacy']['evidence_sha256'] = '0' * 64
            elif mode == 'no-external':
                bad['external_captures'] = []
            elif mode == 'owner-capture':
                bad['external_captures'][0]['operator'] = request['owner']
            else:
                del bad['criteria'][0]['adequacy']
            with self.subTest(mode=mode), self.assertRaises(graph.GraphError):
                completion.validate_response(bad, request, graph.digest(request), current=True)


    def test_every_enabled_recipe_refuses_missing_tools_before_launch(self):
        variants = (
            (product.RECIPE, ['backend/src/synthetic.ts'], 'JEST-CASE backend/src/synthetic.spec.ts::synthetic case'),
            (product.SPECIFICATION, [sorted(product.SPEC_PATHS)[0]], 'SPEC-CASE requirement-trace'),
            (product.WEB, ['apps/portal/src/new.ts'], 'VITEST-CASE apps/portal/src/unit.test.ts::synthetic case'),
            (product.WEB, ['apps/marketing/src/new.ts'], 'NODE-CASE apps/marketing/src/lib/constants.test.ts::synthetic case'),
            (product.NATIVE, ['apps/flutter/lib/new.dart'], 'DART-CASE apps/flutter/test/unit_test.dart::synthetic case'),
            (product.MULTISURFACE, ['packages/shared/src/new.ts'], 'VITEST-CASE apps/portal/src/unit.test.ts::synthetic case'),
            (product.MULTISURFACE, ['supabase/migrations/20260910120000_synthetic.sql'], 'NODE-CASE supabase/migrations/tests/synthetic.test.mjs::synthetic case'),
        )
        for recipe, paths, anchor in variants:
            task = self.declaration(recipe, paths, anchor)
            with self.subTest(recipe=recipe, paths=paths), \
                 patch.object(product.shutil, 'which', return_value=None), \
                 patch.object(product.subprocess, 'run') as launch:
                with self.assertRaisesRegex(graph.GraphError, 'executable.*(absent|missing)|missing.*executable'):
                    product.capture_environment(task)
                launch.assert_not_called()


class SpecificationLifecycle(unittest.TestCase):
    """Real private graph/Git/SQLite lifecycle; all product process output is synthetic."""
    def setUp(self):
        f = self.flow = ProductIntegration()
        f.setUp()
        self.addCleanup(f.doCleanups)
        handoffs.append(f.directory, f.active['id'], 'synthetic-owner', 0, 'RELEASED',
                        {'reason': 'SYNTHETIC transfer to presemantic documentation'})
        name, paths, anchor = getattr(self, 'variant', (product.SPECIFICATION,
            ['docs/product/PRODUCT_SPEC.md'], 'SPEC-CASE requirement-trace'))
        specification = name == product.SPECIFICATION
        f.task['verification_recipe'] = name
        f.task['requires'] = ['GRAPH-SETUP'] if specification else ['GRAPH-SETUP', 'BLUEPRINT-SEMANTICS']
        f.task['write_paths'] = paths
        f.task['input_paths'] = ['docs/spec.md', *declarations.RECIPE_SOURCES[name]]
        content = ('SYNTHETIC immutable task plan; NOT APPROVED PRODUCT AUTHORITY\nBoundary\n'
                   + anchor + '\n' + '\n'.join(sorted(declarations.TRACE)))
        f.write('docs/spec.md', content.encode())
        reference = lambda anchor: {'path': 'docs/spec.md', 'sha256': hashlib.sha256(content.encode()).hexdigest(), 'anchor': anchor}
        f.task['trace'] = {key: reference(key) for key in declarations.TRACE}
        f.task['ac_map'][0]['verification'] = reference(anchor)
        for path in (*product.SPEC_PATHS, *declarations.RECIPE_SOURCES[name], *product.CONTRACTS,
                'apps/portal/src/unit.test.ts', 'apps/portal/e2e/offline.spec.ts',
                'apps/portal/e2e/pwa-critical-precache.check.ts', 'apps/marketing/src/lib/constants.test.ts',
                'apps/marketing/e2e/page.spec.ts', 'apps/flutter/test/unit_test.dart',
                'apps/flutter/integration_test/device_test.dart', 'packages/dart-sdk/test/generated_contract_routing_test.dart',
                'packages/dart-sdk/tool/contract_surface.test.mjs', 'scripts/mobile-dart-sdk/extract-mobile-openapi.test.mjs',
                'supabase/migrations/tests/synthetic.test.mjs', 'supabase/migrations/20260910120000_synthetic.sql'):
            f.write(path, b'SYNTHETIC presemantic document input\n')
        f.write(products.DEVELOPMENT_PATH, json.dumps({'schema_version': 1, 'kind': 'PRODUCT_TASK_DECLARATIONS', 'tasks': [f.task]}).encode())
        boundary = {'package': 'D1', 'authority': 'engineering', 'requirement_ids': f.task['requirement_ids'],
                    'input_paths': f.task['input_paths'], 'write_paths': f.task['write_paths'],
                    'requires': f.task['requires'], 'source': reference('Boundary')}
        f.write(products.BOUNDARIES_PATH, json.dumps({'schema_version': 1, 'kind': 'PRODUCT_TASK_BOUNDARIES', 'boundaries': [boundary]}).encode())
        next(node for node in f.base['nodes'] if node['id'] == 'REQ-SYNTHETIC')['payload']['disposition'] = 'PENDING_OWNER_DECISION' if specification else 'ACCEPTED'
        f.base['edges'].append({'from': 'D1', 'to': 'BLUEPRINT-SEMANTICS', 'type': 'requires'})
        for path in paths:
            (f.root / path).parent.mkdir(parents=True, exist_ok=True)
        f.s0 = workspace.snapshot(f.root)
        f.current = not specification  # Specification has no canonical semantic proof.
        f.identity['source'] = {'head': f.s0['git']['head'], 'fingerprint': graph.digest(f.s0)}
        f.active = handoffs.assign(f.directory, 'synthetic-owner', expected_graph=graph.digest(f.build()), review_round=None if specification else f.ref)['active']
        f.proposal = lambda both=False: admission.prepare(f.directory, 'synthetic-owner', f.active['id'], 0,
            {'changes': [{'path': f.task['write_paths'][0], 'after_base64': base64.b64encode(b'SYNTHETIC changed specification\n').decode()}]})
        f.env = {'tools': {key: {'path': '/SYNTHETIC/' + key} for key in
            ('python3', 'node', 'pnpm', 'flutter', 'dart', 'java', 'npx', 'docker')},
            'flutter': {'metadata': {'frameworkRevision': 'a' * 40, 'dartSdkVersion': '3.12.2'}, 'files': {}},
            'backend': {'tools': {'node': {'path': '/SYNTHETIC/node'}, 'docker': {'path': '/SYNTHETIC/docker'}}},
            'synthetic': 'LIFECYCLE ONLY; NO PRODUCT PROOF'}
        helper = SurfaceRecipes()
        f.patch(product, 'capture_environment', lambda _: f.env.copy())
        f.patch(product, 'execute_step', helper.process_double)
        f.patch(product, 'specification_cases', helper.spec_double)
        original_worker = product.fixed_worker
        def worker(root, run, captured, node=None):
            if node is None:
                fake = types.SimpleNamespace(root=root, env=captured)
                ProductIntegration.synthetic_artifacts(fake, run)
                return json.loads((run / 'commands.json').read_text())
            return original_worker(root, run, captured, node)
        f.patch(product, 'fixed_worker', worker)
        def artifacts(run):
            node = next(node for node in f.build()['nodes'] if node['id'] == f.task['id'])
            executed = product.fixed_worker(f.root, run, f.env, node)
            (run / 'commands.json').write_text(json.dumps(executed))
        f.synthetic_artifacts = artifacts

    def review_completion(self):
        f = self.flow
        requested = completion.prepare(f.directory, 'synthetic-owner', 'synthetic-completion-reviewer', f.active['id'], 0, f.task['id'])
        r = requested['request']
        if f.task['verification_recipe'] == product.SPECIFICATION:
            self.assertEqual(r['kind'], 'SPECIFICATION_COMPLETION_V1')
            self.assertNotIn('BLUEPRINT-SEMANTICS', r['prerequisites'])
            self.assertIn('product-behaviour-acceptance', r['exclusions'])
        else:
            self.assertEqual(r['kind'], 'PRODUCT_COMPLETION_V1')
        _, response = SurfaceRecipes().completion_pair(r['product_evidence']['check'])
        response.update(request_id=r['id'], request_sha256=requested['request_sha256'], reviewer=r['reviewer'],
                        binding=r['binding'], exclusions=r['exclusions'], product_evidence_sha256=graph.digest(r['product_evidence']))
        for criterion in response['criteria']:
            criterion['scopes'] = [r['product_evidence']['scope']]
        path = f.directory / 'specification-independent.json'
        path.write_text(json.dumps(response))
        result = completion.record_review(f.directory, r['id'], requested['request_sha256'], hashlib.sha256(path.read_bytes()).hexdigest(), path)
        return r, response, result

    def test_pending_specification_full_lifecycle_never_unlocks_parent_or_product_semantics(self):
        f = self.flow
        self.assertEqual(controller.next_work(f.directory)['action'], 'RESUME_HANDOFF')
        request = f.request()
        self.assertEqual(request['request']['kind'], 'SPECIFICATION_SCOPE_V1')
        self.assertEqual(request['request']['product_authority']['kind'], 'SPECIFICATION_S0_AUTHORITY_V1')
        self.assertIsNone(request['request']['product_authority']['reference'])
        self.assertEqual(f.record(request)['state'], 'IMPLEMENT_EXACT_SCOPE')
        key = f.apply(request)['executions'][0]['id']
        f.close(request)
        f.finish_checks(key)
        retained, response, result = self.review_completion()
        self.assertEqual(result['state'], 'CURRENT_ENGINEERING_COMPLETION', result)
        state = next(row for row in result['tasks'] if row['id'] == f.task['id'])
        self.assertEqual(state['completion_kind'], 'SPECIFICATION_LOCAL_DOCUMENT_REVIEW')
        self.assertFalse(result['product_complete'])
        self.assertNotIn('BLUEPRINT-SEMANTICS', result['available'])
        self.assertNotIn('D1', result['available'])
        self.assertEqual(controller.next_work(f.directory)['action'], 'RELEASE_EVIDENCED_HANDOFF')
        with self.assertRaises(graph.GraphError):
            f.request()  # The reviewed S0 is not reusable against authored S1.
        f.write('outside.txt', b'SYNTHETIC later source change\n')
        self.assertEqual(next(row for row in completion.observe(f.directory)['tasks'] if row['id'] == f.task['id'])['state'], 'NOT_ADMITTED')
        with runtime.connect(f.directory) as db:
            self.assertTrue(completion.rows(db)[-1]['response'])

    def test_document_scope_cannot_borrow_product_tag_authority_or_self_review(self):
        f = self.flow
        proposal = f.proposal()
        self.assertEqual(proposal['kind'], 'SPECIFICATION_PROPOSAL_V1')
        with self.assertRaises(graph.GraphError):
            scopes.create(f.directory, 'synthetic-owner', f.active['id'], 0, 'synthetic-owner', proposal)
        forged = copy.deepcopy(proposal)
        forged['kind'] = 'PRODUCT_PROPOSAL_V1'
        with self.assertRaises(graph.GraphError):
            scopes.create(f.directory, 'synthetic-owner', f.active['id'], 0, 'synthetic-independent', forged)
        requested = f.request()
        for mutation in ('recipe', 'path', 'package', 'authority', 'reference', 'identity', 'scope-kind'):
            forged = copy.deepcopy(requested['request'])
            authority = forged['product_authority']
            payload = authority['declaration']['payload']
            if mutation == 'recipe': payload['verification_recipe'] = product.RECIPE
            elif mutation == 'path': payload['write_paths'] = ['backend/src/synthetic.ts']
            elif mutation == 'package': payload['package'] = 'D2'
            elif mutation == 'authority': payload['authority'] = 'owner'
            elif mutation == 'reference': authority['reference'] = f.ref
            elif mutation == 'identity': authority['identity']['approved'] = True
            else: forged['kind'] = 'PRODUCT_SCOPE_V1'
            with self.subTest(mutation=mutation), self.assertRaises(graph.GraphError):
                policy.product_request(forged)
        f.write('outside.txt', b'SYNTHETIC prepublication revocation\n')
        with self.assertRaises(graph.GraphError):
            f.record(requested)



class SurfaceLifecycle(unittest.TestCase):
    """Every fixed surface traverses actual scope, publication, joins and next selection."""
    def test_each_surface_full_lifecycle_and_external_proof_refusal(self):
        variants = (
            (product.WEB, ['apps/portal/src/new.ts'], 'VITEST-CASE apps/portal/src/unit.test.ts::synthetic case'),
            (product.WEB, ['apps/marketing/src/new.ts'], 'NODE-CASE apps/marketing/src/lib/constants.test.ts::synthetic case'),
            (product.NATIVE, ['apps/flutter/lib/new.dart'], 'DART-CASE apps/flutter/test/unit_test.dart::synthetic case'),
            (product.MULTISURFACE, ['packages/shared/src/new.ts'], 'VITEST-CASE apps/portal/src/unit.test.ts::synthetic case'),
            (product.MULTISURFACE, ['supabase/migrations/20260910120000_synthetic.sql'], 'NODE-CASE supabase/migrations/tests/synthetic.test.mjs::synthetic case'),
            (product.MULTISURFACE, ['apps/portal/src/new.ts', 'apps/flutter/lib/new.dart'], 'VITEST-CASE apps/portal/src/unit.test.ts::synthetic case'),
        )
        for variant in variants:
            with self.subTest(recipe=variant[0], paths=variant[1]):
                fixture = SpecificationLifecycle()
                fixture.variant = variant
                try:
                    fixture.setUp()
                    f = fixture.flow
                    self.assertEqual(controller.next_work(f.directory)['action'], 'RESUME_HANDOFF')
                    requested = f.request()
                    self.assertEqual(requested['request']['kind'], 'PRODUCT_SCOPE_V1')
                    f.record(requested)
                    key = f.apply(requested)['executions'][0]['id']
                    f.close(requested)
                    f.finish_checks(key)
                    request, response, result = fixture.review_completion()
                    self.assertEqual(result['state'], 'CURRENT_ENGINEERING_COMPLETION', result)
                    self.assertEqual(controller.next_work(f.directory)['action'], 'RELEASE_EVIDENCED_HANDOFF')
                    self.assertFalse(result['product_complete'])
                    self.assertNotIn('BLUEPRINT-SEMANTICS', result['available'])
                    bad = copy.deepcopy(response)
                    bad['criteria'][0]['adequacy']['adequate'] = False
                    with self.assertRaises(graph.GraphError):
                        completion.validate_response(bad, request, graph.digest(request), current=True)
                    if response['external_captures']:
                        bad = copy.deepcopy(response)
                        bad['external_captures'] = []
                        with self.assertRaises(graph.GraphError):
                            completion.validate_response(bad, request, graph.digest(request), current=True)
                    f.write('outside.txt', b'SYNTHETIC changed source after per-surface acceptance\n')
                    current = next(row for row in completion.observe(f.directory)['tasks'] if row['id'] == f.task['id'])
                    self.assertEqual(current['state'], 'NOT_ADMITTED')
                finally:
                    fixture.doCleanups()


class SyntheticCapture:
    bytes = canonical.canonical_bytes({'protocol': {'runtime': {}}}) + b'\n'
    sha256 = '5' * 64
    def __enter__(self):
        return self
    def __exit__(self, *args):
        pass
    def json(self):
        return {'protocol': {'runtime': {}}}
    def assert_unchanged(self, **kwargs):
        pass


if __name__ == '__main__':
    unittest.main(verbosity=2)
