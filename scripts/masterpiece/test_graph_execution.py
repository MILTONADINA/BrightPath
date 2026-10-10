"""Real Git/SQLite/process boundaries; reviewer and prerequisite fixtures are synthetic."""
import base64
from contextlib import closing, nullcontext, redirect_stdout
import fcntl
import hashlib
import io
import json
import os
from pathlib import Path
import re
import signal
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
import uuid
from unittest.mock import patch

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_check_worker as check_worker
from scripts.masterpiece import graph_execution as execution
from scripts.masterpiece import graph_scopes as scopes
from scripts.masterpiece import graph_handoffs as handoffs
from scripts.masterpiece import graph_workspace as workspace
from scripts.masterpiece import graph_repairs as repairs
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_completion as completion
from scripts.masterpiece.graph_dashboard import node_executable
from scripts.masterpiece import test_graph_scopes as fixtures


class SetupInstallationTests(unittest.TestCase):
    """The exceptional installation bridge cannot bypass source or completion review."""

    def fixture(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        home = Path(temporary.name).resolve()
        root, evidence = home / 'repository', home / 'candidate-evidence'
        root.mkdir(); evidence.mkdir()
        source = 'scripts/masterpiece/graph_execution.py'
        integration = 'docs/audit/VERIFICATION.md'
        parity = 'AGENTS.md'
        plans = [
            ('GRAPH-EXECUTION', 'SOURCE', [(source, b'E0', b'E1')]),
            ('GRAPH-INTEGRATION', 'SOURCE', [(integration, b'I0', b'I1')]),
            ('GRAPH-TOOL-PARITY', 'SOURCE', [(parity, b'P0', b'P1')]),
            ('GRAPH-DASHBOARD', 'VIEWER_CORRECTION',
             [(name, b'D0:' + name.encode(), b'D1:' + name.encode()) for name in execution.INSTALL_D_OWNERS]),
            ('GRAPH-EXECUTION', 'CONTRACT_DELTA', [(source, b'E1', b'E2')]),
        ]
        steps, pinned, final = [], [], {}
        for index, (task, stage, changes) in enumerate(plans):
            candidate = {'changes': [{'path': name, 'after_base64': base64.b64encode(after).decode()}
                                     for name, _, after in changes]}
            candidate_path = evidence / f'candidate-{index}.json'
            candidate_path.write_text(json.dumps(candidate))
            candidate_sha = hashlib.sha256(candidate_path.read_bytes()).hexdigest()
            manifest = {'candidate_sha256': candidate_sha,
                        'paths': [{'path': name, 'baseline_sha256': hashlib.sha256(before).hexdigest(),
                                   'after_sha256': hashlib.sha256(after).hexdigest()}
                                  for name, before, after in changes]}
            manifest_path = evidence / f'manifest-{index}.json'
            manifest_path.write_text(json.dumps(manifest))
            manifest_sha = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            steps.append({'task': task, 'stage': stage, 'candidate_path': str(candidate_path),
                          'candidate_sha256': candidate_sha, 'manifest_path': str(manifest_path),
                          'manifest_sha256': manifest_sha})
            pinned.append((task, stage, candidate_sha, manifest_sha))
            final.update({name: after for name, _, after in changes})
        for name, content in final.items():
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
        owners = {
            'GRAPH-EXECUTION': {source, *(name for name, owner in execution.INSTALL_D_OWNERS.items()
                                         if owner == 'GRAPH-EXECUTION')},
            'GRAPH-INTEGRATION': {integration}, 'GRAPH-TOOL-PARITY': {parity},
            'GRAPH-DASHBOARD': {name for name, owner in execution.INSTALL_D_OWNERS.items()
                                if owner == 'GRAPH-DASHBOARD'},
        }
        nodes = {task: {'payload': {'write_paths': sorted(paths)}} for task, paths in owners.items()}
        return root, steps, pinned, nodes

    def test_exact_image_chain_refuses_tampering_and_source_drift(self):
        root, steps, pinned, nodes = self.fixture()
        with patch.object(graph, 'ROOT', root), patch.object(graph, 'validate', return_value=(nodes, {}, [])), \
                patch.object(execution, 'INSTALL_STEPS', pinned):
            installed = execution._installation_steps({}, steps)
            self.assertEqual(len(installed), 5)
            candidate = Path(steps[0]['candidate_path'])
            original = candidate.read_bytes()
            try:
                candidate.write_bytes(original + b' ')
                with self.assertRaisesRegex(graph.GraphError, 'artifact changed'):
                    execution._installation_steps({}, steps)
            finally:
                candidate.write_bytes(original)
            manifest = Path(steps[0]['manifest_path'])
            original_manifest = manifest.read_bytes()
            try:
                manifest.write_bytes(original_manifest + b' ')
                with self.assertRaisesRegex(graph.GraphError, 'artifact changed'):
                    execution._installation_steps({}, steps)
            finally:
                manifest.write_bytes(original_manifest)
            path = root / 'scripts/masterpiece/graph_execution.py'
            path.write_bytes(b'unreviewed source drift')
            with self.assertRaisesRegex(graph.GraphError, 'differs from attested'):
                execution._installation_steps({}, steps)

    def test_failed_final_receipt_cannot_create_installation_request(self):
        from scripts.masterpiece import graph_bootstrap
        with patch.object(runtime, 'safe_directory', side_effect=lambda path: path), \
                patch.object(runtime, 'lease', return_value=nullcontext()), \
                patch.object(graph, 'build', return_value={}), \
                patch.object(graph_bootstrap, 'checks', side_effect=graph.GraphError('failed final runtime')), \
                patch.object(runtime, 'connect', side_effect=AssertionError('no review storage write')):
            with self.assertRaisesRegex(graph.GraphError, 'failed final runtime'):
                execution.prepare_installation(Path('/private/evidence'), 'owner', 'other-reviewer',
                                               'handoff', 0, {'kind': 'GRAPH_SETUP_INSTALLATION_INPUT_V1',
                                                              'steps': [{}] * 5})

    def test_accepted_installation_history_survives_later_source_change(self):
        root, steps, pinned, nodes = self.fixture()
        with patch.object(graph, 'ROOT', root), patch.object(graph, 'validate', return_value=(nodes, {}, [])), \
                patch.object(execution, 'INSTALL_STEPS', pinned):
            installed = execution._installation_steps({}, steps)
        old_binding = 'f' * 64
        attempts = {'GRAPH-PROJECTION': str(uuid.uuid4()), 'GRAPH-RUNTIME': str(uuid.uuid4())}
        request = {'id': str(uuid.uuid4()), 'kind': 'GRAPH_SETUP_INSTALLATION_REVIEW_V1',
                   'reviewer': 'other-reviewer', 'binding': old_binding, 'steps': steps,
                   'installed': installed, 'attempts': attempts, 'exclusions': execution.INSTALL_EXCLUSIONS}
        request_sha = graph.digest(request)
        response = {'request_id': request['id'], 'request_sha256': request_sha,
                    'reviewer': request['reviewer'], 'binding': old_binding,
                    'steps': [{'task': item['task'], 'stage': item['stage'],
                               'paths': [path['path'] for path in item['paths']],
                               'boundary': 'Exact installed image', 'evidence': 'Reviewed source bytes',
                               'falsifier': 'Changed candidate or manifest'} for item in installed],
                    'findings': [], 'in_scope_limitations': [], 'exclusions': execution.INSTALL_EXCLUSIONS}
        raw = json.dumps(response)
        row = {'id': request['id'], 'request': json.dumps(request), 'request_sha': request_sha,
               'response': raw, 'response_sha': hashlib.sha256(raw.encode()).hexdigest()}
        retained, artifacts = [], {}
        for task, identifier in attempts.items():
            report, log = root.parent / (identifier + '.json'), root.parent / (identifier + '.log')
            report.write_bytes(b'old passed report'); log.write_bytes(b'old passed log')
            retained.append({'id': identifier, 'task': task, 'state': 'PASSED', 'exit_code': 0,
                             'binding': old_binding, 'report_sha': hashlib.sha256(report.read_bytes()).hexdigest(),
                             'log_sha': hashlib.sha256(log.read_bytes()).hexdigest()})
            artifacts[(identifier, 'result.json')] = report
            artifacts[(identifier, 'output.log')] = log
        (root / 'scripts/masterpiece/graph_execution.py').write_bytes(b'later reviewed engineering work')
        with patch.object(graph, 'ROOT', root), patch.object(graph, 'build', side_effect=AssertionError('historical source need not match')), \
                patch.object(execution, 'INSTALL_STEPS', pinned), \
                patch.object(runtime, 'safe_directory', side_effect=lambda path: path), \
                patch.object(runtime, 'connect', return_value=nullcontext(object())), \
                patch.object(execution, '_installation_row', return_value=row), \
                patch.object(runtime, 'rows', return_value=retained), \
                patch.object(runtime, 'artifact', side_effect=lambda directory, attempt, name: artifacts[(attempt['id'], name)]):
            historical = execution.installation_history(root.parent)
        self.assertEqual(historical['state'], 'ACCEPTED_INSTALLATION_HISTORY')
        history, _ = completion._history_from_inputs({}, 'GRAPH-EXECUTION', ([], {}, {}), installation=historical)
        self.assertEqual(completion.implementation_scopes(history), [history[0]['id']])

    def test_attested_installation_still_requires_task_completion_review(self):
        evidence = {'state': 'ACCEPTED_INSTALLATION_HISTORY', 'request_id': str(uuid.uuid4()),
                    'request_sha256': 'a' * 64, 'review_sha256': 'b' * 64,
                    'members': ['GRAPH-EXECUTION', 'GRAPH-INTEGRATION', 'GRAPH-TOOL-PARITY']}
        history, _ = completion._history_from_inputs({}, 'GRAPH-EXECUTION', ([], {}, {}),
                                                      installation=evidence)
        self.assertEqual(history[0]['purpose'], 'ATTESTED_INSTALLATION')
        self.assertEqual(completion.implementation_scopes(history), [history[0]['id']])
        nodes = {'GRAPH-EXECUTION': {'kind': 'task'}}
        with patch.object(graph, 'validate', return_value=(nodes, {'GRAPH-EXECUTION': set()}, ['GRAPH-EXECUTION'])), \
                patch.object(completion, 'completion_targets', return_value=['GRAPH-EXECUTION']), \
                patch.object(completion, 'target', return_value={'trace': {}}), \
                patch.object(completion, 'base_available', return_value={}):
            projected = completion.project(Path('/private/evidence'), {}, ('binding', {}, []), [],
                                           {'GRAPH-EXECUTION': (history, [])}, {})
        self.assertEqual(projected['tasks'][0]['state'], 'NOT_ADMITTED')
        self.assertIn('no independent task-completion review', projected['tasks'][0]['reason'])


class ExecutionTests(unittest.TestCase):
    assign = fixtures.ScopeTests.assign
    request = fixtures.ScopeTests.request
    response = fixtures.RepairScopeTests.response
    record = fixtures.ScopeTests.record
    close = fixtures.ScopeTests.close

    def setUp(self):
        fixtures.ScopeTests.setUp(self)
        execution.initialize(self.directory)
        self.fault = None
        self.inject = ''
        self.command = execution.worker_command
        context = patch.object(execution, 'worker_command', side_effect=self.fixture_worker)
        context.start()
        self.addCleanup(context.stop)

    def fixture_worker(self, directory, key, dispatch, descriptors):
        # Only this subprocess's graph/prerequisite projection is synthetic.
        # The production worker, SQLite, filesystem, locks and publications run.
        source = f"""import os,sys,signal
from pathlib import Path
sys.path.insert(0,{str(runtime.ROOT)!r})
from scripts.masterpiece import graph_execution as e
from scripts.masterpiece import engineering_graph as g
from scripts.masterpiece import engineering_graph_runtime as r
with r.connect(Path({str(directory)!r})) as db:
    item=e.get(db,{key!r})
    row,request=e.scope_record(db,item['base'])
    value=e.repairs.historical_graph(db,row)
g.ROOT=Path(request['proposal']['baseline']['root'])
g.build=lambda: value
def fault(name):
    if name=={self.fault!r}: os.kill(os.getpid(),signal.SIGKILL)
{self.inject}
e.point=fault
from scripts.masterpiece.test_graph_admission import scope_declaration_fixture
with scope_declaration_fixture():
    e.worker(Path({str(directory)!r}),{key!r},{dispatch!r},{descriptors!r})
"""
        return [sys.executable, '-I', '-B', '-c', source]

    def admitted_scope(self, changes=None):
        if changes is not None:
            self.proposal = fixtures.fixtures.AdmissionProposalTests.prepare(self, changes={
                'changes': [{'path': name, 'after_base64': base64.b64encode(data).decode() if data is not None else None}
                            for name, data in changes.items()]})
        request = self.request()
        self.record(request)
        return request

    def apply(self, request, retry=False):
        return execution.apply(self.directory, 'codex-main', self.active['id'], 0,
                               request['request']['id'], retry=retry)

    def retained(self):
        with runtime.connect(self.directory) as db:
            return execution.records(db)

    def isolated(self, callback):
        fixture = ExecutionTests('runTest')
        try:
            fixture.setUp()
            callback(fixture)
        finally:
            fixture.doCleanups()

    def cli(self, verb, *arguments):
        output = io.StringIO()
        with redirect_stdout(output):
            code = graph.main([verb, '--root', str(self.root), '--evidence-dir', str(self.directory),
                '--owner', 'codex-main', '--handoff', self.active['id'], '--expected-seq', '0', *arguments])
        return code, json.loads(output.getvalue())

    def test_cli_refuses_failed_nested_execution_and_check(self):
        request = self.admitted_scope()
        self.fault = 'before_stage'
        code, result = self.cli('scope-execute', '--scope-id', request['request']['id'])
        self.assertEqual(code, 1, result)
        key = result['executions'][0]['id']
        self.assertEqual(result['executions'][0]['state'], 'NOT_APPLIED')
        self.assertEqual(self.cli('scope-execution-status', '--execution-id', key)[0], 0)
        self.fault = None
        self.assertEqual(self.cli('scope-execute', '--scope-id', request['request']['id'], '--retry')[0], 0)
        self.close(request)
        real_spawn = subprocess.Popen
        def refuse_check(command, *args, **kwargs):
            if any(str(value).endswith('/graph_check_worker.py') for value in command):
                raise OSError('fixture launch refusal')
            return real_spawn(command, *args, **kwargs)
        with patch.object(runtime.subprocess, 'Popen', side_effect=refuse_check):
            code, result = self.cli('execution-check', '--execution-id', key, '--task', 'GRAPH-PROJECTION')
        self.assertEqual(code, 1, result)
        self.assertIn('check', result)
        self.assertEqual(result['check']['state'], 'INDETERMINATE')
        self.assertEqual(len(self.retained()[0]['checks']), 1)
        self.assertIsNone(execution.recommendation(self.directory), 'failed check must yield to repair/retry')
        self.assertEqual((self.root / 'src/edit.txt').read_bytes(), b'exact proposed delta\n')
        with self.assertRaisesRegex(graph.GraphError, 'explicit joined check retry'):
            execution.check(self.directory, 'codex-main', self.active['id'], 0, key, 'GRAPH-PROJECTION')
        with patch.object(runtime.subprocess, 'Popen', side_effect=refuse_check):
            code, result = self.cli('execution-check', '--execution-id', key, '--task', 'GRAPH-PROJECTION', '--retry')
        self.assertEqual(code, 1, result)
        self.assertEqual(len(self.retained()[0]['checks']), 2)
        self.assertEqual(len(self.retained()[0]['dispatches']), 2, 'check retry must not reapply source')

    def test_preflight_refusals_preserve_every_target(self):
        for refusal in ('device', 'sync'):
            with self.subTest(refusal=refusal):
                def reject(fixture):
                    requested = fixture.admitted_scope({'src/edit.txt': b'first\n', 'src/new.txt': b'second\n'})
                    before = workspace.snapshot(fixture.root)
                    if refusal == 'sync':
                        fixture.inject = "    if name=='before_stage': e.sync_directory=lambda path: (_ for _ in ()).throw(OSError('fixture fsync unsupported'))"
                    else:
                        # Model a different staging device; do not monkeypatch
                        # publication or bypass the production preflight.
                        fixture.inject = """    if name=='before_stage':
        from types import SimpleNamespace
        original=Path.stat
        stage_root=Path(""" + repr(str(fixture.directory)) + """)
        def other_device(path,*args,**kwargs):
            info=original(path,*args,**kwargs)
            return SimpleNamespace(st_dev=info.st_dev+1) if path.parent==stage_root and path.is_dir() else info
        Path.stat=other_device
"""
                        # Avoid recursive Path.is_dir inside the injected stat.
                        fixture.inject = fixture.inject.replace('path.is_dir()', '__import__("stat").S_ISDIR(info.st_mode)')
                    observed = fixture.apply(requested)
                    self.assertEqual(observed['executions'][0]['state'], 'NOT_APPLIED', observed)
                    self.assertEqual(workspace.snapshot(fixture.root), before)
                    item = fixture.retained()[0]
                    self.assertNotIn('INTENT', [event['kind'] for event in item['events']])
                    exit_event = next(event for event in item['events'] if event['kind'] == 'EXIT')
                    self.assertNotEqual(exit_event['data']['exit_code'], 0)
                    log = fixture.directory / item['dispatches'][0]['id'] / 'output.log'
                    self.assertIn('same-device' if refusal == 'device' else 'fsync unsupported', log.read_text())
                self.isolated(reject)

    def test_dirty_executable_and_created_absence_are_exact(self):
        target = self.root / 'src/edit.txt'
        target.write_bytes(b'engineer work\n')
        target.chmod(0o751)
        request = self.admitted_scope({'src/edit.txt': b'engineer work\nrequested addition\n', 'src/new.txt': b'new\n'})
        self.assertTrue(request['request']['proposal']['capsule']['changes'][0]['dirty_preservation_review_required'])
        result = self.apply(request)
        self.assertEqual(result['executions'][0]['state'], 'MATCHES_PROPOSAL', result)
        self.assertEqual(target.stat().st_mode & 0o7777, 0o751)
        self.assertEqual(target.read_bytes(), b'engineer work\nrequested addition\n')
        self.assertEqual((self.root / 'src/new.txt').stat().st_mode & 0o7777, 0o644)

    def test_pending_rejected_and_stale_authority_never_dispatch(self):
        request = self.request()
        before = workspace.snapshot(self.root)
        with self.assertRaisesRegex(graph.GraphError, 'does not grant'):
            self.apply(request)
        self.record(request, self.response(request, decision='REJECT', findings=['fixture rejection'], changes=[]))
        with self.assertRaisesRegex(graph.GraphError, 'does not grant'):
            self.apply(request)
        self.assertEqual(self.retained(), [])
        self.assertEqual(workspace.snapshot(self.root), before)
        def stale(fixture):
            requested = fixture.admitted_scope()
            for owner, seq in [('wrong-owner', 0), ('codex-main', 1)]:
                with self.assertRaises(graph.GraphError):
                    execution.apply(fixture.directory, owner, fixture.active['id'], seq, requested['request']['id'])
            with patch.object(graph, 'ROOT', runtime.ROOT):
                handoffs.append(fixture.directory, fixture.active['id'], 'codex-main', 0, 'CHECKPOINT',
                    {'summary': 'Changed evidence', 'next_action': 'Re-review', 'findings': []})
            with self.assertRaises(graph.GraphError):
                execution.apply(fixture.directory, 'codex-main', fixture.active['id'], 1, requested['request']['id'])
            self.assertEqual(fixture.retained(), [])
            self.assertEqual((fixture.root / 'src/edit.txt').read_bytes(), b'base\n')
        self.isolated(stale)

    def test_invalid_graph_keeps_byte_observation_but_blocks_checks(self):
        request = self.admitted_scope()
        self.inject = "    if name=='after_publish:0': g.build=lambda: (_ for _ in ()).throw(g.GraphError('fixture invalid graph'))"
        observed = self.apply(request)
        self.assertEqual(observed['executions'][0]['state'], 'MATCHES_PROPOSAL')
        item = self.retained()[0]
        event = next(event for event in item['events'] if event['kind'] == 'OBSERVED')
        self.assertEqual(event['data']['graph_error'], 'fixture invalid graph')
        with patch.object(graph, 'build', side_effect=graph.GraphError('fixture invalid graph')):
            self.assertEqual(execution.observe(self.directory)['executions'][0]['graph_error'], 'fixture invalid graph')
            self.close(request)
            with self.assertRaisesRegex(graph.GraphError, 'valid graph|explicit recovery'):
                execution.check(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'], 'GRAPH-PROJECTION')

    def test_sealed_log_changes_and_missing_bytes_refuse(self):
        request = self.admitted_scope()
        result = self.apply(request)
        item = self.retained()[0]
        key = result['executions'][0]['id']
        log = self.directory / item['dispatches'][0]['id'] / 'output.log'
        original = log.read_bytes()
        before = self.retained()
        self.close(request)
        for missing in (False, True):
            with self.subTest(missing=missing):
                try:
                    if missing:
                        log.unlink()
                    else:
                        log.write_bytes(original + b'not retained evidence\n')
                    for action in (lambda: execution.observe(self.directory),
                                   lambda: execution.check(self.directory, 'codex-main', self.active['id'], 0, key, 'GRAPH-PROJECTION')):
                        with self.assertRaisesRegex(graph.GraphError, 'sealed execution log'):
                            action()
                    self.assertEqual(self.retained(), before)
                finally:
                    log.write_bytes(original)

    def test_coordinator_death_after_terminal_exit_preserves_log_and_join(self):
        request = self.admitted_scope()
        template = self.fixture_worker(self.directory, 'EXECUTION_KEY', 'DISPATCH_ID', ('LEASE_FDS',))[-1]
        source = f"""import os,sys
from pathlib import Path
sys.path.insert(0,{str(runtime.ROOT)!r})
from scripts.masterpiece import graph_execution as e
from scripts.masterpiece import engineering_graph as g
from scripts.masterpiece import engineering_graph_runtime as r
with r.connect(Path({str(self.directory)!r})) as db:
    row=e.scopes.opened(db)
    request=g.strict_json(row['request'])
    value=e.repairs.historical_graph(db,row)
g.ROOT=Path(request['proposal']['baseline']['root'])
g.build=lambda: value
e.scopes.eligible=lambda *args,**kwargs: None
template={template!r}
e.worker_command=lambda directory,key,dispatch,descriptors: [sys.executable,'-I','-B','-c',template.replace(repr('EXECUTION_KEY'),repr(key)).replace(repr('DISPATCH_ID'),repr(dispatch)).replace(repr(('LEASE_FDS',)),repr(descriptors))]
original=e.event
def record_then_die(directory,key,kind,data):
    original(directory,key,kind,data)
    if kind=='EXIT': os._exit(74)
e.event=record_then_die
from scripts.masterpiece.test_graph_admission import scope_declaration_fixture
with scope_declaration_fixture():
    e.apply(Path({str(self.directory)!r}),'codex-main',{self.active['id']!r},0,{request['request']['id']!r})
"""
        result = subprocess.run([sys.executable, '-I', '-B', '-c', source],
            env={'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1',
                 'BRIGHTPATH_GRAPH_NODE_EXECUTABLE': node_executable()},
            capture_output=True, timeout=60, pass_fds=runtime.INHERITED_LEASES)
        self.assertEqual(result.returncode, 74, result.stderr.decode())
        item = self.retained()[0]
        self.assertEqual(item['events'][-1]['kind'], 'EXIT')
        self.assertTrue(item['events'][-1]['data']['quiescent'])
        self.assertEqual((self.root / 'src/edit.txt').read_bytes(), b'exact proposed delta\n')
        self.assertEqual(controller.next_work(self.directory)['action'], 'RECONCILE_EXECUTION')
        self.close(request)
        self.assertEqual(controller.next_work(self.directory)['action'], 'RECONCILE_EXECUTION')
        log = self.directory / item['dispatches'][0]['id'] / 'output.log'
        original = log.read_bytes()
        for missing in (False, True):
            with self.subTest(missing_terminal_log=missing):
                try:
                    if missing:
                        log.unlink()
                    else:
                        log.write_bytes(original + b'changed after terminal exit\n')
                    with self.assertRaisesRegex(graph.GraphError, 'exit log changed before sealing'):
                        execution.reconcile(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'])
                    self.assertEqual(self.retained()[0], item)
                finally:
                    log.write_bytes(original)
        execution.reconcile(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'])
        next_action = controller.next_work(self.directory)
        self.assertEqual(next_action['action'], 'RUN_JOINED_EXECUTION_CHECK')
        self.assertEqual(next_action['execution'], item['base']['id'])
        checked = execution.check(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'], 'GRAPH-PROJECTION')
        self.assertEqual(checked['check']['state'], 'PASSED', Path(checked['check']['log']).read_text())

    def test_schema_and_impossible_event_histories_refuse(self):
        with closing(sqlite3.connect(':memory:')) as malformed:
            for sql in execution.SCHEMA.values():
                malformed.execute(re.sub(r', PRIMARY KEY\([^)]*\)', '', sql)
                    .replace(' PRIMARY KEY', '').replace(' UNIQUE', '').replace(' NOT NULL', ''))
            with self.assertRaisesRegex(graph.GraphError, 'schema changed'):
                execution.ready(malformed)
        requested = self.admitted_scope()
        self.apply(requested)
        for kind, transform in (
            ('STAGED', lambda data: {**data, 'images': 'not-images'}),
            ('INTENT', lambda data: {**data, 'index': -1}),
            ('PUBLISHED', lambda data: {**data, 'index': 1}),
            ('EXIT', lambda data: {**data, 'log_sha': 'not-a-hash'}),
            ('SEALED', lambda data: {**data, 'log': {'size': True, 'sha256': '0' * 64}}),
        ):
            with self.subTest(event=kind), runtime.connect(self.directory, writable=True) as db:
                db.execute('SAVEPOINT hostile_history')
                try:
                    item = execution.records(db)[0]
                    head = graph.digest(item['base'])
                    for row in list(db.execute('SELECT * FROM graph_execution_events ORDER BY seq')):
                        data = graph.strict_json(row['payload'])
                        if row['kind'] == kind:
                            data = transform(data)
                        sha = execution.event_digest(row['execution'], row['seq'], row['kind'], data, head)
                        db.execute('UPDATE graph_execution_events SET payload=?,previous_sha=?,sha=? WHERE execution=? AND seq=?',
                            (json.dumps(data), head, sha, row['execution'], row['seq']))
                        head = sha
                    with self.assertRaises(graph.GraphError):
                        execution.records(db)
                finally:
                    db.execute('ROLLBACK TO hostile_history')
                    db.execute('RELEASE hostile_history')
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('SAVEPOINT absent_join')
            try:
                item = execution.records(db)[0]
                link = {'attempt': str(__import__('uuid').uuid4()), 'task': 'GRAPH-RUNTIME'}
                execution.append(db, item['base']['id'], 'CHECK_RESERVED', link)
                db.execute('INSERT INTO graph_execution_checks VALUES (?,?,?)', (item['base']['id'], link['attempt'], link['task']))
                with self.assertRaisesRegex(graph.GraphError, 'identity/plan/attempt'):
                    execution.records(db)
            finally:
                db.execute('ROLLBACK TO absent_join')
                db.execute('RELEASE absent_join')

    def test_late_projection_workspace_drift_cannot_reserve_check(self):
        request = self.admitted_scope()
        self.apply(request)
        self.close(request)
        item = self.retained()[0]
        project = runtime.project
        def late(*args):
            result = project(*args)
            (self.root / 'src/keep.txt').write_bytes(b'late outside change\n')
            return result
        with patch.object(runtime, 'project', side_effect=late):
            with self.assertRaisesRegex(graph.GraphError, 'workspace/source changed'):
                execution.check(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'], 'GRAPH-PROJECTION')
        self.assertEqual(runtime.rows(self.directory), [])
        self.assertEqual(self.retained()[0]['checks'], [])
        self.assertEqual((self.root / 'src/keep.txt').read_bytes(), b'late outside change\n')

    def test_failed_join_yields_reviewed_repair_and_abandoned_repair_allows_retry(self):
        for abandon in (True, False):
            with self.subTest(abandoned_repair=abandon):
                def recover(fixture):
                    origin = fixture.admitted_scope()
                    fixture.apply(origin)
                    fixture.close(origin)
                    key = fixture.retained()[0]['base']['id']
                    spawn = subprocess.Popen
                    def failed_worker(command, *args, **kwargs):
                        if any(str(value).endswith('/graph_check_worker.py') for value in command):
                            command = [sys.executable, '-I', '-c', "print('fixture check failed before result');raise SystemExit(1)"]
                        return spawn(command, *args, **kwargs)
                    with patch.object(runtime.subprocess, 'Popen', side_effect=failed_worker):
                        failed = execution.check(fixture.directory, 'codex-main', fixture.active['id'], 0, key, 'GRAPH-PROJECTION')
                    self.assertEqual(failed['check']['state'], 'INDETERMINATE')
                    original = fixture.retained()[0]
                    fixture.proposal = fixtures.fixtures.AdmissionProposalTests.prepare(fixture, changes={'changes': [
                        {'path': 'src/edit.txt', 'after_base64': base64.b64encode(b'repaired\n').decode()}]})
                    repair = {'origin_scope': origin['request']['id'], 'failed_attempt': failed['check']['attempt'],
                        'clause': 'INV-VERIFY-052', 'diagnosis': 'Retained fixture check failure requires exact reviewed correction.'}
                    selection = {'action': 'REVALIDATE_HANDOFF', 'node': 'GRAPH-ADMISSION', 'handoff': {'id': fixture.active['id']},
                        'prerequisite_action': {'action': 'INSPECT_AND_REPAIR_CHECK', 'node': 'GRAPH-PROJECTION', 'attempt': failed['check']['attempt']}}
                    with patch.object(controller, 'next_work', return_value=selection):
                        corrective = fixture.request(repair=repair)
                        fixture.record(corrective)
                        with self.assertRaisesRegex(graph.GraphError, 'explicit scope close'):
                            execution.check(fixture.directory, 'codex-main', fixture.active['id'], 0, key, 'GRAPH-PROJECTION', retry=True)
                        if not abandon:
                            self.assertEqual(fixture.apply(corrective)['executions'][0]['state'], 'MATCHES_PROPOSAL')
                        fixture.close(corrective)
                    if not abandon:
                        with self.assertRaisesRegex(graph.GraphError, 'later scope supersedes'):
                            execution.check(fixture.directory, 'codex-main', fixture.active['id'], 0, key, 'GRAPH-PROJECTION', retry=True)
                        self.assertEqual(fixture.retained()[0], original)
                        key = fixture.retained()[1]['base']['id']
                    result = execution.check(fixture.directory, 'codex-main', fixture.active['id'], 0, key, 'GRAPH-PROJECTION', retry=True)
                    self.assertEqual(result['check']['state'], 'PASSED', Path(result['check']['log']).read_text())
                    self.assertEqual(runtime.rows(fixture.directory)[0]['id'], failed['check']['attempt'])
                    self.assertEqual(runtime.rows(fixture.directory)[0]['state'], 'INDETERMINATE')
                    self.assertEqual(len(fixture.retained()), 1 if abandon else 2)
                self.isolated(recover)

    def test_real_joined_attempt(self):
        request = self.admitted_scope()
        original = workspace.snapshot(self.root)
        applied = self.apply(request)
        self.assertEqual(applied['executions'][0]['state'], 'MATCHES_PROPOSAL', applied)
        item = self.retained()[0]
        self.assertEqual(len(item['dispatches']), 1)
        self.assertEqual((self.root / 'src/edit.txt').read_bytes(), b'exact proposed delta\n')
        self.assertEqual(workspace.snapshot(self.root)['git'], original['git'])
        self.assertEqual((self.root / 'src/keep.txt').read_bytes(), b'untouched\n')
        with self.assertRaisesRegex(graph.GraphError, 'explicit scope close'):
            execution.check(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'], 'GRAPH-PROJECTION')
        self.close(request)
        # Current pre-change prerequisite replay is deliberately unavailable.
        # Exact applied provenance must still let the real fixed projection run.
        with patch.object(scopes, 'eligible', side_effect=AssertionError('circular pre-change approval')):
            result = execution.check(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'], 'GRAPH-PROJECTION')
        self.assertEqual(result['check']['state'], 'PASSED', Path(result['check']['log']).read_text())
        linked = self.retained()[0]['checks']
        self.assertEqual(linked, [{'attempt': result['check']['attempt'], 'task': 'GRAPH-PROJECTION'}])
        attempt = next(row for row in runtime.rows(self.directory) if row['id'] == linked[0]['attempt'])
        self.assertTrue(runtime.admitted(self.directory, attempt, runtime.binding(self.value)))
        self.assertFalse(result['completion_authority'])
        before = self.retained()
        duplicate = execution.check(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'], 'GRAPH-PROJECTION')
        self.assertEqual(duplicate['check']['reused'], result['check']['attempt'])
        self.assertEqual(self.retained(), before)
        self.assertEqual(len(runtime.rows(self.directory)), 1, 'lost acknowledgement must not launch the next check')
        # The check link exists before any worker can execute; failure of link
        # admission rolls the attempt insertion back rather than orphaning it.
        with runtime.connect(self.directory) as db:
            current = execution.get(db, item['base']['id'])
        attempts_before = runtime.rows(self.directory)
        with runtime.lease(self.directory) as lease:
            with patch.object(execution, 'reserve_check', side_effect=graph.GraphError('link reservation refused')):
                with self.assertRaisesRegex(graph.GraphError, 'link reservation refused'):
                    runtime.execute_locked(self.directory, lease, 'GRAPH-PROJECTION', join={'linked_attempts': []})
        self.assertEqual(runtime.rows(self.directory), attempts_before)
        self.assertEqual(self.retained()[0], current)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('SAVEPOINT missing_attempt')
            try:
                db.execute('DELETE FROM attempts WHERE id=?', (linked[0]['attempt'],))
                with self.assertRaises(graph.GraphError):
                    execution.records(db)
            finally:
                db.execute('ROLLBACK TO missing_attempt')
                db.execute('RELEASE missing_attempt')
        admitted = runtime.admitted
        def late_admission(*args):
            result = admitted(*args)
            if result:
                (self.root / 'src/keep.txt').write_bytes(b'late admitted edit\n')
            return result
        with patch.object(runtime, 'admitted', side_effect=late_admission):
            with self.assertRaisesRegex(graph.GraphError, 'exact current after-images'):
                execution.check(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'], 'GRAPH-PROJECTION')
        (self.root / 'src/keep.txt').write_bytes(b'untouched\n')
        observe = execution.observation
        epoch = repairs.recovery_epoch
        observed = False
        def mark_observed(*args):
            nonlocal observed
            result = observe(*args)
            observed = True
            return result
        def late_epoch(db):
            result = epoch(db)
            if observed:
                (self.root / 'src/keep.txt').write_bytes(b'late epoch edit\n')
            return result
        with patch.object(execution, 'observation', side_effect=mark_observed), patch.object(repairs, 'recovery_epoch', side_effect=late_epoch):
            with self.assertRaisesRegex(graph.GraphError, 'workspace/source changed'):
                execution.check_context(self.directory, item['base']['id'], 'codex-main', self.active['id'], 0)
        (self.root / 'src/keep.txt').write_bytes(b'untouched\n')
        for boundary in ('observation', 'check'):
            with self.subTest(late_workspace_drift=boundary):
                original_binding = runtime.binding
                def late(value):
                    result = original_binding(value)
                    (self.root / 'src/keep.txt').write_bytes(b'late outside edit\n')
                    return result
                with patch.object(runtime, 'binding', side_effect=late), self.assertRaisesRegex(graph.GraphError, 'workspace changed'):
                    if boundary == 'observation':
                        execution.observe(self.directory, item['base']['id'])
                    else:
                        execution.check(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'], 'GRAPH-PROJECTION')
                (self.root / 'src/keep.txt').write_bytes(b'untouched\n')

    def joined_history_fixture(self):
        request = self.admitted_scope()
        self.apply(request)
        key = self.retained()[0]['base']['id']
        self.close(request)
        result = execution.check(self.directory, 'codex-main', self.active['id'], 0, key, 'GRAPH-PROJECTION')
        self.assertEqual(result['check']['state'], 'PASSED')
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            repairs.ensure_attempt_epochs(db)
        return key, result['check']['attempt']

    def dispatch_history_fixture(self):
        # History-shaped fixture only: the separate real-process tests prove
        # operational worker admission/publication. No source write occurs here.
        self.scope_inventory_fixture(2)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('CREATE TABLE fixture_history (value)')
            db.execute('INSERT INTO fixture_history VALUES (?)', ('retained',))
            key = execution.records(db)[0]['base']['id']
            dispatch = str(uuid.uuid4())
            execution.append(db, key, 'DISPATCH', {'dispatch': dispatch})
            execution.append(db, key, 'GROUP', {'dispatch': dispatch, 'group': 123456})
        with runtime.connect(self.directory) as db:
            history, record = execution._capture_dispatch_history(db, key, dispatch)
            _, request = execution.scope_record(db, record['base'])
        staged = {'dispatch': dispatch, 'images': [
            {'index': index, 'identity': change['after']}
            for index, change in enumerate(request['proposal']['capsule']['changes'])]}
        return history, staged

    def _assert_dispatch_history_exact_append_and_publication_transaction(self):
        history, staged = self.dispatch_history_fixture()
        history.event(self.directory, 'STAGED', staged)
        history.event(self.directory, 'INTENT', {'dispatch': history.dispatch, 'index': 0})
        with history.publication(self.directory):
            with closing(sqlite3.connect(self.directory / 'attempts.sqlite3', timeout=0)) as other:
                with self.assertRaisesRegex(sqlite3.OperationalError, 'locked'):
                    other.execute('BEGIN IMMEDIATE')
        history.event(self.directory, 'PUBLISHED', {'dispatch': history.dispatch, 'index': 0})
        with runtime.connect(self.directory) as db:
            current = execution.get(db, history.key)
            self.assertEqual((current['head'], current['seq']), (history.head, history.seq))
            self.assertEqual(execution._raw_execution_prefix(db, history.key), history.prefix)
            with patch.object(scopes, 'rows', wraps=scopes.rows) as validated:
                fresh, again = execution._capture_dispatch_history(db, history.key, history.dispatch)
                self.assertGreaterEqual(validated.call_count, 1, 'a fresh capture revalidates all history')
            self.assertEqual(again, current)
            self.assertIsNot(fresh, history)

    def _assert_dispatch_history_fence_covers_raw_schema_rows_types_and_order(self):
        history, _ = self.dispatch_history_fixture()
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            tables = [row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")]
            for table in tables:
                quoted = '"' + table.replace('"', '""') + '"'
                row = db.execute('SELECT rowid FROM ' + quoted + ' LIMIT 1').fetchone()
                if row is None:
                    continue
                with self.subTest(table=table):
                    db.execute('SAVEPOINT hostile')
                    db.execute('DELETE FROM ' + quoted + ' WHERE rowid=?', (row[0],))
                    with self.assertRaisesRegex(graph.GraphError, 'history changed'):
                        history._unchanged(db)
                    db.execute('ROLLBACK TO hostile'); db.execute('RELEASE hostile')
            for sql, parameters in (
                ('CREATE VIEW fixture_view AS SELECT value FROM fixture_history', ()),
                ('UPDATE fixture_history SET rowid=rowid+100', ()),
                ('UPDATE fixture_history SET value=?', (b'retained',)),
                ('UPDATE fixture_history SET value=?', (None,)),
                ('UPDATE fixture_history SET value=?', (1,)),
                ('UPDATE fixture_history SET value=?', (1.0,)),
            ):
                with self.subTest(sql=sql, parameters=parameters):
                    db.execute('SAVEPOINT hostile'); db.execute(sql, parameters)
                    with self.assertRaisesRegex(graph.GraphError, 'history changed'):
                        history._unchanged(db)
                    db.execute('ROLLBACK TO hostile'); db.execute('RELEASE hostile')
            history._unchanged(db)

    def _assert_dispatch_history_external_change_refuses_event_and_publication(self):
        history, staged = self.dispatch_history_fixture()
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("UPDATE graph_scopes SET request=request || ' ' WHERE id != (SELECT scope FROM graph_executions WHERE id=?)", (history.key,))
        before = (history.head, history.seq, history.prefix)
        with self.assertRaisesRegex(graph.GraphError, 'history changed'):
            history.event(self.directory, 'STAGED', staged)
        reached = False
        with self.assertRaisesRegex(graph.GraphError, 'history changed'):
            with history.publication(self.directory):
                reached = True
        self.assertFalse(reached)
        self.assertEqual((history.head, history.seq, history.prefix), before)
        with runtime.connect(self.directory) as db:
            with self.assertRaisesRegex(graph.GraphError, 'retained scope bytes changed'):
                execution.get(db, history.key)
            with self.assertRaisesRegex(graph.GraphError, 'retained scope bytes changed'):
                execution._capture_dispatch_history(db, history.key, history.dispatch)

    def _assert_dispatch_history_refuses_self_consistent_external_current_stream(self):
        for variant in ('append', 'raw_rewrite', 'rehashed_rewrite'):
            with self.subTest(variant=variant):
                def hostile(fixture):
                    history, staged = fixture.dispatch_history_fixture()
                    with runtime.connect(fixture.directory, writable=True) as db:
                        db.execute('BEGIN IMMEDIATE')
                        if variant == 'append':
                            execution.append(db, history.key, 'STAGED', staged)
                        elif variant == 'raw_rewrite':
                            db.execute("UPDATE graph_execution_events SET payload=payload || ' ' WHERE execution=? AND kind='GROUP'", (history.key,))
                        else:
                            data = {'dispatch': history.dispatch, 'group': 123457}
                            row = db.execute("SELECT * FROM graph_execution_events WHERE execution=? AND kind='GROUP'", (history.key,)).fetchone()
                            db.execute('UPDATE graph_execution_events SET payload=?,sha=? WHERE execution=? AND seq=?',
                                (json.dumps(data), execution.event_digest(history.key, row['seq'], row['kind'], data, row['previous_sha']), history.key, row['seq']))
                        self.assertIsNotNone(execution.get(db, history.key), 'the external history is internally self-consistent')
                    with self.assertRaisesRegex(graph.GraphError, 'history changed'):
                        history.event(fixture.directory, 'STAGED', staged)
                    with self.assertRaisesRegex(graph.GraphError, 'history changed'):
                        with history.publication(fixture.directory):
                            self.fail('unexpected publication')
                self.isolated(hostile)

    def _assert_dispatch_history_trigger_effects_roll_back_and_do_not_advance(self):
        for variant in ('outside', 'current_extra', 'current_prefix'):
            with self.subTest(variant=variant):
                def hostile(fixture):
                    history, staged = fixture.dispatch_history_fixture()
                    if variant == 'outside':
                        action = "UPDATE fixture_history SET value='trigger change';"
                    elif variant == 'current_prefix':
                        action = "UPDATE graph_execution_events SET payload=payload || ' ' WHERE kind='GROUP';"
                    else:
                        owned_sha = execution.event_digest(history.key, history.seq + 1, 'STAGED', staged, history.head)
                        data = {'source': '1' * 64, 'graph_error': None, 'conformance': {
                            'state': 'NOT_APPLIED', 'violations': [], 'pending': [], 'applied': [],
                            'dirty_preservation_review_required': [], 'implementation_authority': False, 'completion_authority': False}}
                        payload = json.dumps(data, sort_keys=True)
                        sha = execution.event_digest(history.key, history.seq + 2, 'OBSERVED', data, owned_sha)
                        values = (history.key, history.seq + 2, 'OBSERVED', payload, owned_sha, sha)
                        quote = lambda value: str(value) if type(value) is int else "'" + value.replace("'", "''") + "'"
                        action = 'INSERT INTO graph_execution_events VALUES (' + ','.join(quote(value) for value in values) + ');'
                    with runtime.connect(fixture.directory, writable=True) as db:
                        db.execute("CREATE TRIGGER fixture_trigger AFTER INSERT ON graph_execution_events WHEN NEW.kind='STAGED' BEGIN " + action + ' END')
                    with runtime.connect(fixture.directory) as db:
                        # A preexisting trigger is part of the captured schema;
                        # full validation alone does not prohibit its effects.
                        history, _ = execution._capture_dispatch_history(db, history.key, history.dispatch)
                    before = (history.head, history.seq, history.prefix)
                    with self.assertRaisesRegex(graph.GraphError, 'changed other retained history'):
                        history.event(fixture.directory, 'STAGED', staged)
                    self.assertEqual((history.head, history.seq, history.prefix), before)
                    with runtime.connect(fixture.directory) as db:
                        self.assertEqual(execution._raw_execution_prefix(db, history.key), history.prefix)
                        self.assertEqual(execution._raw_history_fence(db, history.key), history.fence)
                self.isolated(hostile)

    def _assert_dispatch_history_failure_keeps_cursor_and_replays_current_chain(self):
        history, staged = self.dispatch_history_fixture()
        before = (history.head, history.seq, history.prefix)
        with self.assertRaisesRegex(graph.GraphError, 'invalid execution publication order'):
            history.event(self.directory, 'INTENT', {'dispatch': history.dispatch, 'index': 0})
        self.assertEqual((history.head, history.seq, history.prefix), before)
        real = runtime.connect
        from contextlib import contextmanager
        @contextmanager
        def failed_commit(directory, *, writable=False):
            with real(directory, writable=writable) as db:
                yield db
                if writable:
                    raise sqlite3.OperationalError('fixture commit failure')
        with patch.object(runtime, 'connect', failed_commit), self.assertRaisesRegex(sqlite3.OperationalError, 'commit failure'):
            history.event(self.directory, 'STAGED', staged)
        self.assertEqual((history.head, history.seq, history.prefix), before)
        with runtime.connect(self.directory) as db:
            self.assertEqual(execution._raw_execution_prefix(db, history.key), history.prefix)
        with self.assertRaisesRegex(OSError, 'fixture publication failure'):
            with history.publication(self.directory):
                raise OSError('fixture publication failure')
        self.assertEqual((history.head, history.seq, history.prefix), before)
        history.event(self.directory, 'STAGED', staged)
        self.assertEqual(history.seq, before[1] + 1)

    def _assert_dispatch_history_capture_uses_same_snapshot_and_detects_next_commit(self):
        history, staged = self.dispatch_history_fixture()
        with runtime.connect(self.directory, writable=True) as db:
            self.assertEqual(db.execute('PRAGMA journal_mode=WAL').fetchone()[0], 'wal')
        original_state = runtime.storage_state
        def admitted_fixture(directory, db=None):
            self.assertEqual(directory, self.directory)
            current = original_state(directory, db)
            self.assertEqual(current['mode'], 'wal')
            return {**current, 'state': 'CURRENT_WAL'}  # Private concurrency fixture only.
        full_get = execution.get
        committed = False
        def concurrent_get(db, key):
            nonlocal committed
            self.assertTrue(db.in_transaction)
            result = full_get(db, key)
            if not committed:
                with closing(sqlite3.connect(self.directory / 'attempts.sqlite3', timeout=2)) as writer:
                    writer.execute("UPDATE fixture_history SET value='external commit'")
                    writer.commit()
                committed = True
            return result
        with patch.object(runtime, 'storage_state', side_effect=admitted_fixture):
            with runtime.connect(self.directory) as db, patch.object(execution, 'get', side_effect=concurrent_get):
                captured, _ = execution._capture_dispatch_history(db, history.key, history.dispatch)
                self.assertEqual(captured.fence, history.fence, 'full validation and fence share the old snapshot')
                self.assertTrue(committed)
            with self.assertRaisesRegex(graph.GraphError, 'history changed'):
                captured.event(self.directory, 'STAGED', staged)

    def scope_inventory_fixture(self, count=6, from_scope=None):
        if from_scope is None:
            requested = self.admitted_scope()
            self.close(requested)
        # Parser-scale fixture: clone a closed, synthetically reviewed scope.
        # These reservations are not independently admitted publications. Real
        # SQLite ordering, inventory hashes and per-base review validation run.
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            seed = next(row for row in scopes.rows(db) if from_scope is None or row['id'] == from_scope)
            epoch = repairs.recovery_epoch(db)
            for index in range(count):
                row = dict(seed)
                request = graph.strict_json(row['request'])
                if index or from_scope is not None:
                    row['id'] = request['id'] = str(uuid.uuid4())
                    row['request'] = json.dumps(request)
                    row['request_sha'] = hashlib.sha256(row['request'].encode()).hexdigest()
                    response = graph.strict_json(row['response'])
                    response.update(request_id=row['id'], request_sha256=row['request_sha'])
                    row['response'] = json.dumps(response)
                    row['response_sha'] = hashlib.sha256(row['response'].encode()).hexdigest()
                    # Retain a closed parser record without asserting a new
                    # operational closure or current scope admission.
                    row['closure'] = row['closure'].replace(seed['id'], row['id']).replace(seed['request_sha'], row['request_sha'])
                    row['closure_sha'] = hashlib.sha256(row['closure'].encode()).hexdigest()
                    db.execute(f"INSERT INTO graph_scopes ({','.join(row)}) VALUES ({','.join('?' for _ in row)})", tuple(row.values()))
                p = request['proposal']
                base = {'id': str(uuid.uuid4()), 'scope': row['id'],
                        'request_sha': row['request_sha'], 'review_sha': row['response_sha'],
                        'handoff': p['handoff'], 'head': request['handoff_head'],
                        'owner': p['owner'], 'seq': p['seq'], 'task': p['task'],
                        'source': p['source_binding'], 'epoch': epoch,
                        'checks': list(execution.PLAN), 'purpose': 'IMPLEMENTATION'}
                db.execute('INSERT INTO graph_executions VALUES (?,?,?,?)',
                           (base['id'], row['id'], json.dumps(base), graph.digest(base)))

    def test_scope_inventory_once_per_snapshot_and_public_observer_is_independent(self):
        self.scope_inventory_fixture(8)
        with runtime.connect(self.directory, writable=True) as db:
            expected = execution.records(db)
            real = scopes.rows
            def in_snapshot(connection):
                self.assertTrue(connection.in_transaction)
                return real(connection)
            with patch.object(scopes, 'rows', side_effect=in_snapshot) as validate:
                self.assertEqual(execution.records(db), expected)
                self.assertEqual(validate.call_count, 1)
                self.assertEqual(execution.records(db), expected)
                self.assertEqual(validate.call_count, 2, 'separate calls must validate afresh')
            with patch.object(scopes, 'rows', wraps=real) as validate:
                for item in expected:
                    execution.scope_record(db, item['base'])
                self.assertEqual(validate.call_count, len(expected), 'public observer has no trusted-input bypass')
            with self.assertRaises(TypeError):
                execution.scope_record(db, expected[0]['base'], inventory=real(db))
            db.execute('BEGIN')
            db.execute('DELETE FROM graph_executions WHERE id<>?', (expected[0]['base']['id'],))
            with patch.object(scopes, 'rows', wraps=real) as validate:
                self.assertEqual(len(execution.records(db)), 1)
                self.assertEqual(validate.call_count, 1, 'count must not depend on execution population')
            self.assertTrue(db.in_transaction)
            db.rollback()

    def test_scope_inventory_is_lazy_and_base_validation_stays_first(self):
        with runtime.connect(self.directory, writable=True) as db:
            with patch.object(scopes, 'rows', side_effect=AssertionError('unexpected inventory read')):
                self.assertEqual(execution.records(db), [])
            self.assertFalse(db.in_transaction)
        self.scope_inventory_fixture(1)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("UPDATE graph_executions SET base_sha='invalid'")
            with patch.object(scopes, 'rows', side_effect=AssertionError('inventory before base')):
                with self.assertRaisesRegex(graph.GraphError, 'execution reservation changed'):
                    execution.records(db)
            self.assertTrue(db.in_transaction)
            db.rollback()

    def test_scope_inventory_rejects_unrelated_corruption_and_each_base_mismatch(self):
        self.scope_inventory_fixture(3)
        with runtime.connect(self.directory, writable=True) as db:
            original = execution.records(db)
            unrelated = original[-1]['base']
            db.execute('DELETE FROM graph_executions WHERE id=?', (unrelated['id'],))
            db.execute("UPDATE graph_scopes SET request=request || ' ' WHERE id=?", (unrelated['scope'],))
            with self.assertRaisesRegex(graph.GraphError, 'retained scope bytes changed'):
                execution.records(db)
            self.assertTrue(db.in_transaction)
            db.rollback()
            for field, replacement, error in (
                    ('review_sha', '0' * 64, 'scope evidence changed'),
                    ('owner', 'different-owner', 'original authority'),
                    ('purpose', 'RESTORE_TO_REVIEW', 'kind/purpose changed')):
                with self.subTest(field=field):
                    base = {**original[-1]['base'], field: replacement}
                    db.execute('UPDATE graph_executions SET base=?,base_sha=? WHERE id=?',
                               (json.dumps(base), graph.digest(base), base['id']))
                    with self.assertRaisesRegex(graph.GraphError, error):
                        execution.records(db)
                    self.assertTrue(db.in_transaction)
                    db.rollback()
                    self.assertEqual(execution.records(db), original)

    def test_scope_inventory_preserves_first_match_and_rejected_review(self):
        self.scope_inventory_fixture(1)
        with runtime.connect(self.directory, writable=True) as db:
            base = execution.records(db)[0]['base']
            row = scopes.rows(db)[0]
            # Isolate ordered resolver semantics. Inventory integrity is tested
            # separately against real stored rows, not this labelled duplicate.
            bad = {**row, 'response_sha': '0' * 64}
            with patch.object(scopes, 'rows', return_value=[bad, row]):
                with self.assertRaisesRegex(graph.GraphError, 'scope evidence changed'):
                    execution.scope_record(db, base)
                with self.assertRaisesRegex(graph.GraphError, 'scope evidence changed'):
                    execution.records(db)
            with patch.object(scopes, 'rows', return_value=[row, bad]):
                self.assertEqual(execution.scope_record(db, base)[0], row)
                self.assertEqual(execution.records(db)[0]['base'], base)
            response = graph.strict_json(row['response'])
            response.update(decision='REJECT', findings=['Rejected fixture review.'])
            raw = json.dumps(response)
            sha = hashlib.sha256(raw.encode()).hexdigest()
            db.execute('UPDATE graph_scopes SET response=?,response_sha=?', (raw, sha))
            changed = {**base, 'review_sha': sha}
            db.execute('UPDATE graph_executions SET base=?,base_sha=?',
                       (json.dumps(changed), graph.digest(changed)))
            with self.assertRaisesRegex(graph.GraphError, 'accepted separate scope review'):
                execution.records(db)
            self.assertTrue(db.in_transaction)
            db.rollback()

    def test_scope_inventory_concurrent_change_is_visible_on_next_snapshot(self):
        self.scope_inventory_fixture(3)
        # Real SQLite WAL concurrency in an isolated fixture. The admission
        # double is not canonical storage transition or operational evidence.
        with runtime.connect(self.directory, writable=True) as db:
            self.assertEqual(db.execute('PRAGMA journal_mode=WAL').fetchone()[0], 'wal')
        original_storage_state = runtime.storage_state
        def admitted_fixture(directory, db=None):
            self.assertEqual(directory, self.directory)
            observed = original_storage_state(directory, db)
            self.assertEqual(observed['mode'], 'wal')
            self.assertEqual(observed['state'], 'STORAGE_RECONCILIATION_REQUIRED')
            return {**observed, 'state': 'CURRENT_WAL'}
        with patch.object(runtime, 'storage_state', side_effect=admitted_fixture), runtime.connect(self.directory, writable=True) as reader:
            original = scopes.rows
            committed = False
            def concurrent_commit(db):
                nonlocal committed
                self.assertTrue(db.in_transaction)
                inventory = original(db)
                if not committed:
                    with closing(sqlite3.connect(self.directory / 'attempts.sqlite3', timeout=2)) as writer:
                        writer.execute("UPDATE graph_scopes SET request=request || ' ' WHERE id=?", (inventory[-1]['id'],))
                        writer.commit()
                    committed = True
                return inventory
            with patch.object(scopes, 'rows', side_effect=concurrent_commit):
                self.assertEqual(len(execution.records(reader)), 3)
            self.assertTrue(committed)
            self.assertFalse(reader.in_transaction)
            with self.assertRaisesRegex(graph.GraphError, 'retained scope bytes changed'):
                execution.records(reader)
            self.assertFalse(reader.in_transaction, 'failed owned snapshot must be released')

    def test_scope_inventory_joined_history_keeps_recovery_validation_independent(self):
        key, _ = self.joined_history_fixture()
        with runtime.connect(self.directory) as db:
            base = execution.get(db, key)['base']
        self.scope_inventory_fixture(6, from_scope=base['scope'])
        with runtime.connect(self.directory) as db:
            original_epoch = repairs.recovery_epoch
            recovery_calls = []
            with patch.object(scopes, 'rows', wraps=scopes.rows) as inventory:
                def validate_recovery(connection):
                    before = inventory.call_count
                    result = original_epoch(connection)
                    recovery_calls.append(inventory.call_count - before)
                    return result
                with patch.object(repairs, 'recovery_epoch', side_effect=validate_recovery):
                    first = execution.records(db)
                    self.assertEqual(len(first), 7)
                    self.assertEqual(len(recovery_calls), 1)
                    self.assertGreaterEqual(recovery_calls[0], 1, 'complete recovery validation remains independent')
                    self.assertEqual(inventory.call_count, 1 + sum(recovery_calls),
                                     'one direct inventory read plus unchanged nested recovery validation')
                    before = inventory.call_count
                    self.assertEqual(execution.records(db), first)
                    self.assertEqual(len(recovery_calls), 2)
                    self.assertEqual(inventory.call_count - before, 1 + recovery_calls[-1])

    def test_recovery_validation_once_per_record_snapshot_not_per_join(self):
        key, original = self.joined_history_fixture()
        # Retained-history-shaped parser fixture, not six independently run
        # checks or a claim of real task admission. Keep actual event hashes,
        # relational links, scope review and full recovery validation.
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            seed = dict(db.execute('SELECT * FROM attempts WHERE id=?', (original,)).fetchone())
            epoch = repairs.attempt_epoch(db, original)
            for _ in range(5):
                attempt = {**seed, 'id': str(__import__('uuid').uuid4())}
                db.execute(f"INSERT INTO attempts ({','.join(attempt)}) VALUES ({','.join('?' for _ in attempt)})", tuple(attempt.values()))
                db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)', (attempt['id'], epoch))
                execution.append(db, key, 'CHECK_RESERVED', {'attempt': attempt['id'], 'task': 'GRAPH-PROJECTION'})
                db.execute('INSERT INTO graph_execution_checks VALUES (?,?,?)', (key, attempt['id'], 'GRAPH-PROJECTION'))
        with runtime.connect(self.directory) as db:
            with patch.object(repairs, 'recovery_epoch', wraps=repairs.recovery_epoch) as validate:
                first = execution.records(db)
                self.assertEqual(len(first[0]['checks']), 6)
                self.assertEqual(validate.call_count, 1)
                self.assertEqual(execution.records(db), first)
                self.assertEqual(validate.call_count, 2, 'each invocation must validate afresh')

    def test_recovery_snapshot_preserves_mapping_refusals_and_exact_first_row(self):
        _, attempt = self.joined_history_fixture()
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            epoch = repairs.attempt_epoch(db, attempt)
            for variant in ('missing', 'orphan', 'unknown', 'duplicate-first-invalid', 'schema'):
                with self.subTest(variant=variant):
                    db.execute('SAVEPOINT hostile_mapping')
                    try:
                        execution.records(db)
                        if variant == 'missing':
                            db.execute('DELETE FROM graph_attempt_epochs')
                        elif variant == 'orphan':
                            db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)', ('orphan', epoch))
                        elif variant == 'unknown':
                            db.execute("UPDATE graph_attempt_epochs SET epoch='unknown'")
                        elif variant == 'duplicate-first-invalid':
                            db.execute('DROP TABLE graph_attempt_epochs')
                            db.execute('CREATE TABLE graph_attempt_epochs (attempt TEXT, epoch TEXT)')
                            db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)', (attempt, 'unknown'))
                            db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)', (attempt, epoch))
                        else:
                            db.execute('ALTER TABLE graph_attempt_epochs ADD COLUMN unexpected TEXT')
                        with self.assertRaises(graph.GraphError):
                            execution.records(db)
                    finally:
                        db.execute('ROLLBACK TO hostile_mapping')
                        db.execute('RELEASE hostile_mapping')
                    self.assertTrue(execution.records(db))

    def test_records_owns_only_its_implicit_snapshot_and_validates_legacy_lazily(self):
        with runtime.connect(self.directory, writable=True) as db:
            self.assertFalse(db.in_transaction)
            with patch.object(repairs, 'recovery_epoch', side_effect=AssertionError('no joined checks')):
                self.assertEqual(execution.records(db), [])
            self.assertFalse(db.in_transaction)
        _, attempt = self.joined_history_fixture()
        with runtime.connect(self.directory, writable=True) as db:
            self.assertFalse(db.in_transaction)
            real = repairs.recovery_epoch
            def in_snapshot(connection):
                self.assertTrue(connection.in_transaction)
                return real(connection)
            with patch.object(repairs, 'recovery_epoch', side_effect=in_snapshot):
                self.assertTrue(execution.records(db))
            self.assertFalse(db.in_transaction)
            db.execute('BEGIN IMMEDIATE')
            db.execute('DROP TABLE graph_attempt_epochs')
            self.assertTrue(execution.records(db), 'legacy without recoveries retains empty epoch')
            self.assertTrue(db.in_transaction, 'caller transaction must remain owned by caller')
            db.rollback()
            db.execute("UPDATE graph_attempt_epochs SET epoch='unknown' WHERE attempt=?", (attempt,))
            with self.assertRaises(graph.GraphError):
                execution.records(db)
            self.assertTrue(db.in_transaction)
            db.rollback()

    def test_records_snapshot_exception_releases_only_owned_transaction(self):
        _, attempt = self.joined_history_fixture()
        with runtime.connect(self.directory, writable=True) as db:
            original = repairs.attempt_epoch(db, attempt)
            db.execute("UPDATE graph_attempt_epochs SET epoch='unknown' WHERE attempt=?", (attempt,))
            db.commit()
            self.assertFalse(db.in_transaction)
            with self.assertRaises(graph.GraphError):
                execution.records(db)
            self.assertFalse(db.in_transaction, 'owned failed snapshot must be released')
            db.execute('UPDATE graph_attempt_epochs SET epoch=? WHERE attempt=?', (original, attempt))
            db.commit()
            db.execute("UPDATE graph_attempt_epochs SET epoch='uncommitted' WHERE attempt=?", (attempt,))
            with self.assertRaises(graph.GraphError):
                execution.records(db)
            self.assertTrue(db.in_transaction)
            self.assertEqual(db.execute('SELECT epoch FROM graph_attempt_epochs WHERE attempt=?', (attempt,)).fetchone()[0], 'uncommitted')
            db.rollback()
            self.assertEqual(repairs.attempt_epoch(db, attempt), original)

    def test_records_snapshot_concurrent_commit_is_seen_only_next_invocation(self):
        _, attempt = self.joined_history_fixture()
        # Real WAL fixture permits a second connection to commit while the
        # reader holds its snapshot. It does not transition the canonical store.
        with runtime.connect(self.directory, writable=True) as db:
            self.assertEqual(db.execute('PRAGMA journal_mode=WAL').fetchone()[0], 'wal')
        with self.assertRaisesRegex(graph.GraphError, 'storage reconciliation required'):
            with runtime.connect(self.directory):
                pass
        # Synthetic admission isolates this real concurrency boundary, not
        # canonical storage transition, authorization or live coexistence proof.
        original_storage_state = runtime.storage_state
        def admitted_fixture(directory, db=None):
            self.assertEqual(directory, self.directory)
            self.assertIsNotNone(db)
            observed = original_storage_state(directory, db)
            self.assertEqual(observed['mode'], 'wal')
            self.assertEqual(observed['state'], 'STORAGE_RECONCILIATION_REQUIRED')
            return {**observed, 'state': 'CURRENT_WAL'}
        with patch.object(runtime, 'storage_state', side_effect=admitted_fixture), runtime.connect(self.directory, writable=True) as reader:
            original = repairs.recovery_epoch
            def concurrent_commit(db):
                result = original(db)
                with closing(sqlite3.connect(self.directory / 'attempts.sqlite3', timeout=2)) as writer:
                    writer.execute("UPDATE graph_attempt_epochs SET epoch='late-change' WHERE attempt=?", (attempt,))
                    writer.commit()
                return result
            with patch.object(repairs, 'recovery_epoch', side_effect=concurrent_commit):
                self.assertTrue(execution.records(reader), 'one invocation observes the original coherent snapshot')
            self.assertFalse(reader.in_transaction)
            with self.assertRaisesRegex(graph.GraphError, 'unknown recovery generation'):
                execution.records(reader)
            self.assertFalse(reader.in_transaction)

    def test_interrupted_execution_preserves_identity(self):
        # These fixed subcases remain required by the existing execution
        # criterion; no new case can silently fall outside its evidence map.
        for case in (
            "_assert_dispatch_history_exact_append_and_publication_transaction",
            "_assert_dispatch_history_fence_covers_raw_schema_rows_types_and_order",
            "_assert_dispatch_history_external_change_refuses_event_and_publication",
            "_assert_dispatch_history_refuses_self_consistent_external_current_stream",
            "_assert_dispatch_history_trigger_effects_roll_back_and_do_not_advance",
            "_assert_dispatch_history_failure_keeps_cursor_and_replays_current_chain",
            "_assert_dispatch_history_capture_uses_same_snapshot_and_detects_next_commit",
        ):
            with self.subTest(dispatch_history=case):
                self.isolated(lambda fixture: getattr(fixture, case)())
        request = self.admitted_scope({'src/edit.txt': b'first\n', 'src/new.txt': b'second\n'})
        self.fault = 'after_publish:0'
        result = self.apply(request)
        self.assertEqual(result['executions'][0]['state'], 'PARTIALLY_APPLIED', result)
        item = self.retained()[0]
        self.assertEqual((self.root / 'src/edit.txt').read_bytes(), b'first\n')
        self.assertFalse((self.root / 'src/new.txt').exists())
        self.assertEqual(next(event['data']['exit_code'] for event in item['events'] if event['kind'] == 'EXIT'), -signal.SIGKILL)
        before = self.retained()
        self.apply(request)
        self.assertEqual(self.retained(), before)
        with self.assertRaisesRegex(graph.GraphError, 'partial, unknown or published'):
            self.apply(request, retry=True)
        execution.reconcile(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'])
        self.close(request)
        self.assertIsNone(execution.recommendation(self.directory))
        self.assertEqual(repairs.recovery_recommendation(self.directory)['action'], 'PREPARE_EXACT_RECOVERY')
        self.assertEqual(controller.next_work(self.directory)['action'], 'PREPARE_EXACT_RECOVERY')
        self.assertEqual(self.retained()[0]['base']['id'], item['base']['id'])
        with runtime.connect(self.directory) as db:
            original_scope = next(row for row in scopes.rows(db) if row['id'] == request['request']['id'])
        fixtures.RepairScopeTests.recovery_proposal(self, request)
        inverse = self.request(recovery=self.recovery_input)
        self.assertEqual(self.record(inverse)['state'], 'IMPLEMENT_EXACT_RECOVERY')
        self.assertEqual(controller.next_work(self.directory)['action'], 'IMPLEMENT_EXACT_RECOVERY')
        self.fault = None
        restored = self.apply(inverse)
        self.assertEqual(restored['executions'][0]['state'], 'MATCHES_PROPOSAL', restored)
        inverse_id = restored['executions'][0]['id']
        self.assertEqual((self.root / 'src/edit.txt').read_bytes(), b'base\n')
        self.assertFalse((self.root / 'src/new.txt').exists())
        self.close(inverse)
        selected = execution.recommendation(self.directory)
        self.assertEqual(selected['action'], 'RUN_JOINED_EXECUTION_CHECK', selected)
        self.assertEqual(selected['execution'], inverse_id)
        self.assertEqual(controller.next_work(self.directory)['execution'], inverse_id)
        checked = execution.check(self.directory, 'codex-main', self.active['id'], 0, inverse_id, 'GRAPH-PROJECTION')
        self.assertEqual(checked['check']['state'], 'PASSED', Path(checked['check']['log']).read_text())
        with runtime.connect(self.directory) as db:
            self.assertEqual(next(row for row in scopes.rows(db) if row['id'] == request['request']['id']), original_scope)
            self.assertEqual(repairs.attempt_epoch(db, checked['check']['attempt']), repairs.recovery_epoch(db))
            self.assertNotEqual(self.retained()[0]['base']['epoch'], repairs.recovery_epoch(db))
        self.assertEqual(execution.recommendation(self.directory)['check_task'], 'GRAPH-RUNTIME')
        for fault, expected in [('after_stage', 'NOT_APPLIED'), ('before_publish:0', 'NOT_APPLIED'),
                                ('before_publish:1', 'PARTIALLY_APPLIED'), ('after_publish:1', 'MATCHES_PROPOSAL'),
                                ('after_observation', 'MATCHES_PROPOSAL')]:
            with self.subTest(kill_boundary=fault):
                def boundary(fixture):
                    requested = fixture.admitted_scope({'src/edit.txt': b'first\n', 'src/new.txt': b'second\n'})
                    fixture.fault = fault
                    self.assertEqual(fixture.apply(requested)['executions'][0]['state'], expected)
                    self.assertEqual(len(fixture.retained()), 1)
                    self.assertEqual((fixture.root / 'src/keep.txt').read_bytes(), b'untouched\n')
                self.isolated(boundary)

    def test_lost_ack_and_duplicate_dispatch(self):
        request = self.admitted_scope({'src/edit.txt': None})
        self.fault = 'after_publish:0'
        result = self.apply(request)
        self.assertEqual(result['executions'][0]['state'], 'MATCHES_PROPOSAL')
        retained = self.retained()
        self.apply(request)
        self.assertEqual(self.retained(), retained)
        (self.root / 'src/edit.txt').write_bytes(b'recreated by engineer\n')
        result = self.apply(request)
        self.assertEqual(result['executions'][0]['state'], 'DIVERGED')
        self.assertEqual((self.root / 'src/edit.txt').read_bytes(), b'recreated by engineer\n')
        self.assertEqual(self.retained(), retained)
        with self.assertRaisesRegex(graph.GraphError, 'partial, unknown or published'):
            self.apply(request, retry=True)
        def changed_after_intent(fixture):
            requested = fixture.admitted_scope()
            fixture.inject = "    if name=='before_publish:0': (g.ROOT/'src/edit.txt').write_bytes(b'new engineer edit')"
            result = fixture.apply(requested)
            self.assertEqual(result['executions'][0]['state'], 'DIVERGED')
            self.assertEqual((fixture.root / 'src/edit.txt').read_bytes(), b'new engineer edit')
            self.assertNotIn('PUBLISHED', [event['kind'] for event in fixture.retained()[0]['events']])
        self.isolated(changed_after_intent)
        def coordinator_loss(fixture):
            requested = fixture.admitted_scope()
            source = f"""import os,sys
from pathlib import Path
sys.path.insert(0,{str(runtime.ROOT)!r})
from scripts.masterpiece import graph_execution as e
from scripts.masterpiece import engineering_graph as g
from scripts.masterpiece import engineering_graph_runtime as r
with r.connect(Path({str(fixture.directory)!r})) as db:
    row=e.scopes.opened(db)
    request=g.strict_json(row['request'])
    value=e.repairs.historical_graph(db,row)
g.ROOT=Path(request['proposal']['baseline']['root'])
g.build=lambda: value
e.scopes.eligible=lambda *args,**kwargs: None
original=e.event
def record_then_die(directory,key,kind,data):
    original(directory,key,kind,data)
    if kind=='GROUP': os._exit(73)
e.event=record_then_die
from scripts.masterpiece.test_graph_admission import scope_declaration_fixture
with scope_declaration_fixture():
    e.apply(Path({str(fixture.directory)!r}),'codex-main',{fixture.active['id']!r},0,{requested['request']['id']!r})
"""
            result = subprocess.run([sys.executable, '-I', '-B', '-c', source],
                env={'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1',
                     'BRIGHTPATH_GRAPH_NODE_EXECUTABLE': node_executable()},
                capture_output=True, timeout=30, pass_fds=runtime.INHERITED_LEASES)
            self.assertEqual(result.returncode, 73, result.stderr.decode())
            record = fixture.retained()[0]
            deadline = time.monotonic() + 5
            while execution.live_groups(fixture.directory) and time.monotonic() < deadline:
                time.sleep(0.02)
            self.assertFalse(execution.live_groups(fixture.directory))
            self.assertEqual((fixture.root / 'src/edit.txt').read_bytes(), b'base\n')
            self.assertEqual(controller.next_work(fixture.directory)['action'], 'RECONCILE_EXECUTION')
            with self.assertRaisesRegex(graph.GraphError, 'reconciliation required'):
                fixture.apply(requested, retry=True)
            execution.reconcile(fixture.directory, 'codex-main', fixture.active['id'], 0, record['base']['id'])
            self.assertEqual(fixture.apply(requested, retry=True)['executions'][0]['state'], 'MATCHES_PROPOSAL')
            self.assertEqual(fixture.retained()[0]['base']['id'], record['base']['id'])
            self.assertEqual(len(fixture.retained()[0]['dispatches']), 2)
        self.isolated(coordinator_loss)

    def test_live_descendants_block_retry(self):
        request = self.admitted_scope()
        self.fault = 'before_stage'
        self.apply(request)
        item = self.retained()[0]
        # A real session survives with no enclosing parent lease. Common group
        # fencing, not just the inherited lock, must prohibit existing writers.
        child = subprocess.Popen([sys.executable, '-I', '-c', 'import sys;sys.stdin.read()'],
                                 stdin=subprocess.PIPE, start_new_session=True)
        try:
            with runtime.connect(self.directory, writable=True) as db:
                db.execute('BEGIN IMMEDIATE')
                dispatch = str(__import__('uuid').uuid4())
                execution.append(db, item['base']['id'], 'DISPATCH', {'dispatch': dispatch})
                execution.append(db, item['base']['id'], 'GROUP', {'dispatch': dispatch, 'group': child.pid})
            mutations = [lambda: self.apply(request, retry=True),
                         lambda: self.close(request),
                         lambda: runtime.execute(self.directory, 'GRAPH-PROJECTION'),
                         lambda: handoffs.append(self.directory, self.active['id'], 'codex-main', 0,
                                                  'CHECKPOINT', {'summary': 'x', 'next_action': 'x', 'findings': []}),
                         lambda: self.record(request)]
            for mutation in mutations:
                with self.assertRaisesRegex(graph.GraphError, 'RUNNING'):
                    mutation()
            self.assertEqual(execution.recommendation(self.directory)['action'], 'OBSERVE_EXISTING_EXECUTION')
        finally:
            child.communicate(timeout=5)
        def surviving_grandchild(fixture, inherit):
            requested = fixture.admitted_scope()
            stop = fixture.directory / 'owned-grandchild-stop'
            child_code = f"import time;from pathlib import Path;stop=Path({str(stop)!r});end=time.monotonic()+15\nwhile not stop.exists() and time.monotonic()<end: time.sleep(0.02)\nprint('late child output',flush=True)\n"
            fixture.inject = f"""    if name=='before_stage':
        import subprocess
        subprocess.Popen([sys.executable,'-I','-c',{child_code!r}],stdin=subprocess.DEVNULL,pass_fds=r.INHERITED_LEASES if {inherit!r} else ())
        os.kill(os.getpid(),signal.SIGKILL)
"""
            try:
                observed = fixture.apply(requested)
                self.assertEqual(observed['executions'][0]['state'], 'RUNNING', observed)
                self.assertTrue(execution.live_groups(fixture.directory))
                if not inherit:
                    with (fixture.directory / 'execution.lock').open('r+b') as raw_lease:
                        fcntl.flock(raw_lease.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
                self.assertEqual(controller.next_work(fixture.directory)['action'], 'OBSERVE_EXISTING_EXECUTION')
                for mutate in (lambda: execution.initialize(fixture.directory), lambda: fixture.close(requested),
                               lambda: runtime.execute(fixture.directory, 'GRAPH-PROJECTION')):
                    with self.assertRaisesRegex(graph.GraphError, 'RUNNING'):
                        mutate()
            finally:
                # Cooperative stop of this just-created private fixture, never
                # a signal to a potentially reused retained process-group ID.
                stop.write_bytes(b'stop\n')
                deadline = time.monotonic() + 5
                while execution.live_groups(fixture.directory) and time.monotonic() < deadline:
                    time.sleep(0.02)
            self.assertFalse(execution.live_groups(fixture.directory))
            record = fixture.retained()[0]
            exit_before = next(event for event in record['events'] if event['kind'] == 'EXIT')
            execution.reconcile(fixture.directory, 'codex-main', fixture.active['id'], 0, record['base']['id'])
            after = fixture.retained()[0]
            self.assertEqual(next(event for event in after['events'] if event['kind'] == 'EXIT'), exit_before)
            seal = next(event['data']['log'] for event in after['events'] if event['kind'] == 'SEALED')
            log = fixture.directory / record['dispatches'][0]['id'] / 'output.log'
            self.assertIn(b'late child output', log.read_bytes())
            self.assertEqual(seal['sha256'], hashlib.sha256(log.read_bytes()).hexdigest())
            self.assertNotEqual(seal['sha256'], exit_before['data']['log_sha'])
            self.assertEqual((fixture.root / 'src/edit.txt').read_bytes(), b'base\n')
        for inherit in (True, False):
            with self.subTest(grandchild_inherits_lease=inherit):
                self.isolated(lambda fixture: surviving_grandchild(fixture, inherit))
        self.assertFalse(runtime.group_alive(child.pid))
        execution.reconcile(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'])
        self.fault = None
        self.assertEqual(self.apply(request, retry=True)['executions'][0]['state'], 'MATCHES_PROPOSAL')
        self.assertEqual(len(self.retained()), 1)
        # Existing registered-check groups also fence the NEW initialization and
        # reconciliation verbs, even without an inherited lease descriptor.
        child = subprocess.Popen([sys.executable, '-I', '-c', 'import sys;sys.stdin.read()'],
                                 stdin=subprocess.PIPE, start_new_session=True)
        try:
            with runtime.connect(self.directory, writable=True) as db:
                db.execute("INSERT INTO attempts (id,task,binding,state,process_group) VALUES (?,?,?,'INDETERMINATE',?)",
                           (str(__import__('uuid').uuid4()), 'GRAPH-PROJECTION', runtime.binding(self.value), child.pid))
            for mutation in (lambda: execution.initialize(self.directory),
                             lambda: execution.reconcile(self.directory, 'codex-main', self.active['id'], 0, item['base']['id'])):
                with self.assertRaisesRegex(graph.GraphError, 'check descendants'):
                    mutation()
        finally:
            child.communicate(timeout=5)



class MetadataRevalidationTests(unittest.TestCase):
    """Real disposable Git/SQLite/application; graph/reviewer/check results are fixtures."""
    assign = ExecutionTests.assign
    request = ExecutionTests.request
    response = ExecutionTests.response
    record = ExecutionTests.record
    close = ExecutionTests.close
    fixture_worker = ExecutionTests.fixture_worker
    admitted_scope = ExecutionTests.admitted_scope
    apply = ExecutionTests.apply
    retained = ExecutionTests.retained
    cli = ExecutionTests.cli

    def setUp(self):
        ExecutionTests.setUp(self)
        handoffs.append(self.directory, self.active['id'], 'codex-main', 0, 'RELEASED', {'reason': 'Disposable fixture task selection'})
        task = next(node for node in self.value['nodes'] if node['id'] == 'GRAPH-AGENT-LAUNCH')
        task['payload']['write_paths'] = ['src/edit.txt']
        fixtures.fixtures.reproject_fixture(self.value)
        self.assign('GRAPH-AGENT-LAUNCH')
        for path in execution.REVALIDATION_PATHS:
            target = self.root / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(('Synthetic recovery before-image: ' + path + '\n').encode())
        exclude = self.root / '.git/info/exclude'
        exclude.write_bytes(exclude.read_bytes() + b'.claude/worktrees/\n')
        self.proposal = fixtures.fixtures.AdmissionProposalTests.prepare(self)
        self.requested = self.admitted_scope()
        self.key = self.apply(self.requested)['executions'][0]['id']
        self.close(self.requested)
        item, self.old_plan = execution.check_context(self.directory, self.key, 'codex-main', self.active['id'], 0)
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            execution.append(db, self.key, 'CHECK_PLAN', self.old_plan)
            self.old_attempts = []
            for task in execution.PLAN:
                attempt = str(uuid.uuid4())
                self.old_attempts.append({'attempt': attempt, 'task': task})
                db.execute('INSERT INTO attempts (id,task,binding,state,exit_code) VALUES (?,?,?,?,?)',
                    (attempt, task, self.old_plan['source'], 'PASSED' if task == execution.PLAN[0] else 'RUNNING',
                     0 if task == execution.PLAN[0] else None))
                if db.execute("SELECT name FROM sqlite_master WHERE name='graph_attempt_epochs'").fetchone():
                    db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)', (attempt, self.old_plan['epoch']))
                execution.append(db, self.key, 'CHECK_RESERVED', {'attempt': attempt, 'task': task})
                db.execute('INSERT INTO graph_execution_checks VALUES (?,?,?)', (self.key, attempt, task))
        with runtime.connect(self.directory) as db:
            self.origin = execution.get(db, self.key)
            self.scope, scope_request = execution.scope_record(db, self.origin['base'])
        self.before_files = {path: ((self.root / path).read_bytes(), workspace.identity(self.root / path))
                             for path in execution.REVALIDATION_PATHS}
        workspace.git(self.root, 'update-index', '--index-version=4')
        exclude.write_bytes(exclude.read_bytes() + b'.claude/worktrees/\n')
        before_install = workspace.snapshot(self.root)
        changes = []
        for path in sorted(execution.REVALIDATION_PATHS):
            before_raw, before = self.before_files[path]
            after_raw = before_raw + b'Synthetic independently reviewed recovery delta\n'
            (self.root / path).write_bytes(after_raw)
            changes.append({'path': path, 'before': before, 'after': workspace.identity(self.root / path),
                            'before_base64': base64.b64encode(before_raw).decode(),
                            'after_base64': base64.b64encode(after_raw).decode()})
        final = workspace.snapshot(self.root)
        base = self.origin['base']
        self.new_binding = 'f' * 64
        self.case_inventory = {task: ['scripts.masterpiece.synthetic.' + task.replace('-', '_')] for task in execution.PLAN}
        collect_context = patch.object(runtime, 'collect', side_effect=lambda check: (None, self.case_inventory[next(
            task for task in execution.PLAN if runtime.TASKS[task]['check'] == check)]))
        collect_context.start(); self.addCleanup(collect_context.stop)
        self.revalidation = {'kind': 'GRAPH_METADATA_REVALIDATION_V1', 'id': str(uuid.uuid4()),
            'origin': {'execution': base['id'], 'scope': base['scope'], 'request_sha': self.scope['request_sha'],
                'review_sha': self.scope['response_sha'], 'closure_sha': self.scope['closure_sha'],
                'execution_head': self.origin['head'], 'handoff': base['handoff'], 'owner': base['owner'],
                'seq': base['seq'], 'head': base['head'], 'plan': self.old_plan},
            'reviewer': 'independent-recovery-reviewer', 'operator_authority': 'Synthetic explicit operator authority, not real approval',
            'limitation': execution.REVALIDATION_LIMITATION, 'git': final['git'],
            'metadata_bytes': {name: base64.b64encode(Path(final['git']['paths'][name]).read_bytes()).decode()
                               for name in ('index', 'exclude')},
            'index_view_sha256': hashlib.sha256(workspace.git(self.root, 'ls-files', '-v', '-z')).hexdigest(),
            'metadata_evidence': {'report_sha256': 'a' * 64, 'workspace_sha256': graph.digest(before_install)},
            'before_dirty_paths': before_install['dirty_paths'],
            'changes': changes, 'dirty_paths': final['dirty_paths'], 'snapshot_sha256': graph.digest(final),
            'plan': {**self.old_plan, 'source': self.new_binding}, 'cases': self.case_inventory,
            'exclusions': execution.REVALIDATION_EXCLUSIONS}
        context = patch.object(runtime, 'binding', return_value=self.new_binding)
        context.start(); self.addCleanup(context.stop)
        self.envelope = self.enclose(self.revalidation)

    def enclose(self, request):
        raw = json.dumps(request, sort_keys=True)
        sha = hashlib.sha256(raw.encode()).hexdigest()
        review = {'request_id': request['id'], 'request_sha256': sha, 'reviewer': request['reviewer'],
            'operator_authority': request['operator_authority'], 'decision': 'ACCEPT',
            'metadata_assessment': 'Synthetic independent flags/visibility review; original raw index is unavailable.',
            'metadata_evidence_sha256': request['metadata_evidence']['report_sha256'],
            'acknowledged_limitation': execution.REVALIDATION_LIMITATION,
            'changes': [{key: change[key] for key in ('path', 'before', 'after')} |
                        {'preservation': 'Exact synthetic existing dirty work preserved.'} for change in request['changes']],
            'findings': [], 'limitations': [], 'exclusions': execution.REVALIDATION_EXCLUSIONS}
        response = json.dumps(review, sort_keys=True)
        return {'request': raw, 'request_sha': sha, 'review': response,
                'review_sha': hashlib.sha256(response.encode()).hexdigest()}

    def activate(self, envelope=None):
        data = self.envelope if envelope is None else envelope
        path = self.directory / ('revalidation-' + str(uuid.uuid4()) + '.json')
        path.write_text(json.dumps(data)); path.chmod(0o600)
        return execution.record_revalidation(self.directory, 'codex-main', self.active['id'], 0,
            self.key, path, data['request_sha'], data['review_sha'])

    def synthetic_check(self, task):
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            item = execution.get(db, self.key)
            attempt = {'id': str(uuid.uuid4()), 'task': task, 'binding': self.new_binding}
            db.execute('INSERT INTO attempts (id,task,binding,state,exit_code) VALUES (?,?,?,?,0)',
                (attempt['id'], task, self.new_binding, 'PASSED'))
            if db.execute("SELECT name FROM sqlite_master WHERE name='graph_attempt_epochs'").fetchone():
                db.execute('INSERT INTO graph_attempt_epochs VALUES (?,?)', (attempt['id'], self.old_plan['epoch']))
            join = {'id': self.key, 'head': item['head'], 'owner': 'codex-main', 'handoff': self.active['id'],
                    'seq': 0, 'plan': item['check_plan'], 'directory': str(self.directory)}
            execution.reserve_check(db, join, attempt, self.old_plan['epoch'])
            execution.get(db, self.key)
            report = self.synthetic_report(attempt)
            folder = self.directory / attempt['id']; folder.mkdir(mode=0o700)
            report_raw, log_raw = json.dumps(report).encode(), b'Synthetic fixture; no canonical check was run.\n'
            (folder / 'result.json').write_bytes(report_raw); (folder / 'output.log').write_bytes(log_raw)
            db.execute('UPDATE attempts SET report_sha=?,log_sha=? WHERE id=?',
                       (hashlib.sha256(report_raw).hexdigest(), hashlib.sha256(log_raw).hexdigest(), attempt['id']))
        return attempt, join

    def synthetic_report(self, attempt):
        cases = self.case_inventory[attempt['task']]
        report = {'schema_version': 1, 'check': runtime.TASKS[attempt['task']]['check'],
            'attempt': attempt['id'], 'binding': attempt['binding'], 'planned': cases, 'successes': cases,
            'tests_run': len(cases), 'failures': 0, 'errors': 0, 'skipped': 0,
            'expected_failures': 0, 'unexpected_successes': 0}
        if attempt['task'] == 'GRAPH-RUNTIME':
            report['viewer_coexistence'] = {'schema_version': 1, 'state': 'PASSED', 'cold_start': True,
                'restart': True, 'samples': 2, 'observed_during_suite': True, 'all_views_observed_during_suite': True,
                'current_build_only': True, 'explicit_freshness': True, 'errors': []}
        return report

    def test_revalidation_preserves_history_and_requires_fresh_ordered_joined_pair(self):
        before = self.origin
        self.assertEqual(self.activate()['state'], 'CHECK_REVALIDATED')
        with runtime.connect(self.directory) as db:
            current = execution.get(db, self.key)
            self.assertEqual(repairs.recovery_epoch(db), self.old_plan['epoch'])
            self.assertEqual(execution.scope_record(db, current['base'])[0], self.scope)
        self.assertEqual(current['base'], before['base'])
        self.assertEqual(current['events'][:-1], before['events'])
        self.assertEqual(current['checks'], self.old_attempts)
        self.assertEqual(current['current_checks'], [])
        self.assertEqual(execution.observation(self.directory, current)['conformance']['state'], 'MATCHES_REVALIDATED')
        with self.assertRaisesRegex(graph.GraphError, 'prerequisites are incomplete'):
            execution.check(self.directory, 'codex-main', self.active['id'], 0, self.key, 'GRAPH-RUNTIME', retry=True)
        with self.assertRaisesRegex(graph.GraphError, 'invalid joined check identity'):
            self.synthetic_check('GRAPH-RUNTIME')
        projection, _ = self.synthetic_check('GRAPH-PROJECTION')
        runtime_attempt, join = self.synthetic_check('GRAPH-RUNTIME')
        execution.terminal_revalidation(self.directory, join, runtime_attempt)
        attempts = {'GRAPH-PROJECTION': projection['id'], 'GRAPH-RUNTIME': runtime_attempt['id']}
        execution.revalidation_completion(self.directory, self.new_binding, attempts)
        with runtime.connect(self.directory) as db:
            after = execution.get(db, self.key)
        self.assertEqual(after['checks'][:2], self.old_attempts)
        self.assertEqual(len(after['checks']), 4)
        self.assertEqual(len(after['current_checks']), 2)
        self.assertTrue(self.activate()['reused'])
        with patch.object(runtime, 'collect', side_effect=AssertionError('historical proof must not collect current cases')):
            execution.revalidation_completion(self.directory, 'a' * 64, {})

    def test_revalidation_refuses_source_epoch_authority_and_review_substitution(self):
        import copy
        for mutate in (
            lambda r: r['plan'].update(source=self.old_plan['source']),
            lambda r: r['plan'].update(epoch='1' * 64),
            lambda r: r['origin'].update(execution_head='1' * 64),
            lambda r: r.update(reviewer='codex-main'),
            lambda r: r['git'].update(branch='changed-branch'),
            lambda r: r.update(changes=r['changes'][:-1]),
            lambda r: r.update(limitation='historically identical'),
        ):
            request = copy.deepcopy(self.revalidation); mutate(request)
            with self.subTest(request_sha=graph.digest(request)), self.assertRaises(graph.GraphError):
                self.activate(self.enclose(request))
        corrupted = dict(self.envelope); corrupted['review'] += ' '
        with self.assertRaisesRegex(graph.GraphError, 'digest changed'):
            self.activate(corrupted)
        with runtime.connect(self.directory) as db:
            self.assertEqual(execution.get(db, self.key), self.origin)

    def test_revalidation_refuses_partial_install_outside_or_metadata_drift(self):
        for path, replacement in (
            ('scripts/masterpiece/graph_execution.py', self.before_files['scripts/masterpiece/graph_execution.py'][0]),
            ('src/edit.txt', b'unreviewed outside replacement\n'),
            ('.git/info/exclude', (self.root / '.git/info/exclude').read_bytes() + b'unreviewed-rule\n'),
        ):
            target = self.root / path; original = target.read_bytes()
            try:
                target.write_bytes(replacement)
                with self.subTest(path=path), self.assertRaisesRegex(graph.GraphError, 'full workspace'):
                    self.activate()
            finally:
                target.write_bytes(original)
        self.assertFalse(self.activate()['reused'])

    def test_revalidation_refuses_live_process_and_changed_ownership(self):
        with patch.object(handoffs, 'assert_no_processes', side_effect=graph.GraphError('live fixture process')):
            with self.assertRaisesRegex(graph.GraphError, 'live fixture'):
                self.activate()
        path = self.directory / 'wrong-owner-envelope.json'; path.write_text(json.dumps(self.envelope)); path.chmod(0o600)
        with self.assertRaisesRegex(graph.GraphError, 'ownership|owner'):
            execution.record_revalidation(self.directory, 'other-tool', self.active['id'], 0, self.key,
                path, self.envelope['request_sha'], self.envelope['review_sha'])

    def test_revalidation_terminal_drift_and_standalone_completion_refuse(self):
        self.activate()
        with self.assertRaisesRegex(graph.GraphError, 'current segment joined'):
            execution.revalidation_completion(self.directory, self.new_binding,
                {link['task']: link['attempt'] for link in self.old_attempts})
        with self.assertRaisesRegex(graph.GraphError, 'current segment joined'):
            execution.revalidation_completion(self.directory, 'a' * 64, {})
        projection, _ = self.synthetic_check('GRAPH-PROJECTION')
        attempt, join = self.synthetic_check('GRAPH-RUNTIME')
        (self.root / 'src/edit.txt').write_bytes(b'changed after recovered worker\n')
        with self.assertRaisesRegex(graph.GraphError, 'exact current after-images'):
            execution.terminal_revalidation(self.directory, join, attempt)
        with self.assertRaises(graph.GraphError):
            execution.revalidation_completion(self.directory, self.new_binding,
                {'GRAPH-PROJECTION': projection['id'], 'GRAPH-RUNTIME': attempt['id']})

    def test_revalidation_rejects_second_event_and_preserves_shared_owner_identity(self):
        self.activate()
        with runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            with self.assertRaisesRegex(graph.GraphError, 'one sealed original'):
                execution.append(db, self.key, 'CHECK_REVALIDATED', self.envelope)
                execution.get(db, self.key)
            db.rollback()
        with runtime.connect(self.directory) as db:
            item = execution.get(db, self.key)
            history = execution.revalidation_history(db)
        self.assertEqual(item['base']['owner'], self.active['owner'])
        self.assertEqual(history[self.scope['id']]['request_sha256'], self.envelope['request_sha'])
        self.assertNotIn('codex', execution.record_revalidation.__code__.co_names)

    def test_revalidation_retained_envelope_refuses_identical_byte_replacement(self):
        from scripts.masterpiece import control_plane as canonical
        path = self.directory / 'pinned-revalidation.json'; raw = json.dumps(self.envelope).encode()
        path.write_bytes(raw); path.chmod(0o600)
        actual = execution._revalidation_current
        replaced = False
        def replace_after_capture(directory, item):
            nonlocal replaced
            if not replaced:
                sibling = self.directory / 'identical-replacement.json'
                sibling.write_bytes(raw); sibling.chmod(0o600)
                os.replace(sibling, path); replaced = True
            return actual(directory, item)
        with patch.object(execution, '_revalidation_current', side_effect=replace_after_capture):
            with self.assertRaises(canonical.ContractError):
                execution.record_revalidation(self.directory, 'codex-main', self.active['id'], 0,
                    self.key, path, self.envelope['request_sha'], self.envelope['review_sha'])
        with runtime.connect(self.directory) as db:
            self.assertEqual(execution.get(db, self.key), self.origin)

    def test_revalidation_shared_primary_cli_records_and_reuses_exact_owner(self):
        path = self.directory / 'cli-revalidation.json'; path.write_text(json.dumps(self.envelope)); path.chmod(0o600)
        args = ('--execution-id', self.key, '--input', str(path),
                '--request-sha', self.envelope['request_sha'], '--review-sha', self.envelope['review_sha'])
        code, result = self.cli('execution-revalidate', *args)
        self.assertEqual(code, 0, result)
        self.assertEqual(result['state'], 'CHECK_REVALIDATED')
        self.assertFalse(result['completion_authority'])
        code, result = self.cli('execution-revalidate', *args)
        self.assertEqual(code, 0, result)
        self.assertTrue(result['reused'])
        code, result = self.cli('execution-revalidate', *args, '--review-sha', '0' * 64)
        self.assertEqual(code, 1, result)

    def test_revalidation_real_coordinator_never_persists_pass_after_workspace_drift(self):
        self.activate()
        spawn = subprocess.Popen
        calls = []
        def synthetic_worker(command, *args, **kwargs):
            if not any(str(item).endswith('/graph_check_worker.py') for item in command):
                return spawn(command, *args, **kwargs)
            calls.append(command)
            output = Path(command[command.index('--result') + 1])
            attempt = {'id': command[command.index('--attempt') + 1],
                       'binding': command[command.index('--binding') + 1], 'task': 'GRAPH-PROJECTION'}
            report = self.synthetic_report(attempt)
            source = ('import sys,json\nfrom pathlib import Path\nsys.stdin.readline()\n'
                + f'Path({str(output)!r}).write_text({json.dumps(report)!r})\n'
                + f'Path({str(self.root / "src/edit.txt")!r}).write_bytes(b"unreviewed worker side effect\\n")\n')
            return spawn([sys.executable, '-I', '-B', '-c', source], *args, **kwargs)
        with patch.object(subprocess, 'Popen', side_effect=synthetic_worker):
            result = execution.check(self.directory, 'codex-main', self.active['id'], 0,
                                     self.key, 'GRAPH-PROJECTION', retry=True)
        self.assertEqual(len(calls), 1)
        self.assertEqual(result['check']['state'], 'INDETERMINATE', result)
        self.assertEqual(result['check']['diagnostic']['phase'], 'SOURCE')
        self.assertEqual(result['check']['diagnostic']['reason'], 'INVALID_EVIDENCE')
        with runtime.connect(self.directory) as db:
            row = dict(db.execute('SELECT * FROM attempts WHERE id=?', (result['check']['attempt'],)).fetchone())
        self.assertEqual(row['state'], 'INDETERMINATE')
        self.assertFalse(runtime.admitted(self.directory, row, self.new_binding))
        with self.assertRaises(graph.GraphError):
            execution.revalidation_completion(self.directory, self.new_binding, {})



# Compose this fragment before test_graph_execution.py's __main__ guard.
# This is test source only: no production callback/command interface is added.
import copy
import select
import shutil

from scripts.masterpiece import graph_reservations as reservations


class ReservationMaterializerProcessTests(unittest.TestCase):
    """Real Git/SQLite/lease/child tests; selection and review facts are synthetic.

    Accepted rows are fixture seeds, not a primary-scheduler qualification.
    Only canonical snapshot routing and the selected prerequisite projection are
    doubled. Clone snapshots, capsule checks, review-artifact replay, dispatch,
    process groups, event chains, writes, logs and recovery run production code.
    No ROOT or runtime.binding override and no provider/AI-worker claim.
    """

    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='rm-', dir=Path(tempfile.gettempdir()).resolve())
        self.addCleanup(temporary.cleanup)
        self.home = Path(temporary.name).resolve()
        self.directory = self.home / 'evidence'; self.directory.mkdir(mode=0o700)
        self.roots = {lane: self.home / lane for lane in ('canonical', 'graph', 'product')}
        for root in self.roots.values():
            root.mkdir()
            workspace.git(root, '-c', 'init.templateDir=', 'init', '-q')
            for name, raw, mode in [('a.txt', b'before A\n', 0o755),
                                    ('b.txt', b'before B\n', 0o644),
                                    ('outside.txt', b'unchanged outside\n', 0o644)]:
                (root / name).write_bytes(raw); (root / name).chmod(mode)
            workspace.git(root, 'add', '--', 'a.txt', 'b.txt', 'outside.txt')
            workspace.git(root, '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false',
                          '-c', 'user.name=Disposable fixture', '-c', 'user.email=fixture@example.invalid',
                          'commit', '-qm', 'Synthetic materializer fixture')
            (root / 'outside-dirty.txt').write_bytes(b'preexisting unrelated work\n')
            (root / 'outside-dirty.txt').chmod(0o644)
        runtime.initialize(self.directory)
        self.snapshot = workspace.snapshot
        self.canonical_baseline = self.snapshot(self.roots['canonical'])
        self.requests = {}
        for context in (
                patch.object(workspace, 'snapshot', side_effect=lambda root:
                    self.snapshot(self.roots['canonical'] if Path(root) == graph.ROOT else root)),
                patch.object(reservations, 'selected', side_effect=self.selected)):
            context.start(); self.addCleanup(context.stop)
        from scripts.masterpiece import graph_admission as admission
        for context in (patch.object(admission, 'materialization_task_start', side_effect=lambda d, claim, capsule, reference=None, **k:
                            {'kind': 'GE_MANAGED_CANDIDATE_AUTHORIZATION_V1', 'reservation_id': claim['id'],
                             'request_sha256': claim['request_sha'], 'candidate_sha256': 'f' * 64}),
                        patch.object(admission, 'replay_materialization_task_start', return_value=None)):
            context.start(); self.addCleanup(context.stop)
        self.drivers, self.gates, self.descriptors = [], [], []
        self.addCleanup(self.finish_owned_children)

    def selected(self, directory, workstream):
        with runtime.connect(directory) as db:
            row = next(r for r in reservations.rows(db)
                       if r['workstream'] == workstream and r['release'] is None)
        return copy.deepcopy(row['request_value']['selection'])

    def artifact(self, name, value):
        raw = json.dumps(value, sort_keys=True).encode()
        path = self.directory / name
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as stream:
            stream.write(raw)
        return {'path': str(path), 'sha256': hashlib.sha256(raw).hexdigest()}

    def seed(self, lane='graph'):
        """Seed the two explicit synthetic prerequisite/review facts only."""
        root = self.roots[lane]
        baseline, key = self.snapshot(root), str(uuid.uuid4())
        task = 'GRAPH-ADMISSION' if lane == 'graph' else 'PRODUCT-D1-SYNTHETIC-MATERIALIZER'
        paths = ['a.txt', 'b.txt', 'c.txt']
        selection = {'action': 'RESERVE_TASK', 'node': task, 'workstream': lane,
            'graph_sha256': '1' * 64, 'source_binding': '2' * 64,
            'inputs': {'id': task, 'requires': ['GRAPH-TASKS'], 'write_paths': paths},
            'prerequisites': {'GRAPH-TASKS': '3' * 64}, 'feature_reference': None,
            'integration_handoff': {'id': '00000000-0000-4000-8000-000000000001',
                'owner': 'synthetic-integrator', 'seq': 0, 'head_sha': '4' * 64},
            'implementation_authority': False, 'completion_authority': False}
        request = {'id': key, 'kind': 'ISOLATED_RESERVATION_V1', 'owner': lane + '-writer',
            'reviewer': 'synthetic-independent-reviewer', 'selection': selection,
            'canonical_baseline': self.canonical_baseline, 'workspace_baseline': baseline,
            'before_images': {name: base64.b64encode((root / name).read_bytes()).decode()
                              if (root / name).exists() else None for name in paths},
            'write_paths': paths, 'exclusions': reservations.EXCLUSIONS}
        reservations.validate_request(request)
        request_sha = graph.digest(request)
        response = {'reservation_id': key, 'request_sha256': request_sha,
            'reviewer': request['reviewer'], 'decision': 'ACCEPT',
            'criteria': [{'id': name, 'decision': 'SUPPORTED',
                          'reasoning': 'Synthetic mechanical-boundary fixture, not actual approval.'}
                         for name in reservations.CRITERIA],
            'findings': [], 'limitations': [], 'exclusions': reservations.EXCLUSIONS}
        invocation = self.artifact(key + '-invocation.json', {'synthetic': True})
        response['review_process'] = self.artifact(key + '-process.json', {
            'kind': 'OPERATOR_ATTESTED_INDEPENDENT_REVIEW_PROCESS_V1',
            'reviewer': request['reviewer'], 'invocation_id': 'synthetic-materializer-test-' + key,
            'request_id': key, 'request_sha256': request_sha, 'subject_sha256': request_sha,
            'response_body_sha256': graph.digest(response), 'terminal_state': 'COMPLETED',
            'evidence': [invocation]})
        review = self.artifact(key + '-response.json', response)
        raw = Path(review['path']).read_text()
        with runtime.lease(self.directory, reservation_operation=True), runtime.connect(self.directory, writable=True) as db:
            db.execute('BEGIN IMMEDIATE')
            for name, sql in reservations.TABLES.items():
                if not db.execute('SELECT name FROM sqlite_master WHERE name=?', (name,)).fetchone():
                    db.execute(sql)
            db.execute('INSERT INTO graph_reservations VALUES (?,?,?,?)',
                       (key, lane, reservations.canonical(request), request_sha))
            reservations.append(db, {'id': key, 'events': [], 'head_sha': request_sha}, 'CREATED', {
                'kind': 'RESERVATION_CREATED_V1', 'reservation_id': key,
                'request_sha256': request_sha, 'owner': request['owner'],
                'workspace_sha256': graph.digest(baseline), 'worker_state': 'NOT_STARTED'})
            row = next(r for r in reservations.rows(db) if r['id'] == key)
            reservations.append(db, row, 'REVIEW', {'response': response,
                'response_sha256': review['sha256'], 'response_raw': raw})
        reservations.process_proof(self.directory, request, request_sha, response)
        self.requests[lane] = request
        return request

    def bindings_source(self):
        # This same small fixture boundary is applied in the real child. The
        # actual isolated snapshot/current checks and the worker are untouched.
        return f'''import os,sys,json,signal,copy
from pathlib import Path
sys.path.insert(0, {str(runtime.ROOT)!r})
from scripts.masterpiece import graph_execution as e
from scripts.masterpiece import engineering_graph as g
from scripts.masterpiece import engineering_graph_runtime as r
from scripts.masterpiece import graph_reservations as q
from scripts.masterpiece import graph_workspace as w
_actual_snapshot = w.snapshot
def fixture_snapshot(root):
    return _actual_snapshot(Path({str(self.roots['canonical'])!r}) if Path(root) == g.ROOT else root)
def fixture_selected(directory, workstream):
    with r.connect(directory) as db:
        row = next(x for x in q.rows(db) if x['workstream'] == workstream and x['release'] is None)
    return copy.deepcopy(row['request_value']['selection'])
w.snapshot = fixture_snapshot
q.selected = fixture_selected
from scripts.masterpiece import graph_admission as _fixture_admission
_fixture_admission.materialization_task_start = lambda d, claim, capsule, reference=None, **k: {{
    'kind': 'GE_MANAGED_CANDIDATE_AUTHORIZATION_V1', 'reservation_id': claim['id'],
    'request_sha256': claim['request_sha'], 'candidate_sha256': 'f' * 64}}
_fixture_admission.replay_materialization_task_start = lambda *a, **k: None
'''

    def worker_prefix(self, request, mode):
        prefix = self.bindings_source()
        if mode in {'foreign_after_intent', 'crash_after_intent', 'gated',
                    'canonical_after_intent', 'review_after_intent'}:
            prefix += f'''
_actual_event = e._reservation_event
def fixture_event(directory, reservation_id, kind, data):
    _actual_event(directory, reservation_id, kind, data)
    if kind == 'INTENT' and data['index'] == 0:
        if {mode!r} == 'foreign_after_intent':
            Path({str(Path(request['workspace_baseline']['root']) / 'a.txt')!r}).write_bytes(b'foreign edit\\n')
        elif {mode!r} == 'crash_after_intent':
            os.kill(os.getpid(), signal.SIGKILL)
        elif {mode!r} == 'canonical_after_intent':
            Path({str(self.roots['canonical'] / 'outside.txt')!r}).write_bytes(b'canonical drift\\n')
        elif {mode!r} == 'review_after_intent':
            with r.connect(directory) as db:
                row = next(x for x in q.rows(db) if x['id'] == reservation_id)
            proof_path = row['response']['response']['review_process']['path']
            with open(proof_path, 'ab') as proof:
                proof.write(b'\\nchanged retained review\\n')
        else:
            with open({str(self.home / 'ready')!r}, 'wb', buffering=0) as notice:
                notice.write((reservation_id + '\\n').encode())
            with open({str(self.home / ('gate-' + request['id']))!r}, 'rb', buffering=0) as gate:
                if gate.read(1) != b'1':
                    raise RuntimeError('fixture gate closed before release')
e._reservation_event = fixture_event
'''
        if mode == 'crash_after_replace':
            prefix += '''
_actual_replace = e.os.replace
def fixture_replace(source, target):
    _actual_replace(source, target)
    os.kill(os.getpid(), signal.SIGKILL)
e.os.replace = fixture_replace
'''
        return prefix

    def launch(self, request, mode='normal', changes=None):
        changes = changes if changes is not None else {'a.txt': b'after A\n'}
        prefix = self.worker_prefix(request, mode)
        child_call = '\ne.reservation_materialization_worker(Path(%r), %r, ' % (str(self.directory), request['id'])
        driver = self.bindings_source() + f'''
def fixture_command(directory, reservation_id, dispatch):
    source = {prefix!r} + {child_call!r} + repr(dispatch {'+ "-wrong"' if mode == 'wrong_handshake' else ''}) + ')\\n'
    return [sys.executable, '-I', '-B', '-c', source]
e.reservation_worker_command = fixture_command
'''
        if mode == 'launch_failure':
            driver += '''
def fail_before_child(*args):
    raise OSError('synthetic launch failure after durable plan')
e.reservation_worker_command = fail_before_child
'''
        if mode == 'group_failure':
            driver += '''
_actual_event = e._reservation_event
def refuse_group(directory, reservation_id, kind, data):
    if kind == 'GROUP':
        raise RuntimeError('synthetic durable GROUP failure')
    return _actual_event(directory, reservation_id, kind, data)
e._reservation_event = refuse_group
'''
        driver += f'''
result = e.reservation_materialize(Path({str(self.directory)!r}), {request['owner']!r},
    {request['id']!r}, {graph.digest(request)!r}, {changes!r})
print(json.dumps(result, sort_keys=True))
'''
        process = subprocess.Popen([sys.executable, '-I', '-B', '-c', driver],
            cwd=runtime.ROOT, env={'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'PYTHONDONTWRITEBYTECODE': '1'},
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, start_new_session=True)
        self.drivers.append(process)
        return process

    def finish(self, process, expected=0):
        output, error = process.communicate(timeout=None)
        self.assertEqual(process.returncode, expected, error.decode(errors='replace'))
        return json.loads(output) if expected == 0 else error.decode(errors='replace')

    def finish_owned_children(self):
        # Release any explicitly gated fixture worker and join its original
        # controller handle. Never signal a PID recovered from evidence.
        for fd in self.gates:
            try:
                os.write(fd, b'1')
            except OSError:
                pass
        for process in self.drivers:
            if process.returncode is None:
                process.communicate(timeout=None)
        for fd in self.descriptors:
            os.close(fd)

    def state(self, request):
        return execution.reservation_worker_state(self.directory, request['id'], graph.digest(request),
                                                   request['workspace_baseline']['root'])

    def worker_row(self, request):
        with runtime.connect(self.directory) as db:
            return next(r for r in execution._reservation_workers(db) if r['reservation'] == request['id'])

    def assert_canonical_fenced(self):
        with self.assertRaisesRegex(graph.GraphError, 'isolated worker'):
            with runtime.lease(self.directory):
                self.fail('canonical lease admitted a running or uncertain materializer')
        with runtime.lease(self.directory, reservation_operation=True):
            pass  # Other brief reservation controls remain serialized and usable.

    def test_creation_event_distinguishes_no_dispatch_from_changed_untracked_work(self):
        request = self.seed()
        proof = self.state(request)
        self.assertEqual(proof['state'], 'NOT_STARTED')
        self.assertFalse(proof['evidence']['worker_registered'])
        with runtime.connect(self.directory) as db:
            created = reservations.rows(db)[0]['events'][0]
        self.assertEqual(proof['evidence']['created_sha256'], created['sha'])
        (self.roots['graph'] / 'a.txt').write_bytes(b'untracked edit\n')
        with self.assertRaisesRegex(graph.GraphError, 'terminal registered executor'):
            reservations.capture_candidate(self.directory, request['owner'], request['id'], graph.digest(request))
        with self.assertRaisesRegex(graph.GraphError, 'untracked changed workspace'):
            reservations.release(self.directory, request['owner'], request['id'], graph.digest(request), 'fixture release')

    def test_actual_child_exact_writes_preserve_modes_git_and_outside_then_capture(self):
        request = self.seed()
        self.finish(self.launch(request, changes={'a.txt': b'after A\n', 'b.txt': None, 'c.txt': b'new C\n'}))
        proof, row = self.state(request), self.worker_row(request)
        self.assertEqual(proof['state'], 'TERMINAL')
        self.assertEqual(proof['evidence']['outcome'], 'MATERIALIZED_EXACT_CANDIDATE')
        self.assertEqual([e['kind'] for e in row['events']],
                         ['GROUP', 'INTENT', 'PUBLISHED', 'INTENT', 'PUBLISHED', 'INTENT', 'PUBLISHED', 'RESULT', 'EXIT'])
        self.assertFalse(runtime.group_alive(row['group']['pid']))
        self.assertNotEqual(row['group']['pid'], row['plan']['controller']['pid'])
        self.assertEqual(row['terminal']['exit_code'], 0)
        current = self.snapshot(self.roots['graph'])
        self.assertEqual(current['git'], request['workspace_baseline']['git'])
        self.assertEqual(workspace.compare(request['workspace_baseline'], row['plan']['capsule'], current)['state'],
                         'MATCHES_PROPOSAL')
        self.assertEqual((self.roots['graph'] / 'a.txt').read_bytes(), b'after A\n')
        self.assertEqual((self.roots['graph'] / 'a.txt').stat().st_mode & 0o777, 0o755)
        self.assertFalse((self.roots['graph'] / 'b.txt').exists())
        self.assertEqual((self.roots['graph'] / 'c.txt').stat().st_mode & 0o777, 0o644)
        for name in ('outside.txt', 'outside-dirty.txt'):
            self.assertEqual(current['files'][name], request['workspace_baseline']['files'][name])
        self.assertEqual(self.snapshot(self.roots['canonical']), self.canonical_baseline)
        observed = reservations.observe(self.directory)['reservations'][0]
        self.assertEqual(observed['state'], 'MATERIALIZED_CANDIDATE_PENDING')
        self.assertFalse(observed['isolated_write_authority'])
        captured = reservations.capture_candidate(self.directory, request['owner'], request['id'], graph.digest(request))
        self.assertEqual(captured['state'], 'CANDIDATE_READY')
        self.assertEqual(captured['candidate']['worker'], proof)
        self.assertFalse(captured['implementation_authority']); self.assertFalse(captured['completion_authority'])

    def test_wrong_handshake_never_reaches_intent_or_changes_workspace(self):
        request = self.seed()
        self.finish(self.launch(request, mode='wrong_handshake'))
        row = self.worker_row(request)
        self.assertEqual([e['kind'] for e in row['events']], ['GROUP', 'EXIT'])
        self.assertNotEqual(row['terminal']['exit_code'], 0)
        self.assertEqual(self.snapshot(self.roots['graph']), request['workspace_baseline'])
        self.assertEqual(self.state(request)['evidence']['outcome'], 'NO_EFFECT_AFTER_FAILURE')
        self.assert_canonical_fenced()
        reservations.release(self.directory, request['owner'], request['id'], graph.digest(request), 'failed handshake; no effects')
        with runtime.lease(self.directory):
            pass

    def test_post_intent_crash_is_terminal_no_effect_and_never_automatic_retry(self):
        request = self.seed()
        self.finish(self.launch(request, mode='crash_after_intent'))
        row = self.worker_row(request)
        self.assertEqual([e['kind'] for e in row['events']], ['GROUP', 'INTENT', 'EXIT'])
        self.assertEqual(row['terminal']['exit_code'], -signal.SIGKILL)
        self.assertEqual(self.state(request)['evidence']['outcome'], 'NO_EFFECT_AFTER_FAILURE')
        self.assertEqual(self.snapshot(self.roots['graph']), request['workspace_baseline'])
        self.assert_canonical_fenced()
        with self.assertRaisesRegex(graph.GraphError, 'already registered'):
            execution.reservation_materialize(self.directory, request['owner'], request['id'], graph.digest(request), {'a.txt': b'after\n'})

    def test_foreign_target_after_intent_is_preserved_and_stays_recovery(self):
        request = self.seed()
        self.finish(self.launch(request, mode='foreign_after_intent'))
        self.assertEqual(self.state(request)['state'], 'RECONCILIATION_REQUIRED')
        self.assertEqual((self.roots['graph'] / 'a.txt').read_bytes(), b'foreign edit\n')
        row = self.worker_row(request)
        self.assertEqual([e['kind'] for e in row['events']], ['GROUP', 'INTENT', 'EXIT'])
        self.assertIn('preserve foreign edit', (self.directory / row['plan']['dispatch'] / 'output.log').read_text())
        self.assert_canonical_fenced()
        with self.assertRaises(graph.GraphError):
            reservations.capture_candidate(self.directory, request['owner'], request['id'], graph.digest(request))

    def test_crash_after_first_replace_retains_partial_effect_and_fence(self):
        request = self.seed()
        self.finish(self.launch(request, mode='crash_after_replace', changes={'a.txt': b'after A\n', 'b.txt': b'after B\n'}))
        row = self.worker_row(request)
        self.assertEqual([e['kind'] for e in row['events']], ['GROUP', 'INTENT', 'EXIT'])
        self.assertEqual((self.roots['graph'] / 'a.txt').read_bytes(), b'after A\n')
        self.assertEqual((self.roots['graph'] / 'b.txt').read_bytes(), b'before B\n')
        self.assertEqual(self.state(request)['state'], 'RECONCILIATION_REQUIRED')
        self.assert_canonical_fenced()
        with self.assertRaises(graph.GraphError):
            execution.reservation_reconcile_unchanged(self.directory, request['owner'], request['id'],
                graph.digest(request), row['head'], 'must not discard partial publication')
        with self.assertRaises(graph.GraphError):
            reservations.release(self.directory, request['owner'], request['id'], graph.digest(request), 'must remain retained')

    def test_canonical_source_drift_after_intent_prevents_any_target_write(self):
        request = self.seed()
        self.finish(self.launch(request, mode='canonical_after_intent'))
        row = self.worker_row(request)
        self.assertEqual([e['kind'] for e in row['events']], ['GROUP', 'INTENT', 'EXIT'])
        self.assertNotEqual(row['terminal']['exit_code'], 0)
        self.assertEqual(self.snapshot(self.roots['graph']), request['workspace_baseline'])
        self.assertEqual((self.roots['canonical'] / 'outside.txt').read_bytes(), b'canonical drift\n')
        self.assertIn('canonical integration source changed',
                      (self.directory / row['plan']['dispatch'] / 'output.log').read_text())
        self.assertEqual(self.state(request)['evidence']['outcome'], 'NO_EFFECT_AFTER_FAILURE')
        self.assert_canonical_fenced()
        with self.assertRaisesRegex(graph.GraphError, 'canonical integration source changed'):
            reservations.capture_candidate(self.directory, request['owner'], request['id'], graph.digest(request))

    def test_review_artifact_drift_after_intent_prevents_any_target_write(self):
        request = self.seed()
        self.finish(self.launch(request, mode='review_after_intent'))
        row = self.worker_row(request)
        self.assertEqual([e['kind'] for e in row['events']], ['GROUP', 'INTENT', 'EXIT'])
        self.assertNotEqual(row['terminal']['exit_code'], 0)
        self.assertEqual(self.snapshot(self.roots['graph']), request['workspace_baseline'])
        self.assertEqual(self.snapshot(self.roots['canonical']), self.canonical_baseline)
        self.assertIn('retained artifact changed',
                      (self.directory / row['plan']['dispatch'] / 'output.log').read_text())
        self.assertEqual(self.state(request)['evidence']['outcome'], 'NO_EFFECT_AFTER_FAILURE')
        self.assert_canonical_fenced()
        with self.assertRaisesRegex(graph.GraphError, 'retained artifact changed'):
            reservations.capture_candidate(self.directory, request['owner'], request['id'], graph.digest(request))

    def test_plan_without_group_requires_exact_dead_unchanged_reconciliation(self):
        request = self.seed()
        error = self.finish(self.launch(request, mode='launch_failure'), expected=1)
        self.assertIn('synthetic launch failure after durable plan', error)
        row = self.worker_row(request)
        self.assertIsNone(row['group']); self.assertEqual(row['events'], [])
        self.assertEqual(self.state(request)['state'], 'RECONCILIATION_REQUIRED')
        self.assert_canonical_fenced()
        for owner, head in [(None, row['head']), ('other-writer', row['head']), (request['owner'], '0' * 64)]:
            with self.subTest(owner=owner, head=head), self.assertRaises(graph.GraphError):
                execution.reservation_reconcile_unchanged(self.directory, owner, request['id'], graph.digest(request), head, 'fixture recovery')
        proof = execution.reservation_reconcile_unchanged(self.directory, request['owner'], request['id'],
            graph.digest(request), row['head'], 'dead controller; exact no-effect workspace')
        self.assertEqual(proof['state'], 'TERMINAL')
        self.assertEqual(proof['evidence']['outcome'], 'RECONCILED_UNCHANGED')
        self.assertEqual(self.worker_row(request)['events'][-1]['kind'], 'RECONCILED_UNCHANGED')
        with runtime.lease(self.directory):
            pass
        reservations.release(self.directory, request['owner'], request['id'], graph.digest(request), 'reconciled unchanged fixture')

    def test_unknown_registered_work_with_foreign_change_cannot_reconcile_unchanged(self):
        request = self.seed()
        self.finish(self.launch(request, mode='launch_failure'), expected=1)
        row = self.worker_row(request)
        (self.roots['graph'] / 'a.txt').write_bytes(b'unknown writer\n')
        with self.assertRaisesRegex(graph.GraphError, 'restoration review'):
            execution.reservation_reconcile_unchanged(self.directory, request['owner'], request['id'],
                graph.digest(request), row['head'], 'not unchanged')
        self.assert_canonical_fenced()
        self.assertEqual(self.worker_row(request)['head'], row['head'])
        self.assertEqual((self.roots['graph'] / 'a.txt').read_bytes(), b'unknown writer\n')

    def test_group_record_failure_closes_handshake_without_child_writes(self):
        request = self.seed()
        error = self.finish(self.launch(request, mode='group_failure'), expected=1)
        self.assertIn('synthetic durable GROUP failure', error)
        row = self.worker_row(request)
        self.assertEqual(row['events'], [])
        self.assertEqual(self.snapshot(self.roots['graph']), request['workspace_baseline'])
        self.assertIn('dispatch handshake', (self.directory / row['plan']['dispatch'] / 'output.log').read_text())
        self.assertEqual(self.state(request)['state'], 'RECONCILIATION_REQUIRED')
        self.assert_canonical_fenced()

    def test_terminal_log_tamper_refuses_state_candidate_and_release(self):
        request = self.seed()
        self.finish(self.launch(request))
        row = self.worker_row(request)
        self.assertEqual(self.state(request)['state'], 'TERMINAL')
        with (self.directory / row['plan']['dispatch'] / 'output.log').open('ab') as output:
            output.write(b'changed retained evidence\n')
        for operation in (lambda: self.state(request),
                lambda: reservations.capture_candidate(self.directory, request['owner'], request['id'], graph.digest(request)),
                lambda: reservations.release(self.directory, request['owner'], request['id'], graph.digest(request), 'must refuse')):
            with self.assertRaisesRegex(graph.GraphError, 'terminal log changed'):
                operation()

    def test_two_real_workers_overlap_only_in_distinct_reserved_workspaces(self):
        requests = [self.seed('graph'), self.seed('product')]
        os.mkfifo(self.home / 'ready', 0o600)
        ready = os.open(self.home / 'ready', os.O_RDWR | os.O_NONBLOCK)
        self.descriptors.append(ready)
        for request in requests:
            gate = self.home / ('gate-' + request['id']); os.mkfifo(gate, 0o600)
            descriptor = os.open(gate, os.O_RDWR | os.O_NONBLOCK)
            self.gates.append(descriptor); self.descriptors.append(descriptor)
        processes = [self.launch(request, mode='gated') for request in requests]
        notices = b''
        # One readiness deadline detects a missing handshake, not a healthy
        # worker execution timeout. Existing process handles are joined below.
        deadline = time.monotonic() + 30
        while notices.count(b'\n') < 2:
            remaining = deadline - time.monotonic()
            self.assertGreater(remaining, 0, 'two actual workers never reached durable INTENT')
            self.assertTrue(select.select([ready], [], [], remaining)[0], 'missing worker readiness')
            notices += os.read(ready, 4096)
        self.assertEqual(set(notices.decode().splitlines()), {r['id'] for r in requests})
        workers = [self.worker_row(request) for request in requests]
        self.assertEqual(len({row['group']['pid'] for row in workers}), 2)
        self.assertTrue(all(runtime.group_alive(row['group']['pid']) for row in workers))
        for request in requests:
            self.assertEqual(self.state(request)['state'], 'RUNNING')
            self.assertEqual(self.snapshot(Path(request['workspace_baseline']['root'])), request['workspace_baseline'])
        self.assert_canonical_fenced()
        self.assertEqual({f['reservation_id'] for f in execution.reservation_fences(self.directory)}, {r['id'] for r in requests})
        observed = reservations.observe(self.directory)['reservations']
        self.assertEqual({r['state'] for r in observed}, {'MATERIALIZER_RUNNING'})
        self.assertTrue(all(not r['isolated_write_authority'] for r in observed))
        for descriptor in self.gates:
            os.write(descriptor, b'1')
        for process in processes:
            self.finish(process)
        for request in requests:
            self.assertEqual(self.state(request)['state'], 'TERMINAL')
        self.assertEqual(self.snapshot(self.roots['canonical']), self.canonical_baseline)
        with runtime.lease(self.directory):
            pass

    def test_outside_scope_and_missing_owner_refuse_before_worker_registration(self):
        request = self.seed()
        for owner, changes in [(None, {'a.txt': b'after\n'}), ('other', {'a.txt': b'after\n'}),
                               (request['owner'], {'outside.txt': b'escape\n'})]:
            with self.subTest(owner=owner, paths=list(changes)), self.assertRaises(graph.GraphError):
                execution.reservation_materialize(self.directory, owner, request['id'], graph.digest(request), changes)
            with runtime.connect(self.directory) as db:
                self.assertEqual(execution._reservation_workers(db), [])
        self.assertEqual(self.snapshot(self.roots['graph']), request['workspace_baseline'])

    def test_released_worker_history_does_not_reopen_a_disposed_clone(self):
        request = self.seed()
        self.finish(self.launch(request))
        reservations.capture_candidate(self.directory, request['owner'], request['id'], graph.digest(request))
        reservations.release(self.directory, request['owner'], request['id'], graph.digest(request), 'fixture retained candidate released')
        shutil.rmtree(self.roots['graph'])
        other = self.seed('product')
        with runtime.connect(self.directory) as db:
            self.assertEqual(len(execution.reservation_control_snapshot(db)), 1)
        self.assertEqual(execution.reservation_fences(self.directory), [])
        self.assertEqual(self.state(other)['state'], 'NOT_STARTED')
        with runtime.lease(self.directory):
            pass



# Append before unittest.main in test_graph_execution.py.
# Source-only authored fixtures: real bytes/SQLite; prerequisite, handoff and
# current graph observations below are explicit synthetic authority seams.
from contextlib import ExitStack as _OrderedExitStack, contextmanager as _ordered_contextmanager


class OrderedSetupContinuationTests(unittest.TestCase):
    """Finite reviewed stages preserve scope authority; these are not live receipts."""

    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.home = Path(temporary.name).resolve()
        self.root = self.home / 'repository'
        self.directory = self.home / 'evidence'
        self.root.mkdir()
        self.directory.mkdir(mode=0o700)
        self.shared = 'docs/architecture/ENGINEERING_GRAPH.md'
        self.outside = 'apps/portal/src/preserved.ts'
        for name, raw in ((self.shared, b'stage zero\n'), (self.outside, b'keep product bytes\n')):
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(raw)
            path.chmod(0o644)
        self.baseline = {
            'schema_version': 1, 'root': str(self.root),
            'git': {'git_dir': str(self.root / '.git'), 'common_dir': str(self.root / '.git'),
                    'paths': {'index': str(self.root / '.git/index'), 'config': str(self.root / '.git/config'),
                              'exclude': str(self.root / '.git/info/exclude'),
                              'worktree_config': str(self.root / '.git/config.worktree')},
                    'inputs': {'index': {'sha256': 'a' * 64}, 'config': {'sha256': 'b' * 64},
                               'exclude': None, 'worktree_config': None},
                    'head': 'c' * 40, 'branch': 'feature/synthetic-ordered-fixture',
                    'stage_sha256': 'd' * 64, 'config_sha256': 'e' * 64, 'object_format': 'sha1'},
            'files': {name: workspace.identity(self.root / name) for name in (self.shared, self.outside)},
            'dirty_paths': [self.shared], 'ignore_inputs': {'.gitignore': {'sha256': 'f' * 64}},
        }
        self.nodes = {task: {'id': task, 'kind': 'task', 'authority': 'engineering', 'gaps': [],
                            'payload': {'id': task, 'title': 'Synthetic ordered setup task',
                                        'package': 'GRAPH-SETUP', 'requires': [], 'authority': 'engineering',
                                        'priority': 1, 'write_paths': [self.shared],
                                        'trace': {key: ['synthetic fixture only'] for key in
                                                  ('outcome', 'acceptance', 'decision', 'verification', 'signal', 'recovery')}}}
                      for task in execution.ORDERED_TASKS}
        self.inputs = [{'task': task, 'changes': [{'path': self.shared,
                        'after_base64': self.encode(f'stage {ordinal + 1}\n'.encode())}]}
                       for ordinal, task in enumerate(execution.ORDERED_TASKS)]
        self.txid = '12345678-1234-4234-8234-123456789abc'
        self.handoff_id = '23456789-2345-4345-8345-23456789abcd'
        self.graph_value = {'synthetic': 'ordered-test-graph'}
        self.binding = '1' * 64
        self.witness = '2' * 64
        self.head = '3' * 64
        self.request = {
            'id': self.txid, 'kind': execution.ORDERED_KIND, 'owner': 'fixture-owner',
            'reviewer': 'fixture-independent-reviewer', 'origin': {'synthetic': True, 'handoff': self.handoff_id},
            'baseline': self.clone(self.baseline), 'graph_sha256': graph.digest(self.graph_value),
            'source_binding': self.binding, 'authority_witness': self.witness,
            'epoch': {'synthetic': True}, 'stages': self.normalize(),
            'exclusions': list(execution.ORDERED_EXCLUSIONS),
        }
        self.request_raw = json.dumps(self.request, sort_keys=True)
        self.request_sha = hashlib.sha256(self.request_raw.encode()).hexdigest()

    @staticmethod
    def clone(value):
        return json.loads(json.dumps(value))

    @staticmethod
    def encode(value):
        return base64.b64encode(value).decode()

    def normalize(self, inputs=None, baseline=None, nodes=None):
        # Git ignore-policy result is synthetic; byte and path validators are real.
        with patch.object(workspace, 'ignored', return_value=False):
            return execution._ordered_stage_images(
                self.baseline if baseline is None else baseline,
                self.inputs if inputs is None else inputs,
                self.nodes if nodes is None else nodes)

    def response(self):
        return {'request_id': self.txid, 'request_sha256': self.request_sha,
                'reviewer': self.request['reviewer'], 'decision': 'ACCEPT',
                'stages': [{'ordinal': stage['ordinal'], 'task': stage['task'],
                            'stage_sha256': graph.digest(stage),
                            'preservation': 'Exact outside files and Git controls remain fixed.',
                            'ordering': 'This stage follows only the retained predecessor.',
                            'falsifier': 'Changed bytes, owner, stage or authority must refuse.'}
                           for stage in self.request['stages']],
                'findings': [], 'limitations': [], 'exclusions': list(execution.ORDERED_EXCLUSIONS)}

    def connect(self, *_args, **_kwargs):
        db = sqlite3.connect(self.directory / 'ordered-fixture.sqlite3')
        db.row_factory = sqlite3.Row
        self.addCleanup(db.close)
        return db

    def retain(self, *, response=True, bound=True):
        review = self.response() if response is True else response if isinstance(response, dict) else None
        review_raw = None if review is None else json.dumps(review, sort_keys=True)
        binding = {'handoff': self.handoff_id, 'owner': self.request['owner'], 'seq': 4,
                   'graph_sha256': self.request['graph_sha256'], 'source_binding': self.binding}
        progress = {'bindings': [binding] if bound else [], 'completed': [], 'finished': None}
        raw = json.dumps(progress, sort_keys=True)
        with self.connect() as db:
            db.execute(execution.ORDERED_TABLE)
            db.execute('INSERT INTO graph_ordered_setup VALUES (?,?,?,?,?,?,?)',
                (self.txid, self.request_raw, self.request_sha, review_raw,
                 None if review_raw is None else hashlib.sha256(review_raw.encode()).hexdigest(),
                 raw, hashlib.sha256(raw.encode()).hexdigest()))
            return execution._ordered_row(db)

    def scope_request(self, row):
        changes = [{**self.clone(item), 'dirty_preservation_review_required': item['path'] in self.baseline['dirty_paths']}
                   for item in self.request['stages'][0]['changes']]
        capsule = {'schema_version': 1, 'baseline_sha256': graph.digest(self.baseline),
                   'changes': changes, 'implementation_authority': False, 'completion_authority': False}
        proposal = {'kind': 'ENGINEERING_PROPOSAL_ONLY', 'task': execution.ORDERED_TASKS[0],
                    'handoff': self.handoff_id, 'owner': self.request['owner'], 'seq': 4,
                    'graph_sha256': self.request['graph_sha256'], 'source_binding': self.binding,
                    'baseline': self.clone(self.baseline), 'capsule': capsule,
                    'independent_scope_review_required': True, 'implementation_authority': False,
                    'completion_authority': False, 'ordered_setup': execution._ordered_ref(row, 0)}
        return {'id': '3456789a-3456-4456-8456-3456789abcde', 'reviewer': 'fixture-scope-reviewer',
                'proposal': proposal, 'handoff_head': self.head, 'authority_witness': self.witness,
                'exclusions': list(scopes.policy.EXCLUSIONS)}

    @_ordered_contextmanager
    def worker_context(self, scope_request):
        active = {'id': self.handoff_id, 'owner': self.request['owner'], 'seq': 4,
                  'node': execution.ORDERED_TASKS[0], 'head_sha': self.head,
                  'source_binding': self.binding, 'graph': self.graph_value,
                  'finding_nodes': [], 'findings': [],
                  'selection': {'ordered_setup': self.clone(scope_request['proposal']['ordered_setup'])}}
        with _OrderedExitStack() as stack:
            stack.enter_context(patch.object(runtime, 'connect', side_effect=self.connect))
            # Only prior origin/check/closed-scope proof is synthetic. Persisted
            # row/review/cursor, proposal bytes and ownership validation stay real.
            replay = stack.enter_context(patch.object(execution, '_ordered_replay',
                side_effect=lambda directory, row: (row['decoded_request'], row['decoded_progress'])))
            stack.enter_context(patch.object(handoffs, 'current_record', return_value=active))
            stack.enter_context(patch.object(handoffs, 'task_findings', return_value=[]))
            witness = stack.enter_context(patch.object(scopes, 'witness', return_value=self.witness))
            snapshot = stack.enter_context(patch.object(workspace, 'snapshot', return_value=self.clone(self.baseline)))
            stack.enter_context(patch.object(graph, 'ROOT', self.root))
            stack.enter_context(patch.object(graph, 'build', return_value=self.graph_value))
            binding = stack.enter_context(patch.object(runtime, 'binding', return_value=self.binding))
            token = execution._ORDERED_CAPABILITY.set(None)
            try:
                yield active, witness, snapshot, binding, replay
            finally:
                execution._ORDERED_CAPABILITY.reset(token)

    def test_three_stages_chain_exact_bytes_without_mutating_originals(self):
        stages = self.request['stages']
        self.assertEqual([item['task'] for item in stages], list(execution.ORDERED_TASKS))
        self.assertEqual(stages[0]['changes'][0]['before_base64'], self.encode(b'stage zero\n'))
        for previous, current in zip(stages, stages[1:]):
            self.assertEqual(current['changes'][0]['before'], previous['changes'][0]['after'])
            self.assertEqual(current['changes'][0]['before_base64'], previous['changes'][0]['after_base64'])
        self.assertEqual((self.root / self.shared).read_bytes(), b'stage zero\n')
        self.assertEqual((self.root / self.outside).read_bytes(), b'keep product bytes\n')

    def test_stage_order_membership_and_closed_shapes_are_mandatory(self):
        variants = [self.inputs[:2], [*self.inputs, self.inputs[2]], list(reversed(self.inputs))]
        for transform in ('empty', 'extra', 'duplicate_task'):
            value = self.clone(self.inputs)
            if transform == 'empty':
                value[1]['changes'] = []
            elif transform == 'extra':
                value[1]['automatic_completion'] = True
            else:
                value[1]['task'] = value[0]['task']
            variants.append(value)
        for value in variants:
            with self.subTest(value=value), self.assertRaises(graph.GraphError):
                self.normalize(value)

    def test_stage_declarations_cannot_be_reparented_or_escalated(self):
        for field, value in (('kind', 'package'), ('authority', 'product'), ('package', 'PRODUCT-DEVELOPMENT')):
            nodes = self.clone(self.nodes)
            target = nodes[execution.ORDERED_TASKS[1]]
            (target['payload'] if field == 'package' else target)[field] = value
            with self.subTest(field=field), self.assertRaisesRegex(graph.GraphError, 'declared setup'):
                self.normalize(nodes=nodes)

    def test_product_protected_and_unowned_paths_refuse_even_with_supplied_bytes(self):
        for path in ('apps/portal/src/new.ts', 'supabase/config.toml', 'scripts/masterpiece/unowned.py'):
            inputs, nodes = self.clone(self.inputs), self.clone(self.nodes)
            inputs[0]['changes'][0]['path'] = path
            if not path.endswith('unowned.py'):
                nodes[execution.ORDERED_TASKS[0]]['payload']['write_paths'].append(path)
            with self.subTest(path=path), self.assertRaisesRegex(graph.GraphError, 'protected, product or unowned'):
                self.normalize(inputs, nodes=nodes)

    def test_tasks_support_leaf_does_not_transfer_to_admission(self):
        path = 'docs/product/PRODUCT_DEVELOPMENT_PLAN.md'
        for ordinal in (0, 1):
            inputs, nodes = self.clone(self.inputs), self.clone(self.nodes)
            inputs[ordinal]['changes'].append({'path': path, 'after_base64': self.encode(b'prospective task plan\n')})
            nodes[execution.ORDERED_TASKS[ordinal]]['payload']['write_paths'].append(path)
            if ordinal == 0:
                self.assertIn(path, [item['path'] for item in self.normalize(inputs, nodes=nodes)[0]['changes']])
            else:
                with self.assertRaisesRegex(graph.GraphError, 'protected, product or unowned'):
                    self.normalize(inputs, nodes=nodes)

    def test_unsafe_symlink_and_ignored_paths_refuse_before_capture(self):
        paths = ('../outside.py', '/tmp/outside.py', 'scripts//masterpiece/a.py', 'scripts/masterpiece/*.py')
        for path in paths:
            inputs = self.clone(self.inputs)
            inputs[0]['changes'][0]['path'] = path
            with self.subTest(path=path), self.assertRaises(graph.GraphError):
                self.normalize(inputs)
        linked = self.root / 'scripts'
        linked.symlink_to(self.root / 'apps', target_is_directory=True)
        inputs = self.clone(self.inputs)
        inputs[0]['changes'][0]['path'] = 'scripts/masterpiece/new.py'
        with self.assertRaisesRegex(graph.GraphError, 'symlink'):
            self.normalize(inputs)
        with patch.object(workspace, 'ignored', return_value=True), self.assertRaisesRegex(graph.GraphError, 'protected, product or unowned'):
            execution._ordered_stage_images(self.baseline, self.inputs, self.nodes)

    def test_duplicate_noop_and_noncanonical_bytes_refuse(self):
        duplicate = self.clone(self.inputs)
        duplicate[0]['changes'].append(self.clone(duplicate[0]['changes'][0]))
        with self.assertRaisesRegex(graph.GraphError, 'duplicate'):
            self.normalize(duplicate)
        noop = self.clone(self.inputs)
        noop[0]['changes'][0]['after_base64'] = self.encode(b'stage zero\n')
        with self.assertRaisesRegex(graph.GraphError, 'no-op'):
            self.normalize(noop)
        for encoded in ('Zh==', 17, 'A' * (3 * 1024 * 1024 + 1)):
            value = self.clone(self.inputs)
            value[0]['changes'][0]['after_base64'] = encoded
            with self.subTest(encoded_type=type(encoded).__name__), self.assertRaises(graph.GraphError):
                self.normalize(value)

    def catalogue_fixture(self, after):
        catalogue = 'docs/product/PRODUCT_DEVELOPMENT_TASKS.json'
        (self.root / catalogue).parent.mkdir(parents=True, exist_ok=True)
        (self.root / catalogue).write_bytes(b'o' * (3 * 1024 * 1024))
        (self.root / catalogue).chmod(0o644)
        baseline = self.clone(self.baseline)
        baseline['files'][catalogue] = workspace.identity(self.root / catalogue)
        nodes = self.clone(self.nodes)
        nodes['GRAPH-TASKS']['payload']['write_paths'].append(catalogue)
        inputs = self.clone(self.inputs)
        inputs[0]['changes'] = [{'path': catalogue, 'after_base64': self.encode(after)}]
        return catalogue, baseline, nodes, inputs

    def test_task_catalogue_stage_and_correction_use_the_closed_catalogue_bound(self):
        after = b'n' * (5 * 1024 * 1024)  # base64 exceeds the ordinary 3 MiB transport bound
        catalogue, baseline, nodes, inputs = self.catalogue_fixture(after)
        stages = self.normalize(inputs, baseline, nodes)
        change = stages[0]['changes'][0]
        self.assertEqual((change['path'], change['before']['size'], change['after']['size']),
                         (catalogue, 3 * 1024 * 1024, len(after)))
        replay = [{'task': stage['task'], 'changes': [{'path': item['path'], 'after_base64': item['after_base64']}
                   for item in stage['changes']]} for stage in stages]
        corrected = execution._correction_stages({'stages': stages}, baseline, {'changes': []}, replay)
        self.assertEqual([[item['after'] for item in stage['changes']] for stage in corrected],
                         [[item['after'] for item in stage['changes']] for stage in stages])

    def test_task_catalogue_bound_is_finite_and_ordinary_setup_paths_keep_two_mib(self):
        _, baseline, nodes, inputs = self.catalogue_fixture(b'n' * (8 * 1024 * 1024 + 1))
        with self.assertRaisesRegex(graph.GraphError, 'bounded'):
            self.normalize(inputs, baseline, nodes)
        ordinary = self.clone(self.inputs)
        ordinary[0]['changes'][0]['after_base64'] = self.encode(b'n' * (2 * 1024 * 1024 + 1))
        with self.assertRaisesRegex(graph.GraphError, 'bounded'):
            self.normalize(ordinary)

    def test_original_byte_identity_and_regular_file_kind_are_checked(self):
        (self.root / self.shared).write_bytes(b'foreign original\n')
        with self.assertRaisesRegex(graph.GraphError, 'original image changed'):
            self.normalize()
        (self.root / self.shared).write_bytes(b'stage zero\n')
        baseline = self.clone(self.baseline)
        baseline['files'][self.shared] = {'kind': 'symlink', 'target': 'elsewhere'}
        with self.assertRaisesRegex(graph.GraphError, 'regular original'):
            self.normalize(baseline=baseline)
        for field in ('sha256', 'git_blob', 'size'):
            baseline = self.clone(self.baseline)
            baseline['files'][self.shared][field] = 999 if field == 'size' else '0' * len(baseline['files'][self.shared][field])
            with self.subTest(field=field), self.assertRaisesRegex(graph.GraphError, 'original image changed'):
                self.normalize(baseline=baseline)

    def test_creates_chain_and_explicit_deletion_is_not_admitted(self):
        path = 'scripts/masterpiece/new_ordered_fixture.py'
        inputs, nodes = self.clone(self.inputs), self.clone(self.nodes)
        for ordinal, raw in ((0, b'new\n'), (1, b'updated\n')):
            nodes[execution.ORDERED_TASKS[ordinal]]['payload']['write_paths'].append(path)
            inputs[ordinal]['changes'].append({'path': path, 'after_base64': None if raw is None else self.encode(raw)})
        request = {**self.request, 'stages': self.normalize(inputs, nodes=nodes)}
        self.assertIn(path, execution._ordered_expected(request, 1)['files'])
        self.assertEqual(execution._ordered_expected(request, 2)['files'][path]['sha256'], hashlib.sha256(b'updated\n').hexdigest())
        self.assertFalse((self.root / path).exists())
        inputs[1]['changes'][-1]['after_base64'] = None
        with self.assertRaisesRegex(graph.GraphError, 'deletion is not admitted'):
            self.normalize(inputs, nodes=nodes)

    def test_expected_snapshot_preserves_all_outside_and_git_controls(self):
        before = self.clone(self.request)
        for count in range(4):
            current = execution._ordered_expected(self.request, count)
            self.assertEqual(current['files'][self.outside], self.baseline['files'][self.outside])
            for key in ('schema_version', 'root', 'git', 'ignore_inputs'):
                self.assertEqual(current[key], self.baseline[key])
            expected = self.baseline['files'][self.shared] if count == 0 else self.request['stages'][count - 1]['changes'][0]['after']
            self.assertEqual(current['files'][self.shared], expected)
        self.assertEqual(self.request, before)

    def test_invalid_cursor_and_broken_interstage_preimage_refuse(self):
        for count in (-1, 4, True, 1.0, None):
            with self.subTest(count=count), self.assertRaisesRegex(graph.GraphError, 'stage cursor'):
                execution._ordered_expected(self.request, count)
        changed = self.clone(self.request)
        changed['stages'][1]['changes'][0]['before'] = changed['baseline']['files'][self.shared]
        with self.assertRaisesRegex(graph.GraphError, 'before-image chain'):
            execution._ordered_expected(changed, 2)

    def test_workspace_match_ignores_only_derived_dirty_paths(self):
        changed = self.clone(self.baseline)
        changed['dirty_paths'] = []
        self.assertTrue(execution._ordered_same_workspace(self.baseline, changed))
        variants = []
        for key, value in (('schema_version', 2), ('root', str(self.home / 'other')),
                           ('ignore_inputs', {}), ('files', {})):
            variants.append({**self.clone(self.baseline), key: value})
        for key, value in (('head', '9' * 40), ('branch', 'feature/foreign'), ('stage_sha256', '9' * 64),
                           ('config_sha256', '9' * 64), ('inputs', {}), ('paths', {})):
            value2 = self.clone(self.baseline)
            value2['git'][key] = value
            variants.append(value2)
        changed = self.clone(self.baseline)
        changed['files'][self.outside]['mode'] = 0o600
        variants.append(changed)
        for current in variants:
            with self.subTest(current=current):
                self.assertFalse(execution._ordered_same_workspace(self.baseline, current))

    def test_reference_is_closed_and_does_not_accept_truthy_ordinal(self):
        ref = {'kind': execution.ORDERED_KIND, 'transaction': self.txid,
               'request_sha256': self.request_sha, 'ordinal': 0,
               'stage_sha256': graph.digest(self.request['stages'][0])}
        self.assertEqual(execution.ordered_reference(ref), ref)
        variants = [{**ref, 'caller_authority': True}, {key: value for key, value in ref.items() if key != 'ordinal'}]
        variants += [{**ref, key: value} for key, value in
                     (('ordinal', True), ('ordinal', -1), ('ordinal', 3), ('kind', 'OTHER'),
                      ('transaction', self.txid.upper()), ('request_sha256', 'a' * 63),
                      ('stage_sha256', 'A' * 64))]
        for value in variants:
            with self.subTest(value=value), self.assertRaises(graph.GraphError):
                execution.ordered_reference(value)

    def test_independent_review_binds_each_exact_stage_and_exclusions(self):
        self.assertTrue(execution._ordered_review(self.response(), self.request, self.request_sha))
        for field, value in (('request_id', self.handoff_id), ('request_sha256', '9' * 64),
                             ('reviewer', self.request['owner']), ('exclusions', [])):
            response = self.response()
            response[field] = value
            with self.subTest(field=field), self.assertRaisesRegex(graph.GraphError, 'identity changed'):
                execution._ordered_review(response, self.request, self.request_sha)
        for field, value in (('ordinal', 2), ('task', 'GRAPH-EXECUTION'), ('stage_sha256', '9' * 64),
                             ('preservation', ''), ('ordering', ' '), ('falsifier', None)):
            response = self.response()
            response['stages'][0][field] = value
            with self.subTest(field=field), self.assertRaises(graph.GraphError):
                execution._ordered_review(response, self.request, self.request_sha)

    def test_rejection_is_retained_without_granting_acceptance(self):
        response = self.response()
        response.update(decision='REJECT', stages=[], findings=['Exact stage scope has not been accepted.'])
        self.assertFalse(execution._ordered_review(response, self.request, self.request_sha))
        row = self.retain(response=response, bound=False)
        self.assertFalse(row['accepted'])
        self.assertEqual(row['decoded_progress']['bindings'], [])
        response['findings'] = []
        with self.assertRaisesRegex(graph.GraphError, 'rejection needs a reason'):
            execution._ordered_review(response, self.request, self.request_sha)

    def test_acceptance_with_missing_assessments_or_open_findings_refuses(self):
        for field, value in (('stages', []), ('findings', ['unresolved']), ('limitations', ['not checked'])):
            response = self.response()
            response[field] = value
            with self.subTest(field=field), self.assertRaisesRegex(graph.GraphError, 'unresolved or missing'):
                execution._ordered_review(response, self.request, self.request_sha)
        response = self.response()
        del response['findings']
        with self.assertRaisesRegex(graph.GraphError, 'identity changed'):
            execution._ordered_review(response, self.request, self.request_sha)

    def test_persisted_row_replays_exact_hashes_and_cas(self):
        row = self.retain()
        self.assertTrue(row['accepted'])
        with self.connect() as db:
            changed = self.clone(row['decoded_progress'])
            changed['bindings'][0]['seq'] += 1
            execution._ordered_save(db, row, changed)
            self.assertEqual(execution._ordered_row(db)['decoded_progress'], changed)
            with self.assertRaisesRegex(graph.GraphError, 'CAS refused'):
                execution._ordered_save(db, row, row['decoded_progress'])
        with self.connect() as db:
            db.execute("UPDATE graph_ordered_setup SET request = request || ' '")
            with self.assertRaisesRegex(graph.GraphError, 'retained bytes changed'):
                execution._ordered_row(db)

    def test_missing_review_cannot_have_progress(self):
        row = self.retain(response=False, bound=False)
        self.assertFalse(row['accepted'])
        progress = {'bindings': [{'handoff': self.handoff_id, 'owner': self.request['owner'], 'seq': 4,
                                 'graph_sha256': self.request['graph_sha256'], 'source_binding': self.binding}],
                    'completed': [], 'finished': None}
        raw = json.dumps(progress, sort_keys=True)
        with self.connect() as db:
            db.execute('UPDATE graph_ordered_setup SET progress=?,progress_sha=?',
                       (raw, hashlib.sha256(raw.encode()).hexdigest()))
            with self.assertRaisesRegex(graph.GraphError, 'unaccepted ordered setup has progress'):
                execution._ordered_row(db)

    def test_storage_refuses_schema_change_and_second_transaction(self):
        self.retain()
        with self.connect() as db:
            db.execute('INSERT INTO graph_ordered_setup SELECT ?,request,request_sha,response,response_sha,progress,progress_sha FROM graph_ordered_setup',
                       (self.handoff_id,))
            with self.assertRaisesRegex(graph.GraphError, 'not a queue'):
                execution._ordered_row(db)
            db.execute('DELETE FROM graph_ordered_setup WHERE id=?', (self.handoff_id,))
            db.execute('ALTER TABLE graph_ordered_setup ADD COLUMN caller_bypass TEXT')
            with self.assertRaisesRegex(graph.GraphError, 'schema changed'):
                execution._ordered_row(db)

    def test_fresh_worker_replays_persisted_reference_without_parent_context(self):
        row = self.retain()
        request = self.scope_request(row)
        with self.worker_context(request) as (_, _, snapshot, binding, replay):
            self.assertIsNone(execution._ORDERED_CAPABILITY.get())
            execution.ordered_worker_guard(self.directory, request)
            replay.assert_called_once()
            snapshot.assert_called_once_with(self.root)
            binding.assert_called_once_with(self.graph_value)
        self.assertEqual((self.root / self.shared).read_bytes(), b'stage zero\n')

    def test_worker_refuses_wrong_transaction_cursor_and_stage_hash(self):
        row = self.retain()
        original = self.scope_request(row)
        for field, value in (('transaction', self.handoff_id), ('ordinal', 1),
                             ('stage_sha256', '9' * 64), ('request_sha256', '9' * 64)):
            request = self.clone(original)
            request['proposal']['ordered_setup'][field] = value
            with self.subTest(field=field), self.worker_context(request), self.assertRaises(graph.GraphError):
                execution.ordered_worker_guard(self.directory, request)

    def test_worker_refuses_missing_or_revoked_independent_acceptance(self):
        row = self.retain()
        request = self.scope_request(row)
        with self.connect() as db:
            progress = json.dumps({'bindings': [], 'completed': [], 'finished': None}, sort_keys=True)
            db.execute('UPDATE graph_ordered_setup SET response=NULL,response_sha=NULL,progress=?,progress_sha=?',
                       (progress, hashlib.sha256(progress.encode()).hexdigest()))
        with self.worker_context(request), self.assertRaisesRegex(graph.GraphError, 'active independent acceptance'):
            execution.ordered_worker_guard(self.directory, request)
        response = self.response()
        response.update(decision='REJECT', findings=['Authority was withdrawn.'])
        raw = json.dumps(response, sort_keys=True)
        with self.connect() as db:
            db.execute('UPDATE graph_ordered_setup SET response=?,response_sha=?',
                       (raw, hashlib.sha256(raw.encode()).hexdigest()))
        with self.worker_context(request), self.assertRaisesRegex(graph.GraphError, 'active independent acceptance'):
            execution.ordered_worker_guard(self.directory, request)

    def test_worker_refuses_selected_owner_head_or_witness_substitution(self):
        row = self.retain()
        request = self.scope_request(row)
        for field, value in (('owner', 'other-owner'), ('seq', 5), ('head_sha', '9' * 64),
                             ('selection', {'ordered_setup': None})):
            with self.subTest(field=field), self.worker_context(request) as (active, _, _, _, _):
                active[field] = value
                with self.assertRaises(graph.GraphError):
                    execution.ordered_worker_guard(self.directory, request)
        with self.worker_context(request) as (_, witness, _, _, _):
            witness.return_value = '9' * 64
            with self.assertRaisesRegex(graph.GraphError, 'publication authority changed'):
                execution.ordered_worker_guard(self.directory, request, current=False)

    def test_worker_first_publication_requires_exact_current_source_and_baseline(self):
        row = self.retain()
        request = self.scope_request(row)
        for variant in ('bytes', 'dirty_paths', 'binding'):
            with self.subTest(variant=variant), self.worker_context(request) as (_, _, snapshot, binding, _):
                if variant == 'bytes':
                    snapshot.return_value['files'][self.outside]['sha256'] = '9' * 64
                elif variant == 'dirty_paths':
                    snapshot.return_value['dirty_paths'] = []
                else:
                    binding.return_value = '9' * 64
                with self.assertRaisesRegex(graph.GraphError, 'current publication source changed'):
                    execution.ordered_worker_guard(self.directory, request)

    def test_worker_reserved_effect_does_not_reassert_original_workspace(self):
        row = self.retain()
        request = self.scope_request(row)
        with self.worker_context(request) as (_, _, snapshot, binding, replay):
            snapshot.side_effect = AssertionError('S0 observation must not run after first publication')
            binding.side_effect = AssertionError('S0 binding must not run after first publication')
            execution.ordered_worker_guard(self.directory, request, current=False)
            replay.assert_called_once()
            snapshot.assert_not_called()
            binding.assert_not_called()
        # current=False is not independent publication authority: witness and
        # selected ownership checks above remain mandatory; the real worker
        # separately retains its dispatch-history fence at each target write.

    def test_worker_capsule_and_full_baseline_cannot_drift_from_reviewed_stage(self):
        row = self.retain()
        original = self.scope_request(row)
        for variant in ('after', 'before', 'outside', 'index', 'extra_change'):
            request = self.clone(original)
            proposal = request['proposal']
            if variant in ('after', 'before'):
                proposal['capsule']['changes'][0][variant]['sha256'] = '9' * 64
            elif variant == 'outside':
                proposal['baseline']['files'][self.outside]['sha256'] = '9' * 64
            elif variant == 'index':
                proposal['baseline']['git']['inputs']['index'] = {'sha256': '9' * 64}
            else:
                proposal['capsule']['changes'].append(self.clone(proposal['capsule']['changes'][0]))
            with self.subTest(variant=variant), self.worker_context(request), self.assertRaises(graph.GraphError):
                execution.ordered_worker_guard(self.directory, request)

    def test_pending_transaction_fences_ordinary_publication_without_ref(self):
        self.retain(response=False, bound=False)
        with patch.object(runtime, 'connect', side_effect=self.connect):
            with self.assertRaisesRegex(graph.GraphError, 'ordinary publication fenced'):
                execution.ordered_worker_guard(self.directory, {'proposal': {}})
        with self.connect() as db:
            db.execute('DELETE FROM graph_ordered_setup')
        with patch.object(runtime, 'connect', side_effect=self.connect):
            self.assertIsNone(execution.ordered_worker_guard(self.directory, {'proposal': {}}))

    def test_worker_history_replay_failure_cannot_be_replaced_by_matching_scope(self):
        row = self.retain()
        request = self.scope_request(row)
        with self.worker_context(request) as (_, _, snapshot, _, replay):
            replay.side_effect = graph.GraphError('synthetic retained origin/recovery epoch revoked')
            with self.assertRaisesRegex(graph.GraphError, 'epoch revoked'):
                execution.ordered_worker_guard(self.directory, request, current=False)
            snapshot.assert_not_called()

    def test_bind_propose_and_request_use_real_nonreentrant_leases_sequentially(self):
        row = self.retain(bound=False)
        active = {'id': self.handoff_id, 'owner': self.request['owner'], 'seq': 4,
                  'node': execution.ORDERED_TASKS[0], 'head_sha': self.head, 'selection': {},
                  'finding_nodes': [], 'findings': [],
                  'source_binding': self.binding, 'graph': self.graph_value}
        lock = self.directory / 'execution.lock'
        with os.fdopen(os.open(lock, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb'):
            pass

        def write_rebound(_db, record, kind, payload):
            # The handoff event producer is synthetic; actual rebind still owns
            # its OS lease, selector replay, graph capture and owner validation.
            self.assertEqual(kind, 'REBOUND')
            self.assertEqual(record['id'], self.handoff_id)
            active.update(seq=5, head_sha='6' * 64, selection=payload['selection'],
                          source_binding=payload['source_binding'], graph=self.graph_value)
            return {'handoff': self.handoff_id, 'seq': 5, 'event': kind, 'task_complete': False}

        def selected(directory, *, include_handoff=True, include_scope=True, **_kwargs):
            # This is the ordered branch of the selector, not a complete primary
            # scheduler fixture or a claim that prerequisite receipts exist.
            return execution.ordered_selection(directory, include_handoff=include_handoff,
                                               include_scope=include_scope)

        with _OrderedExitStack() as stack:
            stack.enter_context(patch.object(runtime, 'connect', side_effect=self.connect))
            stack.enter_context(patch.object(execution, '_ordered_replay',
                side_effect=lambda directory, item: (item['decoded_request'], item['decoded_progress'])))
            stack.enter_context(patch.object(runtime, 'ROOT', self.root))
            stack.enter_context(patch.object(runtime, 'rows', return_value=[]))
            stack.enter_context(patch.object(runtime, 'storage_growth', return_value=None))
            stack.enter_context(patch.object(handoffs, 'current_record', return_value=active))
            stack.enter_context(patch.object(handoffs, 'task_findings', return_value=[]))
            rebound = stack.enter_context(patch.object(handoffs, 'write_event', side_effect=write_rebound))
            stack.enter_context(patch.object(controller, 'next_work', side_effect=selected))
            stack.enter_context(patch.object(scopes, 'witness', return_value=self.witness))
            stack.enter_context(patch.object(graph, 'ROOT', self.root))
            stack.enter_context(patch.object(graph, 'build', return_value=self.graph_value))
            stack.enter_context(patch.object(graph, 'validate', return_value=(self.nodes, {}, {})))
            stack.enter_context(patch.object(runtime, 'binding', return_value=self.binding))
            stack.enter_context(patch.object(workspace, 'snapshot', return_value=self.clone(self.baseline)))
            stack.enter_context(patch.object(workspace, 'ignored', return_value=False))
            # Prove this fixture has the actual exclusive, nonreentrant lock;
            # no patched nullcontext can accidentally mask nested acquisition.
            with runtime.lease(self.directory):
                with self.assertRaisesRegex(graph.GraphError, 'another graph execution holds the lease'):
                    with runtime.lease(self.directory):
                        self.fail('real execution lock unexpectedly reentered')
            result = execution.ordered_bind(self.directory, self.txid, self.request['owner'], self.handoff_id, 4)
            self.assertEqual((result['state'], result['seq']), ('ORDERED_SETUP_STAGE_BOUND', 5))
            self.assertFalse(result['completion_authority'])
            rebound.assert_called_once()
            proposal = execution.ordered_propose(self.directory, self.txid, self.request['owner'], self.handoff_id, 5)
            self.assertEqual(proposal['ordered_setup'], execution._ordered_ref(row, 0))
            self.assertFalse(proposal['implementation_authority'])
            result = execution.ordered_request(self.directory, self.txid, self.request['owner'], self.handoff_id,
                                               5, 'fixture-scope-reviewer', proposal)
            self.assertEqual(result['state'], 'SCOPE_REVIEW_PENDING')
            self.assertFalse(result['implementation_authority'])
            with self.connect() as db:
                retained = scopes.opened(db)
                self.assertEqual(graph.strict_json(retained['request']), result['request'])
                self.assertEqual(retained['request_sha'], result['request_sha256'])
                self.assertEqual(execution._ordered_row(db)['decoded_progress']['bindings'][0]['seq'], 5)
        self.assertIsNone(execution._ORDERED_CAPABILITY.get())
        self.assertEqual((self.root / self.shared).read_bytes(), b'stage zero\n')
        self.assertEqual((self.root / self.outside).read_bytes(), b'keep product bytes\n')

    def test_selection_without_capability_does_not_offer_scope_authority(self):
        row = self.retain()
        request = self.scope_request(row)
        with self.worker_context(request), patch.object(runtime, 'rows', return_value=[]):
            self.assertIsNone(execution._ORDERED_CAPABILITY.get())
            selected = execution.ordered_selection(self.directory, include_scope=False)
        self.assertEqual(selected['action'], 'PREPARE_ORDERED_SETUP_STAGE')
        self.assertEqual((selected['node'], selected['ordinal']), (execution.ORDERED_TASKS[0], 0))
        self.assertNotIn('handoff', selected)
        self.assertFalse(selected['implementation_authority'])
        self.assertFalse(selected['completion_authority'])

    def test_persisted_open_scope_replays_only_its_exact_current_stage(self):
        row = self.retain()
        request = self.scope_request(row)
        raw = json.dumps(request, sort_keys=True, separators=(',', ':'))
        with self.connect() as db:
            db.execute('CREATE TABLE graph_scopes (id TEXT PRIMARY KEY, request TEXT NOT NULL, request_sha TEXT NOT NULL, response TEXT, response_sha TEXT, closure TEXT, closure_sha TEXT)')
            db.execute('INSERT INTO graph_scopes VALUES (?,?,?,NULL,NULL,NULL,NULL)',
                       (request['id'], raw, hashlib.sha256(raw.encode()).hexdigest()))
        with self.worker_context(request), patch.object(runtime, 'rows', return_value=[]), \
                patch.object(graph, 'validate', return_value=(self.nodes, {}, {})):
            self.assertIsNone(execution._ORDERED_CAPABILITY.get())
            selected = execution.ordered_selection(self.directory, include_scope=False)
            self.assertEqual(selected['action'], 'RESUME_HANDOFF')
            self.assertEqual(selected['ordered_setup'], execution._ordered_ref(row, 0))
            self.assertEqual(selected['handoff']['id'], self.handoff_id)
            self.assertFalse(selected['completion_authority'])
            changed = self.clone(request)
            changed['proposal']['ordered_setup']['ordinal'] = 1
            changed_raw = json.dumps(changed, sort_keys=True, separators=(',', ':'))
            with self.connect() as db:
                db.execute('UPDATE graph_scopes SET request=?,request_sha=?',
                           (changed_raw, hashlib.sha256(changed_raw.encode()).hexdigest()))
            with self.assertRaisesRegex(graph.GraphError, 'proposal authority changed'):
                execution.ordered_selection(self.directory, include_scope=False)

    def completed_fixture(self, *, finished=True):
        """Real retained stages/scopes; process/log prerequisite replay is synthetic."""
        origin_id = str(uuid.UUID(int=100))
        self.request['origin']['scope'] = origin_id
        self.request_raw = json.dumps(self.request, sort_keys=True)
        self.request_sha = hashlib.sha256(self.request_raw.encode()).hexdigest()
        row = self.retain()
        bindings = [{**row['decoded_progress']['bindings'][0], 'seq': 4 + i} for i in range(3)]
        completed = []
        proofs = {}
        history = []
        for i in range(3):
            baseline = execution._ordered_expected(self.request, i)
            changes = [{**self.clone(change), 'dirty_preservation_review_required': change['path'] in baseline['dirty_paths']}
                       for change in self.request['stages'][i]['changes']]
            request = self.scope_request(row)
            request['id'] = str(uuid.UUID(int=200 + i))
            proposal = request['proposal']
            proposal.update(task=execution.ORDERED_TASKS[i], seq=4 + i, baseline=baseline,
                            ordered_setup=execution._ordered_ref(row, i),
                            capsule={'schema_version': 1, 'baseline_sha256': graph.digest(baseline),
                                     'changes': changes, 'implementation_authority': False, 'completion_authority': False})
            closure = json.dumps({'application': {'state': 'MATCHES_PROPOSAL'}}, sort_keys=True)
            raw = json.dumps(request, sort_keys=True)
            scope = {'id': request['id'], 'request': raw, 'request_sha': hashlib.sha256(raw.encode()).hexdigest(),
                     'response': None, 'response_sha': None, 'closure': closure,
                     'closure_sha': hashlib.sha256(closure.encode()).hexdigest()}
            execution_id = str(uuid.UUID(int=300 + i))
            source = self.binding
            done = {'scope': scope['id'], 'execution': execution_id, 'request_sha256': scope['request_sha'],
                    'review_sha256': scope['response_sha'], 'closure_sha256': scope['closure_sha'], 'source': source}
            completed.append(done)
            history.append(scope)
            item = {'base': {'id': execution_id}, 'events': [], 'checks': []}
            proofs[execution_id] = (item, scope, request, source)
        check_ids = {task: str(uuid.UUID(int=400 + i)) for i, task in enumerate(execution.PLAN)}
        receipt = {'source': self.binding, 'graph_sha256': self.request['graph_sha256'],
                   'execution': completed[-1]['execution'], 'checks': check_ids, 'completion_authority': False}
        item, final_scope, _, _ = proofs[receipt['execution']]
        item['events'] = [{'kind': 'CHECK_PLAN', 'data': {'source': self.binding, 'epoch': self.request['epoch'],
                                                        'closure_sha': final_scope['closure_sha']}}]
        item['checks'] = [{'task': task, 'attempt': attempt} for task, attempt in check_ids.items()]
        item['current_checks'] = self.clone(item['checks'])
        progress = {'bindings': bindings, 'completed': completed, 'finished': receipt if finished else None}
        with self.connect() as db:
            execution._ordered_save(db, row, progress)
            db.execute('CREATE TABLE graph_scopes (id TEXT PRIMARY KEY, request TEXT NOT NULL, request_sha TEXT NOT NULL, response TEXT, response_sha TEXT, closure TEXT, closure_sha TEXT)')
            origin = {'id': origin_id, 'proposal': {}, 'exclusions': list(scopes.policy.EXCLUSIONS)}
            origin_raw = json.dumps(origin, sort_keys=True)
            closure = json.dumps({'application': {'state': 'MATCHES_PROPOSAL'}})
            db.execute('INSERT INTO graph_scopes VALUES (?,?,?,NULL,NULL,?,?)',
                       (origin_id, origin_raw, hashlib.sha256(origin_raw.encode()).hexdigest(),
                        closure, hashlib.sha256(closure.encode()).hexdigest()))
            for scope in history:
                db.execute('INSERT INTO graph_scopes VALUES (?,?,?,?,?,?,?)',
                           tuple(scope[key] for key in ('id', 'request', 'request_sha', 'response', 'response_sha', 'closure', 'closure_sha')))
            row = execution._ordered_row(db)
        return row, proofs, receipt

    @_ordered_contextmanager
    def historical_context(self, proofs):
        with _OrderedExitStack() as stack:
            stack.enter_context(patch.object(runtime, 'connect', side_effect=self.connect))
            stack.enter_context(patch.object(execution, '_ordered_origin', return_value=None))
            stack.enter_context(patch.object(execution, '_ordered_closed_execution',
                                             side_effect=lambda directory, key: proofs[key]))
            checks = stack.enter_context(patch.object(execution, '_ordered_historical_checks', return_value={}))
            stack.enter_context(patch.object(handoffs, 'current_record', return_value=None))
            stack.enter_context(patch.object(workspace, 'snapshot', side_effect=AssertionError('historical replay cannot require the old current workspace')))
            stack.enter_context(patch.object(repairs, 'recovery_epoch', side_effect=AssertionError('historical replay cannot require the old current epoch')))
            stack.enter_context(patch.object(scopes, 'witness', side_effect=AssertionError('historical replay cannot require the old current witness')))
            yield checks

    def test_finished_history_replays_exact_stages_and_pair_without_freezing_future_work(self):
        row, proofs, receipt = self.completed_fixture()
        later_id = str(uuid.UUID(int=500))
        later = json.dumps({'id': later_id, 'proposal': {}, 'exclusions': list(scopes.policy.EXCLUSIONS)}, sort_keys=True)
        with self.connect() as db:
            db.execute('INSERT INTO graph_scopes VALUES (?,?,?,NULL,NULL,NULL,NULL)',
                       (later_id, later, hashlib.sha256(later.encode()).hexdigest()))
        with self.historical_context(proofs) as checks:
            self.assertIsNone(execution.ordered_selection(self.directory))
            checks.assert_called_once_with(self.directory, receipt['checks'], receipt['source'], self.request['epoch'])
        self.assertFalse(row['decoded_progress']['finished']['completion_authority'])

    def test_finished_fence_cannot_lift_for_missing_or_changed_final_plan_pair(self):
        row, proofs, receipt = self.completed_fixture()
        final_id = receipt['execution']
        original = self.clone(proofs[final_id][0])
        for variant in ('plan', 'pair', 'source'):
            altered = self.clone(original)
            item, scope, request, source = proofs[final_id]
            if variant == 'plan':
                altered['events'] = []
            elif variant == 'pair':
                altered['checks'] = altered['checks'][:1]
            else:
                source = '9' * 64
            proofs[final_id] = (altered, scope, request, source)
            with self.subTest(variant=variant), self.historical_context(proofs) as checks:
                with self.assertRaises(graph.GraphError):
                    execution.ordered_selection(self.directory)
                checks.assert_not_called()
            proofs[final_id] = (original, scope, request, self.binding)
        with self.historical_context(proofs) as checks:
            checks.side_effect = graph.GraphError('synthetic actual final check artifact changed')
            with self.assertRaisesRegex(graph.GraphError, 'artifact changed'):
                execution.ordered_selection(self.directory)

    def test_finished_history_refuses_changed_stage_scope_and_lost_origin_proof(self):
        row, proofs, _ = self.completed_fixture()
        middle = row['decoded_progress']['completed'][1]['scope']
        with self.connect() as db:
            raw = db.execute('SELECT request FROM graph_scopes WHERE id=?', (middle,)).fetchone()[0]
            value = graph.strict_json(raw)
            value['proposal']['ordered_setup']['stage_sha256'] = '9' * 64
            changed = json.dumps(value, sort_keys=True)
            db.execute('UPDATE graph_scopes SET request=?,request_sha=? WHERE id=?',
                       (changed, hashlib.sha256(changed.encode()).hexdigest(), middle))
        with self.historical_context(proofs), self.assertRaisesRegex(graph.GraphError, 'proposal authority changed'):
            execution.ordered_selection(self.directory)
        with self.historical_context(proofs), patch.object(execution, '_ordered_origin', side_effect=graph.GraphError('synthetic origin proof missing')):
            with self.assertRaisesRegex(graph.GraphError, 'origin proof missing'):
                execution.ordered_selection(self.directory)

    def test_advance_retains_exact_closed_stage_once_without_intermediate_checks(self):
        row = self.retain()
        request = self.scope_request(row)
        source = self.binding
        closure = json.dumps({'application': {'state': 'MATCHES_PROPOSAL'}})
        scope = {'id': request['id'], 'request_sha': 'a' * 64, 'response_sha': 'b' * 64,
                 'closure_sha': hashlib.sha256(closure.encode()).hexdigest(), 'closure': closure}
        execution_id = str(uuid.UUID(int=600))
        proof = ({'base': {'id': execution_id}}, scope, request, source)
        with self.worker_context(request) as (_, _, snapshot, _, _), \
                patch.object(runtime, 'lease', return_value=nullcontext()), \
                patch.object(handoffs, 'assert_no_processes', return_value=None), \
                patch.object(execution, '_ordered_closed_execution', return_value=proof), \
                patch.object(runtime, 'execute', side_effect=AssertionError('advance cannot start an intermediate check')), \
                patch.object(runtime, 'execute_locked', side_effect=AssertionError('advance cannot start an intermediate check')):
            snapshot.return_value = execution._ordered_expected(self.request, 1)
            result = execution.ordered_advance(self.directory, self.txid, self.request['owner'], self.handoff_id, 4, execution_id)
            self.assertEqual(result['state'], 'ORDERED_SETUP_NEXT_STAGE')
            self.assertEqual(result['completed'], 1)
            self.assertFalse(result['completion_authority'])
            with self.connect() as db:
                self.assertEqual(execution._ordered_row(db)['decoded_progress']['completed'][0]['execution'], execution_id)
            with self.assertRaisesRegex(graph.GraphError, 'proposal authority changed'):
                execution.ordered_advance(self.directory, self.txid, self.request['owner'], self.handoff_id, 4, execution_id)

    def test_closed_stage_replay_refuses_partial_failed_or_unquiescent_publication(self):
        scope = {'closure': json.dumps({'application': {'state': 'MATCHES_PROPOSAL'}})}
        item = {'base': {'purpose': 'IMPLEMENTATION', 'checks': list(execution.PLAN)},
                'dispatches': [{'group': None}],
                'events': [{'kind': 'OBSERVED', 'data': {'conformance': {'state': 'MATCHES_PROPOSAL'},
                                                        'graph_error': None, 'source': self.binding}},
                           {'kind': 'EXIT', 'data': {'exit_code': 0, 'quiescent': True}}]}
        key = str(uuid.UUID(int=601))
        with patch.object(runtime, 'connect', side_effect=self.connect), \
                patch.object(execution, 'get', return_value=item), \
                patch.object(execution, 'scope_record', return_value=(scope, {'proposal': {}})), \
                patch.object(execution, 'validate_logs', return_value=None), \
                patch.object(runtime, 'group_alive', return_value=False):
            self.assertEqual(execution._ordered_closed_execution(self.directory, key)[3], self.binding)
            for variant in ('partial', 'rejected', 'failed', 'unquiescent', 'unknown', 'unclosed'):
                changed, changed_scope = self.clone(item), self.clone(scope)
                if variant == 'partial':
                    changed['events'][0]['data']['conformance']['state'] = 'PARTIALLY_APPLIED'
                elif variant == 'rejected':
                    changed_scope['closure'] = json.dumps({'application': {'state': 'NOT_APPLIED'}})
                elif variant == 'failed':
                    changed['events'][1]['data']['exit_code'] = 1
                elif variant == 'unquiescent':
                    changed['events'][1]['data']['quiescent'] = False
                elif variant == 'unknown':
                    changed['events'] = changed['events'][:1]
                else:
                    changed_scope['closure'] = None
                with self.subTest(variant=variant), patch.object(execution, 'get', return_value=changed), \
                        patch.object(execution, 'scope_record', return_value=(changed_scope, {'proposal': {}})), \
                        self.assertRaises(graph.GraphError):
                    execution._ordered_closed_execution(self.directory, key)

    def test_finish_requires_complete_current_joined_pair_and_exact_terminal_workspace(self):
        row, proofs, receipt = self.completed_fixture(finished=False)
        item, scope, request, _ = proofs[receipt['execution']]
        plan = {'source': self.binding, 'epoch': self.request['epoch'], 'closure_sha': scope['closure_sha']}
        attempts = [{'id': key, 'task': task, 'state': 'PASSED', 'binding': self.binding}
                    for task, key in receipt['checks'].items()]
        with self.worker_context(request) as (active, _, snapshot, binding, _), \
                patch.object(runtime, 'lease', return_value=nullcontext()), \
                patch.object(handoffs, 'assert_no_processes', return_value=None), \
                patch.object(execution, 'check_context', return_value=(item, plan)) as context, \
                patch.object(runtime, 'rows', return_value=attempts) as rows, \
                patch.object(runtime, 'admitted', side_effect=lambda directory, attempt, source:
                             attempt is not None and attempt['state'] == 'PASSED' and attempt['binding'] == source), \
                patch.object(execution, 'get', return_value=item):
            active.update(seq=6, node=execution.ORDERED_TASKS[-1])
            final = execution._ordered_expected(self.request, 3)
            snapshot.return_value = final
            for variant in ('missing', 'failed', 'nonjoined', 'wrong_source', 'workspace', 'terminal_workspace'):
                rows.return_value = self.clone(attempts)
                binding.return_value = self.binding
                snapshot.side_effect = None
                snapshot.return_value = self.clone(final)
                if variant == 'missing':
                    rows.return_value = rows.return_value[:1]
                elif variant == 'failed':
                    rows.return_value[0]['state'] = 'FAILED'
                elif variant == 'nonjoined':
                    rows.return_value[0]['binding'] = '9' * 64
                elif variant == 'wrong_source':
                    binding.return_value = '9' * 64
                elif variant == 'workspace':
                    snapshot.return_value['files'][self.outside]['sha256'] = '9' * 64
                else:
                    changed = self.clone(final)
                    changed['git']['stage_sha256'] = '9' * 64
                    snapshot.side_effect = [self.clone(final), changed]
                with self.subTest(variant=variant), self.assertRaises(graph.GraphError):
                    execution.ordered_finish(self.directory, self.txid, self.request['owner'], self.handoff_id, 6)
                with self.connect() as db:
                    self.assertIsNone(execution._ordered_row(db)['decoded_progress']['finished'])
            rows.return_value = attempts
            binding.return_value = self.binding
            snapshot.side_effect = None
            snapshot.return_value = final
            result = execution.ordered_finish(self.directory, self.txid, self.request['owner'], self.handoff_id, 6)
            self.assertEqual(result['state'], 'ORDERED_SETUP_VERIFIED')
            self.assertFalse(result['completion_authority'])
            with self.connect() as db:
                self.assertEqual(execution._ordered_row(db)['decoded_progress']['finished']['checks'], receipt['checks'])

    def test_finish_cannot_skip_remaining_stage(self):
        row = self.retain()
        request = self.scope_request(row)
        with self.worker_context(request), patch.object(runtime, 'lease', return_value=nullcontext()), \
                patch.object(handoffs, 'assert_no_processes', return_value=None), \
                patch.object(execution, 'check_context', side_effect=AssertionError('incomplete stage cannot request final checks')):
            with self.assertRaisesRegex(graph.GraphError, 'every closed stage'):
                execution.ordered_finish(self.directory, self.txid, self.request['owner'], self.handoff_id, 4)

    def test_primary_terminal_fence_rejects_source_drift_after_ordered_selection(self):
        row = self.retain()
        request = self.scope_request(row)
        current = [self.binding]
        actual_ordered_selection = execution.ordered_selection

        def select_then_mutate(*args, **kwargs):
            result = actual_ordered_selection(*args, **kwargs)
            current[0] = '9' * 64
            return result

        with self.worker_context(request) as (_, _, _, binding, _), \
                patch.object(runtime, 'rows', return_value=[]), \
                patch.object(execution, 'ordered_selection', side_effect=select_then_mutate), \
                patch.object(controller, 'control_snapshot', return_value={'synthetic': 'stable SQL controls'}):
            binding.side_effect = lambda *_args, **_kwargs: current[0]
            with self.assertRaisesRegex(graph.GraphError, 'source changed during primary work selection'):
                controller.next_work(self.directory, include_scope=False, include_bridge=False,
                                     include_lifecycle=False, include_capture=False)


# One source-authored fresh-process regression; append before unittest.main.
class OrderedSetupFreshObserverTests(unittest.TestCase):
    def test_published_projection_self_update_uses_same_execution_fresh_source(self):
        """Actual Git/SQLite/group/lease/observer; graph and accepted history are synthetic."""
        import importlib.util
        from contextlib import contextmanager
        temporary = tempfile.TemporaryDirectory(prefix='ordered-self-update-')
        self.addCleanup(temporary.cleanup)
        home = Path(temporary.name).resolve()
        root, evidence = home / 'repository', home / 'evidence'
        root.mkdir()
        evidence.mkdir(mode=0o700)
        projection = Path(execution.__file__).resolve().parents[2]
        program = root / 'scripts/masterpiece/graph_execution.py'
        program.parent.mkdir(parents=True)
        program.write_bytes(Path(execution.__file__).read_bytes())
        program.chmod(0o644)
        old_reader = (
            "import json\nEXPECTED = ['GRAPH-SETUP']\n"
            "def build(root):\n"
            "    value = json.loads((root / 'declaration.json').read_text())\n"
            "    if value['requires'] != EXPECTED:\n"
            "        raise ValueError('cached reader rejects changed core requires')\n"
            "    return {'kind': 'synthetic graph', 'requires': value['requires']}\n"
        ).encode()
        new_reader = old_reader.replace(b"EXPECTED = ['GRAPH-SETUP']", b"EXPECTED = ['GRAPH-TOOL-PARITY']")
        originals = {'fixture_reader.py': old_reader,
                     'declaration.json': b'{"requires":["GRAPH-SETUP"]}\n',
                     'outside.txt': b'preserve unrelated content\n'}
        for name, raw in originals.items():
            (root / name).write_bytes(raw)
            (root / name).chmod(0o644)
        workspace.git(root, 'init', '-q', '--template=')
        workspace.git(root, 'add', '--', 'scripts/masterpiece/graph_execution.py', *originals)
        workspace.git(root, '-c', 'user.name=Private fixture', '-c', 'user.email=fixture@example.invalid',
                      '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'Disposable self-update fixture')
        baseline = workspace.snapshot(root)
        changes = {'fixture_reader.py': new_reader,
                   'declaration.json': b'{"requires":["GRAPH-TOOL-PARITY"]}\n'}
        capsule = workspace.propose(baseline, sorted(changes), changes)
        key, dispatch, handoff, scope_id = (str(uuid.UUID(int=i)) for i in (710, 711, 712, 713))
        run = evidence / dispatch
        run.mkdir(mode=0o700)
        request = {'proposal': {'baseline': baseline, 'capsule': capsule,
                               'ordered_setup': {'synthetic': 'independently accepted stage'}},
                   'authority_witness': 'a' * 64}
        record = {'base': {'id': key, 'scope': scope_id, 'task': 'GRAPH-TASKS', 'owner': 'fixture-owner',
                           'handoff': handoff, 'seq': 0, 'head': 'b' * 64},
                  'head': 'c' * 64, 'seq': 0, 'dispatches': [], 'events': [], 'checks': []}
        row = {'id': scope_id, 'closure': None}
        database = evidence / 'fixture.sqlite3'
        with sqlite3.connect(database) as db:
            db.execute('CREATE TABLE fixture_state (name TEXT PRIMARY KEY, value TEXT NOT NULL)')
            db.execute(execution.SCHEMA['graph_execution_events'])
            for name, value in {'record': record, 'request': request, 'scope': row,
                                'historical': {'kind': 'synthetic graph', 'requires': ['GRAPH-SETUP']}}.items():
                db.execute('INSERT INTO fixture_state VALUES (?,?)', (name, json.dumps(value, sort_keys=True)))
        database.chmod(0o600)
        helper = evidence / 'observer-fixture.py'
        # The fixed production command helper is the sole launch seam. Both
        # driver and observer import the exact copied production execution file;
        # only retained scope/graph facts below are synthetic. No toolchain scan.
        helper_source = r'''import base64,contextlib,hashlib,importlib.util,json,os,sqlite3,sys
from pathlib import Path
projection,root,directory=map(Path,sys.argv[2:5])
sys.path.insert(0,str(projection))
import scripts.masterpiece
scripts.masterpiece.__path__=[str(root/'scripts/masterpiece'),*scripts.masterpiece.__path__]
from scripts.masterpiece import graph_execution as e
from scripts.masterpiece import engineering_graph as g
from scripts.masterpiece import engineering_graph_runtime as r
from scripts.masterpiece import graph_workspace as w
assert Path(e.__file__).resolve()==root/'scripts/masterpiece/graph_execution.py'
g.ROOT=root
r.ROOT=root
database=directory/'fixture.sqlite3'
@contextlib.contextmanager
def connect(*args,**kwargs):
    db=sqlite3.connect(database)
    db.row_factory=sqlite3.Row
    try:
        if not kwargs.get('writable',False): db.execute('BEGIN')
        with db: yield db
    finally: db.close()
def read(db,name): return json.loads(db.execute('SELECT value FROM fixture_state WHERE name=?',(name,)).fetchone()[0])
def save(db,name,value): db.execute('UPDATE fixture_state SET value=? WHERE name=?',(json.dumps(value,sort_keys=True),name))
r.connect=connect
e.get=lambda db,key:read(db,'record')
e.scope_record=lambda db,base:(read(db,'scope'),read(db,'request'))
e.scopes.witness=lambda db:read(db,'request')['authority_witness']
def active(db):
    base=read(db,'record')['base']
    return {'id':base['handoff'],'owner':base['owner'],'seq':base['seq'],'head_sha':base['head']}
e.handoffs.current_record=active
e.repairs.historical_graph=lambda db,row:read(db,'historical')
r.binding=g.digest
r.inverse_binding=g.digest
spec=importlib.util.spec_from_file_location('fixture_cached_reader',root/'fixture_reader.py')
reader=importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
g.build=lambda:reader.build(root)
key,dispatch=sys.argv[5:7]
if sys.argv[1]=='observe':
    descriptors=tuple(int(x) for x in sys.argv[7].split(','))
    head,program_sha=sys.argv[8:10]
    result=e.observe_published(directory,key,dispatch,descriptors,head,program_sha)
    print(json.dumps(result,sort_keys=True,separators=(',',':')))
else:
    assert os.getpid()==os.getpgrp()
    with connect() as db: request=read(db,'request')
    assert reader.build(root)['requires']==['GRAPH-SETUP']
    with r.lease(directory,create=True) as lease:
        for index,change in enumerate(request['proposal']['capsule']['changes']):
            target=root/change['path']
            assert w.identity(target)==change['before']
            staged=directory/f'after-{index}.stage'
            staged.write_bytes(base64.b64decode(change['after_base64']))
            staged.chmod(change['after']['mode'])
            assert w.identity(staged)==change['after']
            os.replace(staged,target)
        with connect() as db:
            record=read(db,'record')
            record['dispatches']=[{'id':dispatch,'group':os.getpid(),'open':True,'exited':False,
                                  'intent':None,'published':len(request['proposal']['capsule']['changes']),'sealed':False}]
            record['events']=[{'kind':'PUBLISHED','data':{'dispatch':dispatch,'index':index}}
                              for index in range(len(request['proposal']['capsule']['changes']))]
            save(db,'record',record)
        stale=e.observation(directory,record)
        assert stale['conformance']['state']=='MATCHES_PROPOSAL'
        assert stale['graph_error']=='cached reader rejects changed core requires'
        with connect() as db:
            record=read(db,'record')
            record['events'].append({'kind':'OBSERVED','data':stale})
            save(db,'record',record)
        class History:
            head=record['head']
            def event(self,directory,kind,data):
                assert kind=='SOURCE_REPLAY' and set(data)==e.EVENT_FIELDS[kind]
                with connect() as db:
                    item=read(db,'record')
                    item['events'].append({'kind':kind,'data':data})
                    item['head']=g.digest({'previous':self.head,'kind':kind,'data':data})
                    item['seq']+=1
                    save(db,'record',item)
                    self.head=item['head']
        def command(directory,key,dispatch,descriptors,head,program_sha):
            return [sys.executable,'-I','-B',str(Path(__file__).resolve()),'observe',str(projection),str(root),
                    str(directory),key,dispatch,','.join(map(str,descriptors)),head,program_sha]
        e.published_observer_command=command
        e._run_published_observer(directory,key,dispatch,(lease,),History(),root)
        # Fresh import must not magically change this original process's cache.
        again=e.observation(directory,record)
        assert again['graph_error']==stale['graph_error']
        with connect() as db: final=read(db,'record')
        fresh=final['events'][-1]['data']['observation']
        assert fresh['graph_error'] is None
        assert fresh['source']==g.digest({'kind':'synthetic graph','requires':['GRAPH-TOOL-PARITY']})
        summary={'driver_pid':os.getpid(),'driver_group':os.getpgrp(),'stale':stale,'fresh':fresh,
                 'program_sha256':e._published_program(root),'capsule_sha256':g.digest(request['proposal']['capsule'])}
        summary_path=directory/'driver-summary.json'
        with os.fdopen(os.open(summary_path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'w') as stream:
            json.dump(summary,stream,sort_keys=True)
    print('owned fresh publication observation retained')
'''
        helper.write_text(helper_source)
        helper.chmod(0o600)
        command = [sys.executable, '-I', '-B', str(helper), 'driver', str(projection), str(root),
                   str(evidence), key, dispatch]
        environment = {'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'LANG': 'C', 'LC_ALL': 'C',
                       'PYTHONDONTWRITEBYTECODE': '1'}
        stdout_path, stderr_path = run / 'output.log', evidence / 'driver.stderr'
        with os.fdopen(os.open(stdout_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as stdout, \
                os.fdopen(os.open(stderr_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as stderr:
            result = subprocess.run(command, cwd=root, env=environment, stdout=stdout, stderr=stderr,
                                    start_new_session=True, timeout=None, check=False)
        self.assertEqual(result.returncode, 0, stderr_path.read_text() + '\n' + (run / 'source-replay.stderr').read_text()
                         if (run / 'source-replay.stderr').exists() else stderr_path.read_text())
        summary = json.loads((evidence / 'driver-summary.json').read_text())
        self.assertEqual(summary['driver_pid'], summary['driver_group'])
        self.assertFalse(runtime.group_alive(summary['driver_group']))
        self.assertEqual(summary['stale']['graph_error'], 'cached reader rejects changed core requires')
        self.assertIsNone(summary['fresh']['graph_error'])
        self.assertEqual(summary['fresh']['conformance']['state'], 'MATCHES_PROPOSAL')
        self.assertEqual(summary['capsule_sha256'], graph.digest(capsule))
        self.assertEqual(summary['program_sha256'], hashlib.sha256(program.read_bytes()).hexdigest())
        self.assertEqual(workspace.compare(baseline, capsule, workspace.snapshot(root))['state'], 'MATCHES_PROPOSAL')
        self.assertEqual((root / 'outside.txt').read_bytes(), originals['outside.txt'])

        @contextmanager
        def retained_connection(*_args, **_kwargs):
            db = sqlite3.connect(database)
            db.row_factory = sqlite3.Row
            try:
                if not _kwargs.get('writable', False):
                    db.execute('BEGIN')
                with db:
                    yield db
            finally:
                db.close()

        def read(db, name):
            return json.loads(db.execute('SELECT value FROM fixture_state WHERE name=?', (name,)).fetchone()[0])

        # Synthetic terminal authority is attached only after the actual owned
        # driver and observer have exited; raw output log and group liveness are real.
        with retained_connection() as db:
            retained = read(db, 'record')
            retained['dispatches'][0].update(open=False, exited=True, sealed=True)
            retained['events'].extend([
                {'kind': 'EXIT', 'data': {'dispatch': dispatch, 'exit_code': 0, 'quiescent': True}},
                {'kind': 'SEALED', 'data': {'dispatch': dispatch,
                    'log': {key: workspace.identity(stdout_path)[key] for key in ('size', 'sha256')}}},
            ])
            db.execute('UPDATE fixture_state SET value=? WHERE name=?', (json.dumps(retained, sort_keys=True), 'record'))
        module_spec = importlib.util.spec_from_file_location('_ordered_exact_execution_fixture', program)
        installed = importlib.util.module_from_spec(module_spec)
        module_spec.loader.exec_module(installed)
        with patch.object(runtime, 'connect', side_effect=retained_connection), \
                patch.object(installed, 'get', side_effect=lambda db, identifier: read(db, 'record')), \
                patch.object(installed, 'scope_record', side_effect=lambda db, base: (read(db, 'scope'), read(db, 'request'))), \
                patch.object(graph, 'build', side_effect=AssertionError('terminal result must use retained fresh proof, not cached builder')):
            observed = installed._published_result(evidence, key)
            self.assertEqual(observed['executions'][0]['source'], summary['fresh']['source'])
            self.assertEqual(observed['executions'][0]['state'], 'MATCHES_PROPOSAL')
            self.assertFalse(observed['executions'][0]['completion_authority'])
            raw_path = run / 'source-replay.json'
            raw = raw_path.read_bytes()
            try:
                raw_path.write_bytes(raw + b' ')
                with self.assertRaisesRegex(graph.GraphError, 'replay bytes changed'):
                    installed._published_result(evidence, key)
            finally:
                raw_path.write_bytes(raw)


# Private source-authored appendix; append before unittest.main.
# These are disposable SQLite/lease/handoff/selector regressions, not canonical receipts.
class OrderedSetupCorrectionSelectionTests(unittest.TestCase):
    setUp = OrderedSetupContinuationTests.setUp
    clone = staticmethod(OrderedSetupContinuationTests.clone)
    encode = staticmethod(OrderedSetupContinuationTests.encode)
    normalize = OrderedSetupContinuationTests.normalize
    response = OrderedSetupContinuationTests.response
    connect = OrderedSetupContinuationTests.connect
    retain = OrderedSetupContinuationTests.retain

    @_ordered_contextmanager
    def selected_context(self):
        self.nodes['GRAPH-SETUP'] = {'id': 'GRAPH-SETUP', 'payload': {}}
        self.retain(bound=False)
        lock = self.directory / 'execution.lock'
        with os.fdopen(os.open(lock, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb'):
            pass
        with _OrderedExitStack() as stack:
            stack.enter_context(patch.object(runtime, 'connect', side_effect=self.connect))
            stack.enter_context(patch.object(runtime, 'ROOT', self.root))
            stack.enter_context(patch.object(graph, 'ROOT', self.root))
            stack.enter_context(patch.object(graph, 'build', return_value=self.graph_value))
            stack.enter_context(patch.object(graph, 'validate', return_value=(self.nodes, {}, {})))
            stack.enter_context(patch.object(runtime, 'binding', return_value=self.binding))
            stack.enter_context(patch.object(workspace, 'snapshot', side_effect=lambda *_a, **_k: self.clone(self.baseline)))
            stack.enter_context(patch.object(runtime, 'storage_growth', return_value=None))
            # Only historical origin/check proof and current source projection are
            # synthetic. The rows/review, lease, primary controller and real
            # handoff event/CAS path remain unpatched.
            stack.enter_context(patch.object(execution, '_ordered_replay',
                side_effect=lambda _directory, row, **_kwargs: (row['decoded_request'], row['decoded_progress'])))
            alive = stack.enter_context(patch.object(runtime, 'group_alive', return_value=False))
            with self.connect() as db:
                db.execute('CREATE TABLE attempts (id TEXT PRIMARY KEY, task TEXT NOT NULL, binding TEXT NOT NULL, state TEXT NOT NULL, exit_code INTEGER, report_sha TEXT, log_sha TEXT, process_group INTEGER)')
                self.old_ids = [str(uuid.UUID(int=901)), str(uuid.UUID(int=902))]
                self.latest_ids = [str(uuid.UUID(int=903)), str(uuid.UUID(int=904))]
                db.executemany('INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?)', [
                    (self.old_ids[0], 'GRAPH-RUNTIME', 'a' * 64, 'RUNNING', None, None, None, 49001),
                    (self.old_ids[1], 'GRAPH-RUNTIME', 'b' * 64, 'RUNNING', None, None, None, 49002),
                    (self.latest_ids[0], 'GRAPH-PROJECTION', self.binding, 'PASSED', 0, '5' * 64, '6' * 64, 49003),
                    (self.latest_ids[1], 'GRAPH-RUNTIME', self.binding, 'PASSED', 0, '7' * 64, '8' * 64, 49004)])
                # These later PASS rows are fixture inputs to the synthetic
                # origin proof above. They do not claim checks were executed.
                handoffs.create_tables(db)
                selected = {'action': 'REVIEW_OR_DECOMPOSE', 'node': execution.ORDERED_TASKS[0],
                            'graph_sha256': self.request['graph_sha256'], 'source_binding': self.binding}
                base = {'id': self.handoff_id, 'owner': self.request['owner'],
                        'selection': selected, 'graph': self.graph_value,
                        'source_binding': self.binding, 'write_scope': []}
                raw = handoffs.snapshot_record_json(base)
                digest = graph.digest(base)
                db.execute('INSERT INTO graph_handoffs VALUES (?,?,?,?,?)',
                           (self.handoff_id, raw, digest, 0, digest))
                db.execute('UPDATE graph_handoff_cursor SET handoff=? WHERE singleton=1', (self.handoff_id,))
                active = handoffs.current_record(db)
                handoffs.write_event(db, active, 'CHECKPOINT',
                    {'summary': 'Synthetic accepted origin retained.', 'next_action': 'Bind exact reviewed stage zero.', 'findings': []})
            before = self.retained_state()
            try:
                yield alive, before
            finally:
                self.assertIsNone(execution._ORDERED_CAPABILITY.get())

    def retained_state(self):
        with self.connect() as db:
            row = execution._ordered_row(db)
            active = handoffs.current_record(db)
            attempts = [dict(item) for item in db.execute('SELECT * FROM attempts ORDER BY rowid')]
            return {'attempts': attempts, 'request': row['request'], 'request_sha': row['request_sha'],
                    'response': row['response'], 'response_sha': row['response_sha'],
                    'progress': row['decoded_progress'], 'handoff': active}

    def bind(self):
        return execution.ordered_bind(self.directory, self.txid, self.request['owner'], self.handoff_id, 1)

    def test_real_bind_ignores_only_superseded_dead_running_attempts(self):
        with self.selected_context() as (_, before):
            selected = controller.next_work(self.directory)
            self.assertEqual(selected['action'], 'PREPARE_ORDERED_SETUP_STAGE')
            self.assertFalse(selected['implementation_authority'])
            result = self.bind()
            after = self.retained_state()
            self.assertEqual((result['state'], result['ordinal'], result['seq']),
                             ('ORDERED_SETUP_STAGE_BOUND', 0, 2))
            self.assertEqual((after['handoff']['id'], after['handoff']['owner'], after['handoff']['seq']),
                             (self.handoff_id, self.request['owner'], 2))
            self.assertEqual(after['handoff']['source_binding'], self.binding)
            self.assertEqual(after['progress']['bindings'][0]['seq'], 2)
            self.assertEqual(after['progress']['completed'], [])
            self.assertIsNone(after['progress']['finished'])
            for key in ('attempts', 'request', 'request_sha', 'response', 'response_sha'):
                self.assertEqual(after[key], before[key])
            for item in after['attempts'][:2]:
                self.assertEqual(item['state'], 'RUNNING')
                self.assertIsNone(item['exit_code'])
                self.assertIsNone(item['report_sha'])
                self.assertIsNone(item['log_sha'])
            with self.connect() as db:
                events = list(db.execute('SELECT kind FROM graph_handoff_events ORDER BY seq'))
            self.assertEqual([event['kind'] for event in events], ['CHECKPOINT', 'REBOUND'])
            self.assertFalse(result['completion_authority'])
            self.assertEqual((self.root / self.shared).read_bytes(), b'stage zero\n')
            self.assertEqual((self.root / self.outside).read_bytes(), b'keep product bytes\n')

    def test_latest_dead_running_attempt_still_blocks_real_bind(self):
        with self.selected_context():
            newest = str(uuid.UUID(int=905))
            with self.connect() as db:
                db.execute('INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?)',
                    (newest, 'GRAPH-RUNTIME', self.binding, 'RUNNING', None, None, None, 49005))
            before = self.retained_state()
            selected = controller.next_work(self.directory)
            self.assertEqual(selected['action'], 'OBSERVE_EXISTING_EXECUTION')
            self.assertEqual(selected['attempts'], [newest])
            self.assertFalse(selected['implementation_authority'])
            with self.assertRaisesRegex(graph.GraphError, 'current prerequisites do not admit handoff rebinding'):
                self.bind()
            self.assertEqual(self.retained_state(), before)

    def test_any_live_old_or_latest_group_still_blocks_real_bind(self):
        with self.selected_context() as (alive, before):
            for group, expected in ((49001, self.old_ids[0]), (49004, self.latest_ids[1])):
                with self.subTest(group=group):
                    alive.side_effect = lambda value, live=group: value == live
                    selected = controller.next_work(self.directory)
                    self.assertEqual(selected['action'], 'OBSERVE_EXISTING_EXECUTION')
                    self.assertEqual(selected['attempts'], [expected])
                    with self.assertRaisesRegex(graph.GraphError, 'retained worker descendants'):
                        self.bind()
                    self.assertEqual(self.retained_state(), before)


# Private source-authored correction journal/producer fixtures.
class OrderedSetupCorrectionJournalTests(unittest.TestCase):
    setUp = OrderedSetupContinuationTests.setUp
    clone = staticmethod(OrderedSetupContinuationTests.clone)
    encode = staticmethod(OrderedSetupContinuationTests.encode)
    normalize = OrderedSetupContinuationTests.normalize
    response = OrderedSetupContinuationTests.response
    connect = OrderedSetupContinuationTests.connect
    retain = OrderedSetupContinuationTests.retain
    selected_context = OrderedSetupCorrectionSelectionTests.selected_context
    retained_state = OrderedSetupCorrectionSelectionTests.retained_state

    @_ordered_contextmanager
    def fixture(self):
        for name in sorted(execution.CORRECTION_PATHS):
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            if not path.exists():
                path.write_bytes(('original ' + name + '\n').encode())
                path.chmod(0o644)
            self.baseline['files'][name] = workspace.identity(path)
        self.nodes['GRAPH-TASKS']['payload']['write_paths'] = sorted(execution.CORRECTION_PATHS)
        self.request['baseline'] = self.clone(self.baseline)
        self.request['stages'] = self.normalize()
        self.request_raw = json.dumps(self.request, sort_keys=True)
        self.request_sha = hashlib.sha256(self.request_raw.encode()).hexdigest()
        self.new_source = '9' * 64
        self.git_state = self.clone(self.baseline['git'])
        self.ignore_state = self.clone(self.baseline['ignore_inputs'])
        self.after = {name: ('corrected ' + name + '\n').encode() for name in execution.CORRECTION_PATHS}
        self.observer_error = None
        with self.selected_context() as (alive, before), _OrderedExitStack() as stack:
            stack.enter_context(patch.object(workspace, 'snapshot', side_effect=self.snapshot))
            stack.enter_context(patch.object(workspace, 'ignored', return_value=False))
            stack.enter_context(patch.object(scopes, 'witness', return_value=self.witness))
            source = stack.enter_context(patch.object(runtime, 'binding', side_effect=self.source))
            observer = stack.enter_context(patch.object(execution, '_correction_observe_fresh', side_effect=self.observe))
            yield alive, before, source, observer

    def snapshot(self, *_args, **_kwargs):
        # Full file identities/publication are real; this small fixture's Git
        # and original graph/check authority are explicit synthetic witnesses.
        files = {str(path.relative_to(self.root)): workspace.identity(path)
                 for path in self.root.rglob('*') if path.is_file()}
        return {**self.clone(self.baseline), 'files': files,
                'git': self.clone(self.git_state), 'ignore_inputs': self.clone(self.ignore_state)}

    def source(self, *_args, **_kwargs):
        return self.new_source if all((self.root / name).read_bytes() == raw for name, raw in self.after.items()) else self.binding

    def input(self):
        with self.connect() as db:
            original = execution._ordered_original_row(db)
        return {'transaction': self.txid, 'original_request_sha256': original['request_sha'],
                'original_review_sha256': original['response_sha'],
                'producer_sha256': 'f' * 64,
                'changes': [{'path': name, 'after_base64': self.encode(raw)} for name, raw in sorted(self.after.items())],
                'stages': [{'task': stage['task'], 'changes': [
                    {'path': item['path'], 'after_base64': item['after_base64']} for item in stage['changes']]}
                    for stage in original['decoded_request']['stages']]}

    def prepare(self, data=None, **identity):
        return execution.correction_prepare(self.directory, identity.get('owner', self.request['owner']),
            identity.get('reviewer', 'correction-independent-reviewer'), identity.get('handoff', self.handoff_id),
            identity.get('seq', 1), self.input() if data is None else data)

    def review(self, prepared, *, decision='ACCEPT'):
        request = prepared['request']
        return {'request_id': request['id'], 'request_sha256': prepared['request_sha256'],
                'reviewer': request['reviewer'], 'decision': decision,
                'changes': [{'path': item['path'], 'before': scopes.policy.image_digest(item['before']),
                    'after': scopes.policy.image_digest(item['after']),
                    'preservation': 'PRESERVED' if item['dirty_preservation_review_required'] else 'NOT_APPLICABLE',
                    'reason': 'Synthetic independent exact-byte and dirty-preservation review.'}
                    for item in request['capsule']['changes']],
                'stages': [{'ordinal': stage['ordinal'], 'task': stage['task'], 'stage_sha256': graph.digest(stage),
                    'preservation': 'Original stage membership and outside data retained.',
                    'ordering': 'Exact chained original stage order retained.',
                    'falsifier': 'A changed stage identity must refuse.'} for stage in request['stages']],
                'findings': [] if decision == 'ACCEPT' else ['Synthetic rejection.'],
                'limitations': [], 'exclusions': list(execution.ORDERED_EXCLUSIONS)}

    def write_review(self, prepared, response=None, *, name='correction-review.json'):
        path = self.directory / name
        raw = json.dumps(self.review(prepared) if response is None else response, sort_keys=True).encode()
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as stream:
            stream.write(raw)
        return path, hashlib.sha256(raw).hexdigest()

    def apply(self, prepared, review, *, reconcile=False):
        path, sha = review
        return execution.correction_apply(self.directory, prepared['request']['id'],
            prepared['request_sha256'], sha, path, reconcile=reconcile)

    def record(self):
        with self.connect() as db:
            return execution._correction_record(db)

    def observe(self, directory, record, lease):
        # No subprocess is fabricated as real: this explicit observer seam emits
        # a typed synthetic observation; producer SQL/files/lease remain actual.
        if self.observer_error is not None:
            raise self.observer_error
        os.fstat(lease)
        dispatch = str(uuid.uuid4())
        names = ['ordered-correction-' + dispatch + '.json', 'ordered-correction-' + dispatch + '.stderr']
        program = next(item['after']['sha256'] for item in record['decoded_request']['capsule']['changes']
                       if item['path'] == 'scripts/masterpiece/graph_execution.py')
        record = execution._correction_append(directory, record, 'OBSERVER',
            {'dispatch': dispatch, 'pid': 49009, 'birth': 'synthetic observer birth',
             'program_sha256': program, 'outputs': names})
        report = execution.correction_status(directory)
        output = json.dumps(report, sort_keys=True)
        for name, raw in zip(names, (output.encode(), b'')):
            with os.fdopen(os.open(directory / name, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as stream:
                stream.write(raw)
        return record, report, {'argv': ['explicit-synthetic-observer'], 'program_sha256': program,
            'exit_code': 0, 'quiescent': True, 'stdout': output, 'stderr': '',
            'stdout_sha256': hashlib.sha256(output.encode()).hexdigest(),
            'stderr_sha256': hashlib.sha256(b'').hexdigest()}

    def assert_original_preserved(self, before):
        after = self.retained_state()
        for key in ('attempts', 'request', 'request_sha', 'response', 'response_sha', 'progress', 'handoff'):
            self.assertEqual(after[key], before[key], key)
        self.assertEqual((self.root / self.outside).read_bytes(), b'keep product bytes\n')
        self.assertEqual(self.snapshot()['git'], self.baseline['git'])
        self.assertEqual(self.snapshot()['ignore_inputs'], self.baseline['ignore_inputs'])

    def interrupt_after_intent(self, prepared, review, *, after_replace=False):
        original = execution._correction_append
        def append(directory, record, kind, data):
            if after_replace and kind == 'PUBLISHED' and data['index'] == 0:
                raise OSError('fixture crash after replace before PUBLISHED')
            result = original(directory, record, kind, data)
            if not after_replace and kind == 'INTENT' and data['index'] == 0:
                raise OSError('fixture crash after durable INTENT')
            return result
        with patch.object(execution, '_correction_append', side_effect=append):
            with self.assertRaisesRegex(OSError, 'fixture crash'):
                self.apply(prepared, review)
        self.assertEqual((self.record()['cursor'], self.record()['intent']), (0, 0))

    def test_actual_prepare_review_publication_and_effective_plan_preserve_originals(self):
        with self.fixture() as (_, before, _, observer):
            # The bootstrap keeps its real OS lease across the review wait.
            # Only the exact correction session may reuse that descriptor.
            with execution.correction_session(self.directory):
                prepared = self.prepare()
                self.assertEqual(prepared['state'], 'ORDERED_CORRECTION_REVIEW_PENDING')
                original_request = self.record()['request']
                review = self.write_review(prepared)
                with self.assertRaisesRegex(graph.GraphError, 'another graph execution holds the lease'):
                    with runtime.lease(self.directory):
                        self.fail('ordinary writers cannot reuse the correction session lease')
                result = self.apply(prepared, review)
            self.assertIsNone(execution._CORRECTION_LEASE.get())
            self.assertEqual(result['state'], 'ORDERED_CORRECTION_COMPLETE')
            self.assertFalse(result['completion_authority'])
            self.assertEqual(result['original_request_sha256'], before['request_sha'])
            self.assertEqual(self.record()['request'], original_request)
            self.assertEqual(self.record()['cursor'], 6)
            self.assertEqual([x['kind'] for x in self.record()['events']],
                ['REVIEW', 'START'] + ['INTENT', 'PUBLISHED'] * 6 + ['OBSERVER', 'COMPLETE'])
            observer.assert_called_once()
            for name, raw in self.after.items():
                self.assertEqual((self.root / name).read_bytes(), raw)
            self.assert_original_preserved(before)
            with self.connect() as db:
                effective = execution._ordered_row(db)
            self.assertEqual(effective['decoded_request'], result['effective_plan'])
            self.assertEqual(effective['request'], before['request'])
            self.assertEqual(effective['decoded_request']['source_binding'], self.new_source)
            self.assertEqual(effective['decoded_request']['stages'][0]['changes'][0]['before_base64'], self.encode(self.after[self.shared]))
            complete = self.record()
            with self.assertRaisesRegex(graph.GraphError, 'one-use'):
                self.prepare()
            self.assertEqual(self.record(), complete)
            # Exercise continuation through the real primary/handoff path after
            # publication, rather than treating an effective-plan return as bind.
            bound = execution.ordered_bind(self.directory, self.txid, self.request['owner'], self.handoff_id, 1)
            self.assertEqual((bound['state'], bound['seq'], bound['source_binding']),
                             ('ORDERED_SETUP_STAGE_BOUND', 2, self.new_source))
            after_bind = self.retained_state()
            for key in ('attempts', 'request', 'request_sha', 'response', 'response_sha'):
                self.assertEqual(after_bind[key], before[key])
            self.assertEqual(after_bind['progress']['bindings'][0]['source_binding'], self.new_source)
            self.assertEqual(after_bind['progress']['completed'], [])

    def test_prepare_refuses_changed_original_identity_owner_and_nonzero_progress(self):
        with self.fixture() as (_, before, _, _):
            for field in ('original_request_sha256', 'original_review_sha256'):
                bad = self.input(); bad[field] = '0' * 64
                with self.subTest(field=field), self.assertRaisesRegex(graph.GraphError, 'original plan hashes'):
                    self.prepare(bad)
            for identity in ({'owner': 'foreign-owner'}, {'seq': 2}, {'handoff': str(uuid.UUID(int=1001))},
                             {'reviewer': self.request['owner']}):
                with self.subTest(identity=identity), self.assertRaises(graph.GraphError):
                    self.prepare(**identity)
            with self.connect() as db:
                original = execution._ordered_original_row(db)
            for progress in ({'bindings': [{}], 'completed': [], 'finished': None},
                             {'bindings': [], 'completed': [{}], 'finished': None},
                             {'bindings': [], 'completed': [], 'finished': {}}):
                with self.subTest(progress=progress), self.assertRaisesRegex(graph.GraphError, 'accepted zero-stage'):
                    execution._correction_preconditions(self.directory, {**original, 'decoded_progress': progress})
            with self.connect() as db:
                row = execution._ordered_original_row(db)
                progress = {'bindings': [{'handoff': self.handoff_id, 'owner': self.request['owner'], 'seq': 1,
                    'graph_sha256': self.request['graph_sha256'], 'source_binding': self.binding}], 'completed': [], 'finished': None}
                execution._ordered_save(db, row, progress)
            with self.assertRaisesRegex(graph.GraphError, 'accepted zero-stage'):
                self.prepare()
            self.assertIsNone(self.record())
            self.assertEqual(self.retained_state()['attempts'], before['attempts'])

    def test_prepare_refuses_changed_source_outside_git_and_second_request(self):
        with self.fixture() as (_, before, source, _):
            source.side_effect = None; source.return_value = '0' * 64
            with self.assertRaisesRegex(graph.GraphError, 'current original source/workspace'):
                self.prepare()
            source.side_effect = self.source
            for mutate, restore in (
                (lambda: (self.root / self.outside).write_bytes(b'foreign\n'), lambda: (self.root / self.outside).write_bytes(b'keep product bytes\n')),
                (lambda: self.git_state.update(stage_sha256='0' * 64), lambda: self.git_state.update(stage_sha256=self.baseline['git']['stage_sha256'])),
                (lambda: self.ignore_state.clear(), lambda: self.ignore_state.update(self.baseline['ignore_inputs']))):
                mutate()
                with self.assertRaisesRegex(graph.GraphError, 'current original source/workspace'):
                    self.prepare()
                restore()
            self.prepare()
            pending = self.record()
            with self.assertRaisesRegex(graph.GraphError, 'ordered correction pending/partial'):
                self.prepare()
            self.assertEqual(self.record(), pending)
            self.assert_original_preserved(before)

    def test_prepare_refuses_widened_capsule_and_changed_frozen_stage_membership(self):
        with self.fixture():
            values = []
            bad = self.input(); bad['changes'][0]['path'] = self.outside; values.append(bad)
            bad = self.input(); bad['changes'].pop(); values.append(bad)
            bad = self.input(); bad['stages'].reverse(); values.append(bad)
            bad = self.input(); bad['stages'][0]['changes'][0]['path'] = self.outside; values.append(bad)
            for bad in values:
                with self.subTest(data=bad), self.assertRaises(graph.GraphError):
                    self.prepare(bad)
            self.assertIsNone(self.record())

    def test_missing_rejected_or_changed_review_cannot_publish(self):
        with self.fixture() as (_, before, _, observer):
            prepared = self.prepare()
            with self.assertRaises(FileNotFoundError):
                self.apply(prepared, (self.directory / 'missing.json', '0' * 64))
            for field in ('request_sha256', 'reviewer'):
                response = self.review(prepared); response[field] = 'substituted'
                review = self.write_review(prepared, response, name=field + '.json')
                with self.subTest(field=field), self.assertRaises(graph.GraphError):
                    self.apply(prepared, review)
            response = self.review(prepared); response['changes'][0]['after'] = '0' * 64
            with self.assertRaisesRegex(graph.GraphError, 'reviewed delta'):
                self.apply(prepared, self.write_review(prepared, response, name='image.json'))
            response = self.review(prepared); response['stages'][0]['stage_sha256'] = '0' * 64
            with self.assertRaises(graph.GraphError):
                self.apply(prepared, self.write_review(prepared, response, name='stage.json'))
            rejected = self.write_review(prepared, self.review(prepared, decision='REJECT'))
            self.assertEqual(self.apply(prepared, rejected)['state'], 'ORDERED_CORRECTION_REJECTED')
            self.assertEqual(self.record()['cursor'], 0)
            observer.assert_not_called()
            self.assert_original_preserved(before)
            self.assertEqual(self.source(), self.binding)

    def test_pending_correction_fences_ordinary_bind_and_effective_overlay(self):
        with self.fixture() as (_, before, _, _):
            self.prepare()
            self.assertEqual(controller.next_work(self.directory)['action'], 'RECONCILE_ORDERED_CORRECTION')
            with self.assertRaisesRegex(graph.GraphError, 'correction must finish'):
                execution.ordered_bind(self.directory, self.txid, self.request['owner'], self.handoff_id, 1)
            with self.connect() as db:
                row = execution._ordered_row(db)
            self.assertEqual(row['decoded_request'], self.request)
            self.assertNotIn('correction_reference', row)
            self.assert_original_preserved(before)

    def test_apply_refuses_owner_control_and_prepublication_source_drift(self):
        with self.fixture() as (_, before, source, _):
            prepared = self.prepare(); review = self.write_review(prepared)
            source.side_effect = None; source.return_value = '0' * 64
            with self.assertRaisesRegex(graph.GraphError, 'source/toolchain changed'):
                self.apply(prepared, review)
            self.assertIsNone(self.record()['started'])
            source.side_effect = self.source
            with self.connect() as db:
                active = handoffs.current_record(db)
                handoffs.write_event(db, active, 'CHECKPOINT',
                    {'summary': 'Changed owner control.', 'next_action': 'No correction authorization.', 'findings': []})
            with self.assertRaisesRegex(graph.GraphError, 'non-journal control changed'):
                self.apply(prepared, review)
            self.assertEqual(self.source(), self.binding)
            self.assertEqual(self.retained_state()['attempts'], before['attempts'])

    def test_intent_and_replace_crash_prefixes_require_explicit_quiescent_reconcile(self):
        for after_replace in (False, True):
            with self.subTest(after_replace=after_replace):
                fixture = type(self)('runTest')
                try:
                    fixture.setUp()
                    with fixture.fixture() as (_, before, _, _):
                        prepared = fixture.prepare(); review = fixture.write_review(prepared)
                        fixture.interrupt_after_intent(prepared, review, after_replace=after_replace)
                        with self.assertRaisesRegex(graph.GraphError, 'requires explicit reconciliation'):
                            fixture.apply(prepared, review)
                        with patch.object(runtime, 'process_birth', side_effect=lambda pid: 'new birth after interrupted fixture producer'), \
                                patch.object(execution, '_correction_pid_exists', return_value=False):
                            result = fixture.apply(prepared, review, reconcile=True)
                        self.assertEqual(result['state'], 'ORDERED_CORRECTION_COMPLETE')
                        self.assertEqual([x['kind'] for x in fixture.record()['events']].count('INTENT'), 6)
                        self.assertEqual([x['kind'] for x in fixture.record()['events']].count('START'), 2)
                        fixture.assert_original_preserved(before)
                finally:
                    fixture.doCleanups()

    def test_reconcile_refuses_live_unknown_producer_and_torn_or_outside_bytes(self):
        with self.fixture() as (_, before, _, _):
            prepared = self.prepare(); review = self.write_review(prepared)
            self.interrupt_after_intent(prepared, review)
            before_record = self.record()
            for birth, exists in ((before_record['started']['birth'], True), (None, True)):
                with self.subTest(birth=birth), patch.object(runtime, 'process_birth', return_value=birth), \
                        patch.object(execution, '_correction_pid_exists', return_value=exists):
                    with self.assertRaisesRegex(graph.GraphError, 'live/unknown'):
                        self.apply(prepared, review, reconcile=True)
                    self.assertEqual(self.record(), before_record)
            first = prepared['request']['capsule']['changes'][0]
            for target in (self.root / first['path'], self.root / self.outside):
                raw = target.read_bytes(); target.write_bytes(b'torn or foreign bytes\n')
                with patch.object(runtime, 'process_birth', return_value='different birth'), \
                        patch.object(execution, '_correction_pid_exists', return_value=False):
                    with self.assertRaisesRegex(graph.GraphError, 'unknown/torn/outside/Git/index'):
                        self.apply(prepared, review, reconcile=True)
                target.write_bytes(raw)
            self.assert_original_preserved(before)

    def test_append_only_request_event_and_original_review_tampering_refuse(self):
        with self.fixture():
            prepared = self.prepare()
            initial = self.record()
            with self.connect() as db:
                db.execute('UPDATE graph_ordered_corrections SET request=request||?', (' ',))
            with self.assertRaisesRegex(graph.GraphError, 'retained request changed'):
                execution.correction_status(self.directory)
            # Restore only hostile disposable fixture bytes to probe a distinct
            # refusal. Production exposes no update/repair primitive here.
            with self.connect() as db:
                db.execute('UPDATE graph_ordered_corrections SET request=?', (initial['request'],))
            review_path, review_sha = self.write_review(prepared)
            record = execution._correction_append(self.directory, self.record(), 'REVIEW',
                {'raw': review_path.read_text(), 'sha256': review_sha})
            with self.connect() as db:
                db.execute('UPDATE graph_ordered_correction_events SET sha=?', ('0' * 64,))
            with self.assertRaisesRegex(graph.GraphError, 'event chain changed'):
                execution.correction_status(self.directory)
            with self.connect() as db:
                db.execute('UPDATE graph_ordered_correction_events SET sha=?', (record['events'][0]['sha'],))
                db.execute('UPDATE graph_ordered_setup SET response=response||?', (' ',))
            with self.assertRaisesRegex(graph.GraphError, 'retained bytes changed'):
                execution.correction_status(self.directory)

    def test_preparation_terminal_source_race_cannot_persist_request(self):
        with self.fixture():
            real_control = execution._correction_control
            def change_after_control(directory):
                value = real_control(directory)
                (self.root / self.outside).write_bytes(b'changed during prepare\n')
                return value
            with patch.object(execution, '_correction_control', side_effect=change_after_control):
                with self.assertRaisesRegex(graph.GraphError, 'preparation source race'):
                    self.prepare()
            self.assertIsNone(self.record())

    def test_publication_boundary_outside_race_retains_intent_without_write(self):
        with self.fixture():
            prepared = self.prepare(); review = self.write_review(prepared)
            real_append = execution._correction_append
            def change_after_intent(directory, record, kind, data):
                result = real_append(directory, record, kind, data)
                if kind == 'INTENT':
                    (self.root / self.outside).write_bytes(b'foreign write during intent\n')
                return result
            with patch.object(execution, '_correction_append', side_effect=change_after_intent):
                with self.assertRaisesRegex(graph.GraphError, 'unknown/torn/outside/Git/index'):
                    self.apply(prepared, review)
            self.assertEqual((self.record()['cursor'], self.record()['intent']), (0, 0))
            for change in prepared['request']['capsule']['changes']:
                self.assertEqual(workspace.identity(self.root / change['path']), change['before'])
            self.assertIsNone(self.record()['complete'])

    def test_missing_producer_birth_refuses_before_publication(self):
        with self.fixture() as (_, before, _, observer):
            prepared = self.prepare(); review = self.write_review(prepared)
            with patch.object(runtime, 'process_birth', return_value=None):
                with self.assertRaisesRegex(graph.GraphError, 'producer birth unavailable'):
                    self.apply(prepared, review)
            self.assertIsNone(self.record()['started'])
            self.assertEqual(self.record()['cursor'], 0)
            observer.assert_not_called()
            self.assertEqual(self.source(), self.binding)
            self.assert_original_preserved(before)

    def test_fresh_observer_failure_cannot_grant_effective_overlay(self):
        with self.fixture() as (_, before, _, _):
            prepared = self.prepare(); review = self.write_review(prepared)
            self.observer_error = OSError('synthetic fresh observer interrupted')
            with self.assertRaisesRegex(OSError, 'fresh observer interrupted'):
                self.apply(prepared, review)
            self.assertEqual(self.record()['cursor'], 6)
            self.assertIsNone(self.record()['complete'])
            with self.connect() as db:
                row = execution._ordered_row(db)
            self.assertEqual(row['decoded_request'], self.request)
            self.assertNotIn('correction_reference', row)
            self.assert_original_preserved(before)

    def test_terminal_artifact_tamper_revokes_effective_plan_replay(self):
        with self.fixture():
            prepared = self.prepare(); self.apply(prepared, self.write_review(prepared))
            event = next(x for x in self.record()['events'] if x['kind'] == 'OBSERVER')
            (self.directory / event['data']['outputs'][0]).write_bytes(b'{}')
            with self.assertRaisesRegex(graph.GraphError, 'observer artifact changed'):
                execution.correction_status(self.directory)

    def test_actual_fresh_observer_inherits_lease_and_owned_session_handshake(self):
        actual_observer = execution._correction_observe_fresh
        with self.fixture() as (_, before, _, observer):
            # Install the real execution program at its actual temporary path.
            # Only dependency lookup and the explicit graph/Git/origin fixture
            # setup differ; __file__, all execution functions and the custody
            # guard remain unchanged. Popen/session/lease/handshake are real.
            program = Path(execution.__file__).read_text()
            source_root = str(Path(execution.__file__).resolve().parents[2])
            import_path = 'sys.path.insert(0, str(ROOT))'
            main_guard = "if __name__ == '__main__':\n    raise SystemExit(main())"
            self.assertEqual(program.count(import_path), 1)
            self.assertEqual(program.count(main_guard), 1)
            setup = f'''# Explicit synthetic source authority; actual installed execution follows.
import sqlite3
_fixture_database=Path({str(self.directory / 'ordered-fixture.sqlite3')!r})
_fixture_baseline=json.loads({json.dumps(self.baseline, sort_keys=True)!r})
def _fixture_connect(*args,**kwargs):
    db=sqlite3.connect(_fixture_database)
    db.row_factory=sqlite3.Row
    return db
def _fixture_snapshot(*args,**kwargs):
    return {{**_fixture_baseline,'files':{{str(p.relative_to(ROOT)):workspace.identity(p) for p in ROOT.rglob('*') if p.is_file()}}}}
runtime.connect=_fixture_connect
runtime.ROOT=ROOT
graph.ROOT=ROOT
graph.build=lambda: json.loads({json.dumps(self.graph_value, sort_keys=True)!r})
runtime.binding=lambda *args,**kwargs: {self.new_source!r}
workspace.snapshot=_fixture_snapshot
'''
            child = program.replace(import_path, f'sys.path.insert(0, {source_root!r})', 1)
            child = child.replace(main_guard, setup + main_guard, 1)
            self.after['scripts/masterpiece/graph_execution.py'] = child.encode()
            prepared = self.prepare(); review = self.write_review(prepared)
            with self.assertRaisesRegex(graph.GraphError, 'session/lease handshake'):
                execution.correction_observer(self.directory, prepared['request']['id'], str(uuid.uuid4()), (),
                    '0' * 64, '0' * 64, handshake='unowned')
            observer.side_effect = actual_observer
            try:
                result = self.apply(prepared, review)
                self.assertEqual(result['state'], 'ORDERED_CORRECTION_COMPLETE')
                record = self.record()
                event = next(item for item in record['events'] if item['kind'] == 'OBSERVER')
                proof = record['complete']['observer']
                self.assertGreater(event['data']['pid'], 1)
                self.assertTrue(event['data']['birth'])
                self.assertEqual(proof['exit_code'], 0)
                self.assertTrue(proof['quiescent'])
                self.assertEqual(proof['argv'][3], str(self.root / 'scripts/masterpiece/graph_execution.py'))
                self.assertIn('--lease-fds', proof['argv'])
                self.assertEqual(json.loads(proof['stdout'])['journal_head'], event['sha'])
                self.assert_original_preserved(before)
            except BaseException as error:
                # Retain actual child diagnostics in the runner's durable failure
                # traceback before TemporaryDirectory cleanup removes the files.
                for path in sorted(self.directory.glob('ordered-correction-*')):
                    if path.suffix in {'.json', '.stderr'} and path.is_file():
                        error.add_note(f'{path.name} bytes: {path.read_bytes()!r}')
                raise




class OrderedSetupFinalRecoveryTests(unittest.TestCase):
    """Real lease/SQLite/artifact custody; prior stage authority is a named seam."""

    clone = staticmethod(OrderedSetupContinuationTests.clone)
    encode = staticmethod(OrderedSetupContinuationTests.encode)
    normalize = OrderedSetupContinuationTests.normalize
    response = OrderedSetupContinuationTests.response
    connect = OrderedSetupContinuationTests.connect
    retain = OrderedSetupContinuationTests.retain
    scope_request = OrderedSetupContinuationTests.scope_request
    completed_fixture = OrderedSetupContinuationTests.completed_fixture

    def setUp(self):
        OrderedSetupContinuationTests.setUp(self)
        self.request['epoch'] = graph.digest({})
        self.row, self.proofs, terminal = self.completed_fixture(finished=False)
        self.item, self.scope, self.final_request, _ = self.proofs[terminal['execution']]
        self.item['base'].update(scope=self.scope['id'], owner=self.request['owner'],
            handoff=self.handoff_id, seq=6, head=self.head, source=self.binding,
            epoch=self.request['epoch'], task=execution.ORDERED_TASKS[-1], checks=list(execution.PLAN))
        self.item['dispatches'] = [{'group': None, 'open': False, 'sealed': True}]
        self.item['head'], self.item['seq'] = '4' * 64, 9
        self.plan = self.clone(self.item['events'][0]['data'])
        self.failed = terminal['checks']['GRAPH-PROJECTION']
        self.item['checks'] = [{'attempt': self.failed, 'task': 'GRAPH-PROJECTION'}]
        self.item['current_checks'] = self.clone(self.item['checks'])
        self.item['check_plan'] = self.clone(self.plan)
        self.final_workspace = execution._ordered_expected(self.request, 3)
        self.active = {'id': self.handoff_id, 'owner': self.request['owner'], 'seq': 6,
            'node': execution.ORDERED_TASKS[-1], 'head_sha': self.head, 'selection': {},
            'state': 'REVALIDATION_REQUIRED', 'source_binding': self.binding}
        self.expected = ['synthetic.case.success', 'synthetic.case.failure']
        report = {'schema_version': 1, 'check': runtime.TASKS['GRAPH-PROJECTION']['check'],
            'attempt': self.failed, 'binding': self.binding, 'planned': self.expected,
            'successes': self.expected[:1], 'tests_run': 2, 'failures': 1, 'errors': 0,
            'skipped': 0, 'expected_failures': 0, 'unexpected_successes': 0}
        run = self.directory / self.failed
        run.mkdir(mode=0o700)
        self.log_path, self.report_path = run / 'output.log', run / 'result.json'
        self.log_path.write_bytes(b'Synthetic definite assertion failure; no real checks ran.\n')
        self.report_path.write_text(json.dumps(report, sort_keys=True))
        self.attempt = {'id': self.failed, 'task': 'GRAPH-PROJECTION', 'binding': self.binding,
            'state': 'FAILED', 'exit_code': 1, 'report_sha': hashlib.sha256(self.report_path.read_bytes()).hexdigest(),
            'log_sha': hashlib.sha256(self.log_path.read_bytes()).hexdigest(), 'process_group': None}
        with self.connect() as db:
            db.execute('CREATE TABLE attempts (id TEXT PRIMARY KEY, task TEXT NOT NULL, binding TEXT NOT NULL, state TEXT NOT NULL, exit_code INTEGER, report_sha TEXT, log_sha TEXT, process_group INTEGER)')
            db.execute('INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?)', tuple(self.attempt.values()))
        with os.fdopen(os.open(self.directory / 'execution.lock', os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb'):
            pass

    def stored(self):
        with self.connect() as db:
            row = execution._ordered_row(db)
            return {key: row[key] for key in ('request', 'request_sha', 'response', 'response_sha', 'progress', 'progress_sha')}

    @_ordered_contextmanager
    def recovery_context(self):
        # Existing completed_fixture provides exact persisted stage/capsule
        # images; its historical process/approval proofs remain synthetic.
        # Current graph projection and final check_context are explicit seams.
        # Recovery producer, original stage replay, lease, failure validator,
        # artifact captures, ownership, SQLite CAS and scheduler branch are real.
        with _OrderedExitStack() as stack:
            stack.enter_context(patch.object(runtime, 'connect', side_effect=self.connect))
            stack.enter_context(patch.object(runtime, 'ROOT', self.root))
            stack.enter_context(patch.object(graph, 'ROOT', self.root))
            stack.enter_context(patch.object(graph, 'build', return_value=self.graph_value))
            stack.enter_context(patch.object(runtime, 'binding', return_value=self.binding))
            stack.enter_context(patch.object(runtime, 'storage_growth', return_value=None))
            alive = stack.enter_context(patch.object(runtime, 'group_alive', return_value=False))
            stack.enter_context(patch.object(runtime, 'collect', return_value=([], self.expected)))
            stack.enter_context(patch.object(execution, '_ordered_origin', return_value=None))
            stack.enter_context(patch.object(execution, '_ordered_closed_execution',
                side_effect=lambda _directory, key: self.proofs[key]))
            stack.enter_context(patch.object(execution, 'records', return_value=[self.item]))
            stack.enter_context(patch.object(execution, 'get', side_effect=lambda _db, key: self.item if key == self.item['base']['id'] else None))
            stack.enter_context(patch.object(execution, 'check_context', return_value=(self.item, self.plan)))
            stack.enter_context(patch.object(handoffs, 'current_record', return_value=self.active))
            stack.enter_context(patch.object(scopes, 'witness', return_value=self.witness))
            epoch = stack.enter_context(patch.object(repairs, 'recovery_epoch', return_value=self.request['epoch']))
            snapshot = stack.enter_context(patch.object(workspace, 'snapshot',
                side_effect=lambda *_args: self.clone(self.final_workspace)))
            yield alive, epoch, snapshot

    def recover(self, **kwargs):
        return execution.ordered_recover(self.directory, self.txid, kwargs.pop('owner', self.request['owner']),
            self.handoff_id, 6, self.failed, 'Inspect the retained final assertion failure through ordinary exact repair.', **kwargs)

    def test_recover_records_definite_failure_and_routes_primary_repair(self):
        from scripts.masterpiece import graph_feature_semantics as features
        before = self.stored()
        with self.recovery_context():
            result = self.recover()
            self.assertEqual(result['state'], 'ORDERED_SETUP_RELEASED_TO_REPAIR')
            self.assertFalse(result['completion_authority'])
            self.assertEqual(result['recovery']['failed_attempt'], self.failed)
            self.assertIsNone(execution.ordered_worker_guard(self.directory, {'proposal': {}}))
            nodes = self.clone(self.nodes)
            nodes['GRAPH-PROJECTION'] = {'id': 'GRAPH-PROJECTION', 'kind': 'check'}
            requirements = {key: set() for key in nodes}
            requirements[execution.ORDERED_TASKS[-1]] = {'GRAPH-PROJECTION'}
            local = {'binding': self.binding, 'live_process_attempts': [],
                     'checks': [{'id': 'GRAPH-PROJECTION', 'state': 'RETRY_REQUIRED', 'attempt': self.failed}]}
            # Observe fixed prerequisite facts; run the real primary controller
            # and its failed-check repair selection, not a canned result.
            with patch.object(graph, 'validate', return_value=(nodes, requirements, list(nodes))), \
                    patch.object(runtime, 'observe', return_value=local), \
                    patch.object(controller.graph_authorities, 'status', return_value={
                        'graph_sha256': graph.digest(self.graph_value), 'authority_evidence': []}), \
                    patch.object(controller.graph_authorities, 'compose_available', side_effect=lambda _v, available, _a: available), \
                    patch.object(controller.graph_bootstrap, 'observe', return_value={'id': 'GRAPH-TASKS', 'state': 'NOT_ADMITTED'}), \
                    patch.object(completion, 'observe', return_value={'binding': self.binding, 'tasks': []}), \
                    patch.object(features, 'observe', return_value={'tasks': []}), \
                    patch.object(handoffs, 'observe', return_value={'storage': 'READY', 'active': self.active}):
                selected = controller.next_work(self.directory, include_scope=False,
                    include_lifecycle=False, include_bridge=False)
            self.assertEqual(selected['action'], 'REVALIDATE_HANDOFF')
            self.assertEqual(selected['prerequisite_action']['action'], 'INSPECT_AND_REPAIR_CHECK')
            self.assertEqual(selected['prerequisite_action']['attempt'], self.failed)
            self.assertFalse(selected['prerequisite_action']['automatic_retry'])
            with self.assertRaisesRegex(graph.GraphError, 'active independent acceptance'):
                self.recover()
        after = self.stored()
        for key in ('request', 'request_sha', 'response', 'response_sha'):
            self.assertEqual(after[key], before[key])
        progress = graph.strict_json(after['progress'])
        self.assertEqual({key: value for key, value in progress.items() if key != 'recovery'}, graph.strict_json(before['progress']))
        self.assertEqual(progress['recovery']['prior_progress_sha256'], before['progress_sha'])
        self.assertIsNone(progress['finished'])

    def test_recover_refuses_changed_owner_stage_scope_source_epoch_and_attempt(self):
        original = self.stored()
        variants = ('owner', 'partial', 'open', 'live', 'unresolved', 'source', 'epoch', 'stale', 'unlinked', 'indeterminate')
        for variant in variants:
            with self.subTest(variant=variant), self.recovery_context() as (alive, epoch, snapshot):
                with self.connect() as db:
                    db.execute('UPDATE graph_ordered_setup SET progress=?,progress_sha=?', (original['progress'], original['progress_sha']))
                    db.execute('DELETE FROM attempts')
                    db.execute('INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?)', tuple(self.attempt.values()))
                    db.execute('UPDATE graph_scopes SET closure=?,closure_sha=? WHERE id=?',
                        (self.scope['closure'], self.scope['closure_sha'], self.scope['id']))
                self.item['current_checks'] = self.clone(self.item['checks'])
                owner = self.request['owner']
                if variant == 'owner':
                    owner = 'different-owner'
                elif variant == 'partial':
                    progress = graph.strict_json(original['progress'])
                    progress['completed'], progress['bindings'] = progress['completed'][:2], progress['bindings'][:2]
                    with self.connect() as db:
                        execution._ordered_save(db, execution._ordered_row(db), progress)
                elif variant == 'open':
                    with self.connect() as db:
                        db.execute('UPDATE graph_scopes SET closure=NULL,closure_sha=NULL WHERE id=?', (self.scope['id'],))
                elif variant == 'live':
                    alive.side_effect = lambda group: group == 19001
                    with self.connect() as db:
                        db.execute('UPDATE attempts SET process_group=19001')
                elif variant in {'unresolved', 'stale'}:
                    attempt = {**self.attempt, 'id': str(uuid.UUID(int=800)),
                        'task': 'GRAPH-RUNTIME' if variant == 'unresolved' else 'GRAPH-PROJECTION',
                        'state': 'RUNNING' if variant == 'unresolved' else 'FAILED'}
                    with self.connect() as db:
                        db.execute('INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?)', tuple(attempt.values()))
                elif variant == 'source':
                    current = self.clone(self.final_workspace)
                    current['files'][self.outside]['sha256'] = '9' * 64
                    snapshot.side_effect = lambda *_args: current
                elif variant == 'epoch':
                    epoch.return_value = '9' * 64
                elif variant == 'unlinked':
                    self.item['current_checks'] = []
                else:
                    with self.connect() as db:
                        db.execute("UPDATE attempts SET state='INDETERMINATE'")
                before = self.stored()
                with self.assertRaises(graph.GraphError):
                    self.recover(owner=owner)
                self.assertEqual(self.stored(), before)

    def test_recovered_history_preserves_three_stages_without_verified_finish(self):
        with self.recovery_context():
            self.recover()
            later = str(uuid.UUID(int=810))
            raw = json.dumps({'id': later, 'proposal': {}, 'exclusions': list(scopes.policy.EXCLUSIONS)}, sort_keys=True)
            with self.connect() as db:
                db.execute('INSERT INTO graph_scopes VALUES (?,?,?,NULL,NULL,NULL,NULL)',
                    (later, raw, hashlib.sha256(raw.encode()).hexdigest()))
                row = execution._ordered_row(db)
            with patch.object(graph, 'build', side_effect=AssertionError('historical recovery must not rebuild old source')), \
                    patch.object(workspace, 'snapshot', side_effect=AssertionError('historical recovery must not freeze future workspace')), \
                    patch.object(repairs, 'failure_evidence', side_effect=AssertionError('historical proof must not substitute later planned cases')):
                self.assertIsNone(execution.ordered_selection(self.directory))
                self.assertIsNone(execution.ordered_worker_guard(self.directory, {'proposal': {}}))
            self.assertEqual(len(row['decoded_progress']['completed']), 3)
            self.assertIsNone(row['decoded_progress']['finished'])
            with self.assertRaisesRegex(graph.GraphError, 'active independent acceptance'):
                execution.ordered_finish(self.directory, self.txid, self.request['owner'], self.handoff_id, 6)
            changed = self.clone(row['decoded_progress'])
            changed['completed'][0]['source'] = '9' * 64
            with self.assertRaisesRegex(graph.GraphError, 'original stage progress'):
                execution._ordered_recovery_shape(changed)

    def test_recover_refuses_late_failure_artifact_replacement_before_cas(self):
        before = self.stored()
        for path in (self.log_path, self.report_path):
            original = path.read_bytes()
            calls = 0
            def mutate_at_terminal(_root):
                nonlocal calls
                calls += 1
                if calls == 2:
                    replacement = path.with_name(path.name + '.replacement')
                    replacement.write_bytes(original)
                    os.replace(replacement, path)  # Same bytes, changed actual file custody.
                return self.clone(self.final_workspace)
            with self.subTest(artifact=path.name), self.recovery_context() as (_, _, snapshot):
                snapshot.side_effect = mutate_at_terminal
                with self.assertRaisesRegex(ValueError, 'changed'):
                    self.recover()
                self.assertEqual(calls, 2)
                self.assertEqual(self.stored(), before)
            path.write_bytes(original)

    def test_source_repair_reference_keeps_selection_and_publication_fenced(self):
        request_id = str(uuid.UUID(int=820))
        raw = json.dumps({'synthetic': 'prepared request authority is an explicit fixture seam'}).encode()
        path = self.directory / ('ordered-source-repair-' + request_id + '.json')
        path.write_bytes(raw)
        path.chmod(0o600)
        ref = {'request_id': request_id, 'request_sha256': hashlib.sha256(raw).hexdigest(), 'producer_sha256': '8' * 64}
        # This case tests receipt/pending integration. The source-repair module's
        # separate cases own actual independent request/event authentication.
        with self.recovery_context(), \
                patch.object(execution, 'source_repair_reference', return_value=ref) as validate, \
                patch.object(execution, 'source_repair_pending', return_value=True) as pending:
            result = self.recover(source_repair=ref)
            self.assertEqual(validate.call_args.args[-1], self.failed)
            self.assertEqual(result['recovery']['source_repair'], ref)
            self.assertEqual(execution.ordered_selection(self.directory)['action'], 'RECONCILE_ORDERED_SOURCE_REPAIR')
            with self.assertRaisesRegex(graph.GraphError, 'RECONCILE_ORDERED_SOURCE_REPAIR'):
                execution.ordered_worker_guard(self.directory, {'proposal': {}})
            pending.side_effect = graph.GraphError('synthetic foreign source-repair proof')
            with self.assertRaisesRegex(graph.GraphError, 'foreign source-repair proof'):
                execution.ordered_selection(self.directory)
            pending.side_effect, pending.return_value = None, False
            self.assertIsNone(execution.ordered_selection(self.directory))
            self.assertIsNone(execution.ordered_worker_guard(self.directory, {'proposal': {}}))

    def test_recover_reuses_only_matching_owned_session_lease(self):
        with self.recovery_context(), execution.correction_session(self.directory):
            with self.assertRaisesRegex(graph.GraphError, 'another graph execution holds the lease'):
                with runtime.lease(self.directory):
                    self.fail('a second descriptor must not acquire the held nonreentrant lease')
            result = self.recover()
            self.assertEqual(result['state'], 'ORDERED_SETUP_RELEASED_TO_REPAIR')
            other = self.home / 'other-evidence'
            other.mkdir(mode=0o700)
            with self.assertRaisesRegex(graph.GraphError, 'different evidence'):
                with execution._correction_lease(other):
                    self.fail('another evidence directory cannot borrow the held session')


# Append to test_graph_execution.py. Four new methods, no inherited test cases.
# Real SQLite/event parsing and byte/digest validators; origin scopes, three-stage
# authority, graph source and process/file custody are explicit synthetic seams.
import copy as _SourceRepairCopy
import sqlite3 as _SourceRepairSqlite
from contextlib import ExitStack as _SourceRepairStack, contextmanager as _source_repair_contextmanager


class OrderedSourceRepairProofTests(unittest.TestCase):
    def setUp(self):
        self.db = _SourceRepairSqlite.connect(':memory:')
        self.db.row_factory = _SourceRepairSqlite.Row
        self.addCleanup(self.db.close)
        for ddl in execution.SCHEMA.values():
            self.db.execute(ddl)
        self.db.execute('CREATE TABLE attempts (id TEXT,task TEXT,binding TEXT,state TEXT,exit_code INTEGER,report_sha TEXT,log_sha TEXT)')
        self.ids = {k: str(uuid.uuid4()) for k in ('execution', 'scope', 'handoff', 'attempt', 'transaction', 'request', 'dispatch')}
        self.old_source, self.new_source = 'a' * 64, 'd' * 64
        self.epoch, self.closure = 'b' * 64, 'c' * 64
        self.plan = {'source': self.old_source, 'epoch': self.epoch, 'closure_sha': self.closure}
        self.base = {'id': self.ids['execution'], 'scope': self.ids['scope'], 'request_sha': '1' * 64,
            'review_sha': '2' * 64, 'handoff': self.ids['handoff'], 'head': '3' * 64,
            'owner': 'synthetic-owner', 'seq': 0, 'task': 'GRAPH-AGENT-LAUNCH',
            'source': self.old_source, 'epoch': self.epoch, 'purpose': 'IMPLEMENTATION', 'checks': list(execution.PLAN)}
        self.scope = {'id': self.ids['scope'], 'request_sha': '1' * 64, 'response_sha': '2' * 64,
            'closure_sha': self.closure, 'closure': json.dumps({'application': {'state': 'MATCHES_PROPOSAL'}})}
        self.before = {'schema_version': 1, 'root': '/synthetic-source-repair-workspace',
            'git': {'object_format': 'sha1', 'inputs': {'index': {'sha256': '4' * 64}}},
            'files': {}, 'dirty_paths': [], 'ignore_inputs': {}}
        changes = []
        for name in sorted(execution.SOURCE_REPAIR_PATHS):
            raw, new = ('old:' + name).encode(), ('reviewed:' + name).encode()
            before = workspace.after_identity(raw, None, 'sha1')
            self.before['files'][name] = before
            changes.append({'path': name, 'before': before, 'after': workspace.after_identity(new, before, 'sha1'),
                'before_base64': base64.b64encode(raw).decode(), 'after_base64': base64.b64encode(new).decode(),
                'dirty_preservation_review_required': False})
        self.before['files']['outside.txt'] = workspace.after_identity(b'preserved outside', None, 'sha1')
        self.capsule = {'schema_version': 1, 'baseline_sha256': graph.digest(self.before), 'changes': changes,
                       'implementation_authority': False, 'completion_authority': False}
        self.scope_request = {'proposal': {'capsule': {'changes': [{'after': changes[0]['before']}]}}}
        self.failed = {'id': self.ids['attempt'], 'task': 'GRAPH-PROJECTION', 'binding': self.old_source,
            'state': 'FAILED', 'exit_code': 1, 'report_sha': '5' * 64, 'log_sha': '6' * 64}
        self.db.execute('INSERT INTO attempts VALUES (?,?,?,?,?,?,?)', tuple(self.failed.values()))
        self.ordered = {'id': self.ids['transaction'], 'request_sha': '7' * 64, 'response_sha': '8' * 64,
            'accepted': True, 'decoded_request': {'baseline': self.before, 'stages': [{'changes': []}] * 3,
                                                  'epoch': self.epoch},
            'decoded_progress': {'bindings': [{}, {}, {}], 'completed': [
                {'execution': str(uuid.uuid4()), 'scope': str(uuid.uuid4())},
                {'execution': str(uuid.uuid4()), 'scope': str(uuid.uuid4())},
                {'execution': self.ids['execution'], 'scope': self.ids['scope'], 'source': self.old_source}],
                'finished': None}}
        self.progress_sha = hashlib.sha256(json.dumps(self.ordered['decoded_progress'], sort_keys=True).encode()).hexdigest()
        self.head = graph.digest(self.base)
        self.seq = 0
        self.db.execute('INSERT INTO graph_executions VALUES (?,?,?,?)',
            (self.ids['execution'], self.ids['scope'], json.dumps(self.base), self.head))
        for kind, data in (
            ('DISPATCH', {'dispatch': self.ids['dispatch']}),
            ('GROUP', {'dispatch': self.ids['dispatch'], 'group': 123456}),
            ('EXIT', {'dispatch': self.ids['dispatch'], 'exit_code': 0, 'log_sha': None, 'quiescent': True}),
            ('SEALED', {'dispatch': self.ids['dispatch'], 'log': None}),
            ('CHECK_PLAN', self.plan),
            ('CHECK_RESERVED', {'attempt': self.failed['id'], 'task': self.failed['task']})):
            self.event(kind, data)
        self.db.execute('INSERT INTO graph_execution_checks VALUES (?,?,?)',
            (self.ids['execution'], self.failed['id'], self.failed['task']))
        self.old_head = self.head
        self.original_links = [{'attempt': self.failed['id'], 'task': self.failed['task']}]
        evidence = {'state': 'FAILED', 'log_sha256': self.failed['log_sha'],
                    'result_sha256': self.failed['report_sha'], 'missing_result': False}
        origin = {'execution': self.ids['execution'], 'scope': self.ids['scope'],
            'request_sha256': self.scope['request_sha'], 'review_sha256': self.scope['response_sha'],
            'closure_sha256': self.closure, 'execution_head': self.old_head, 'plan': self.plan,
            'transaction': self.ids['transaction'], 'ordered_request_sha256': '7' * 64,
            'ordered_review_sha256': '8' * 64, 'ordered_progress_sha256': self.progress_sha,
            'effective_plan_sha256': graph.digest(self.ordered['decoded_request']),
            'failed_attempt': self.failed, 'failure_evidence': evidence}
        self.request = {'kind': execution.SOURCE_REPAIR_KIND, 'id': self.ids['request'],
            'owner': self.base['owner'], 'reviewer': 'synthetic-independent-reviewer',
            'handoff': self.ids['handoff'], 'seq': 0, 'producer_sha256': '9' * 64, 'observer_sha256': 'e' * 64,
            'origin': origin, 'baseline': self.before, 'capsule': self.capsule,
            'index_view_sha256': hashlib.sha256(b'synthetic unchanged raw index view').hexdigest(),
            'control': {}, 'exclusions': execution.SOURCE_REPAIR_EXCLUSIONS}
        self.data = self.enclose(self.request)
        self.ordered['decoded_progress']['recovery'] = {'kind': execution.ORDERED_RECOVERY_KIND,
            'prior_progress_sha256': self.progress_sha, 'execution': self.ids['execution'], 'source': self.old_source,
            'epoch': self.epoch, 'owner': self.base['owner'], 'handoff': self.ids['handoff'], 'seq': 0,
            'head_sha256': self.base['head'], 'failed_attempt': self.failed['id'],
            'attempt_sha256': graph.digest(self.failed), 'failure_evidence': evidence,
            'workspace_sha256': execution._ordered_recovery_workspace(self.before),
            'reason': 'Synthetic independently reviewed control repair; no real approval.', 'completion_authority': False,
            'source_repair': {'request_id': self.request['id'], 'request_sha256': self.data['request_sha'],
                              'producer_sha256': self.request['producer_sha256']}}

    def event(self, kind, data):
        self.seq += 1
        sha = execution.event_digest(self.ids['execution'], self.seq, kind, data, self.head)
        self.db.execute('INSERT INTO graph_execution_events VALUES (?,?,?,?,?,?)',
            (self.ids['execution'], self.seq, kind, json.dumps(data), self.head, sha))
        self.head = sha

    def enclose(self, request):
        raw = json.dumps(request, sort_keys=True)
        sha = hashlib.sha256(raw.encode()).hexdigest()
        review = {'request_id': request['id'], 'request_sha256': sha, 'reviewer': request['reviewer'],
            'decision': 'ACCEPT', 'origin_assessment': 'Synthetic exact failed source and original stage facts.',
            'producer_assessment': 'Synthetic explicitly reviewed producer and observer.',
            'changes': [{k: c[k] for k in ('path', 'before', 'after')} |
                        {'preservation': 'Synthetic unchanged outside and index.', 'falsifier': 'Any changed unreviewed byte.'}
                        for c in request['capsule']['changes']], 'findings': [], 'limitations': [],
            'exclusions': execution.SOURCE_REPAIR_EXCLUSIONS}
        review_raw = json.dumps(review, sort_keys=True)
        review_sha = hashlib.sha256(review_raw.encode()).hexdigest()
        snapshot = execution._source_repair_images(request)
        snapshot['dirty_paths'] = sorted(execution.SOURCE_REPAIR_PATHS)
        receipt = {'kind': 'GRAPH_ORDERED_SOURCE_REPAIR_OBSERVATION_V1', 'request_sha256': sha,
            'review_sha256': review_sha, 'observer_sha256': request['observer_sha256'],
            'program_sha256': snapshot['files']['scripts/masterpiece/graph_execution.py']['sha256'],
            'root': snapshot['root'], 'snapshot': snapshot, 'index_view_sha256': request['index_view_sha256'],
            'source_binding': self.new_source, 'graph_sha256': 'f' * 64,
            'cases': {t: ['scripts.masterpiece.synthetic.' + t.replace('-', '_')] for t in execution.PLAN},
            'tests_executed': False}
        receipt_raw = json.dumps(receipt, sort_keys=True)
        return {'request': raw, 'request_sha': sha, 'review': review_raw, 'review_sha': review_sha,
                'receipt': receipt_raw, 'receipt_sha': hashlib.sha256(receipt_raw.encode()).hexdigest()}

    @_source_repair_contextmanager
    def seams(self):
        with _SourceRepairStack() as stack:
            stack.enter_context(patch.object(execution, '_ordered_row', return_value=self.ordered))
            stack.enter_context(patch.object(repairs, 'attempt_epoch', return_value=self.epoch))
            stack.enter_context(patch.object(execution, '_scope_record_from_inventory', return_value=(self.scope, self.scope_request)))
            yield

    def parse(self):
        row = self.db.execute('SELECT * FROM graph_executions').fetchone()
        return execution._record_snapshot(self.db, row, lambda: [self.scope], lambda _id: self.epoch)

    def test_source_repair_keeps_raw_approval_and_uses_fresh_receipt(self):
        with self.seams():
            proof = execution.source_repair_envelope(self.data, self.base, self.scope, self.scope_request,
                self.plan, self.old_head, self.db, self.original_links)
        self.assertNotIn('plan', json.loads(self.data['request']))
        self.assertNotIn('cases', json.loads(self.data['request']))
        self.assertEqual(proof['request_sha'], hashlib.sha256(self.data['request'].encode()).hexdigest())
        self.assertEqual(proof['request']['plan'], {**self.plan, 'source': self.new_source})
        self.assertEqual(proof['request']['cases'], json.loads(self.data['receipt'])['cases'])
        self.assertEqual(dict(self.db.execute('SELECT * FROM attempts').fetchone()), self.failed)

    def test_source_repair_refuses_approval_origin_and_receipt_substitution(self):
        for variant in ('raw', 'reviewer', 'rejected', 'outside', 'index', 'program', 'source', 'observer', 'cases', 'failure'):
            data = _SourceRepairCopy.deepcopy(self.data)
            field = 'review' if variant in ('reviewer', 'rejected') else 'receipt'
            value = json.loads(data[field])
            if variant == 'raw':
                data['request'] += ' '
            elif variant == 'reviewer':
                value['reviewer'] = self.base['owner']
            elif variant == 'rejected':
                value['decision'] = 'REJECT'
            elif variant == 'outside':
                value['snapshot']['files']['outside.txt']['sha256'] = '0' * 64
            elif variant == 'index':
                value['snapshot']['git']['inputs']['index']['sha256'] = '0' * 64
            elif variant == 'program':
                value['program_sha256'] = '0' * 64
            elif variant == 'source':
                value['source_binding'] = self.old_source
            elif variant == 'observer':
                value['observer_sha256'] = '0' * 64
            elif variant == 'cases':
                value['cases']['GRAPH-PROJECTION'] *= 2
            else:
                self.db.execute("UPDATE attempts SET state='PASSED',exit_code=0")
            if variant not in ('raw', 'failure'):
                data[field] = json.dumps(value, sort_keys=True)
                data[field + '_sha'] = hashlib.sha256(data[field].encode()).hexdigest()
            with self.subTest(variant=variant), self.seams(), self.assertRaises(graph.GraphError):
                execution.source_repair_envelope(data, self.base, self.scope, self.scope_request,
                    self.plan, self.old_head, self.db, self.original_links)
            self.db.execute("UPDATE attempts SET state='FAILED',exit_code=1")

    def test_source_repair_parser_preserves_failed_links_and_resets_only_new_segment(self):
        with self.seams():
            before = self.parse()
            self.event(execution.SOURCE_REPAIR_EVENT, self.data)
            after = self.parse()
            self.assertEqual(after['events'][:-1], before['events'])
            self.assertEqual(after['checks'], self.original_links)
            self.assertEqual(after['current_checks'], [])
            self.assertEqual(after['check_plan']['source'], self.new_source)
            self.assertEqual(dict(self.db.execute('SELECT * FROM attempts').fetchone()), self.failed)
            self.event(execution.SOURCE_REPAIR_EVENT, self.data)
            with self.assertRaisesRegex(graph.GraphError, 'one sealed original'):
                self.parse()

    def test_source_repair_pending_and_completion_cannot_borrow_old_successes(self):
        with self.seams():
            before = self.parse()
            self.event(execution.SOURCE_REPAIR_EVENT, self.data)
            after = self.parse()
        @_source_repair_contextmanager
        def connect(_directory, **_kwargs):
            yield self.db
        with patch.object(runtime, 'connect', side_effect=connect), patch.object(execution, 'get', return_value=before):
            self.assertTrue(execution.source_repair_pending(Path('/synthetic-evidence'), self.ordered))
        with patch.object(runtime, 'connect', side_effect=connect), patch.object(execution, 'get', return_value=after):
            self.assertFalse(execution.source_repair_pending(Path('/synthetic-evidence'), self.ordered))
        with patch.object(runtime, 'connect', side_effect=connect), patch.object(execution, 'records', return_value=[after]):
            with self.assertRaisesRegex(graph.GraphError, 'current segment joined checks'):
                execution.revalidation_completion(Path('/synthetic-evidence'), self.new_source, {})
        receipt = json.loads(self.data['receipt'])
        with patch.object(runtime, 'connect', side_effect=connect), self.seams(), \
                patch.object(execution, '_ordered_recovered', return_value={}), \
                patch.object(workspace, 'snapshot', return_value=receipt['snapshot']), \
                patch.object(workspace, 'git', return_value=b'synthetic unchanged raw index view'), \
                patch.object(graph, 'build', return_value={}), \
                patch.object(runtime, 'binding', return_value=self.new_source), \
                patch.object(runtime, 'collect', side_effect=lambda check: (None, receipt['cases'][next(
                    t for t in execution.PLAN if runtime.TASKS[t]['check'] == check)])):
            execution._revalidation_current(Path('/synthetic-evidence'), after)
            with patch.object(runtime, 'binding', return_value=self.old_source):
                with self.assertRaisesRegex(graph.GraphError, 'full source/index/case inventory changed'):
                    execution._revalidation_current(Path('/synthetic-evidence'), after)


if __name__ == '__main__':
    unittest.main()


class LifecycleProcessTests(unittest.TestCase):
    def test_owned_child_waits_for_actual_parent_acknowledgement(self):
        # Only the producer/source oracles are synthetic. SQLite INTENT/STARTED,
        # inherited lease, actual fresh process, pipes, acknowledgement and
        # child-authored result are the installed lifecycle implementation.
        from scripts.masterpiece import graph_lifecycle as life
        from scripts.masterpiece.test_graph_controller import lifecycle_request
        import os, select, subprocess, sys, json, tempfile
        from pathlib import Path
        for permit in (False,True):
            with self.subTest(permit=permit), tempfile.TemporaryDirectory() as temporary:
                directory=Path(temporary).resolve();runtime.initialize(directory)
                request=lifecycle_request();request['canonical_before']['node']=life.file_pin(Path(sys.executable).resolve())
                stable={'source':{'head':'a'*40,'manifest':[]},'modes':{},'controls':{}}
                request['canonical_before'].update(stable)
                with runtime.connect(directory,writable=True) as db:
                    life.initialize_tables(db)
                    db.execute(f'INSERT INTO {life.RECORDS} VALUES (?,?,?)',(request['id'],json.dumps(request),life.digest(request)))
                life.append_event(directory,request,'INTENT',{'stage':'CENTRAL_RUN','index':0,'request_sha256':life.digest(request)})
                operation,path=life.stage_paths(directory,request,0);path.mkdir(parents=True)
                ready_r,ready_w=os.pipe();permit_r,permit_w=os.pipe()
                with runtime.lease(directory,lifecycle_operation=request['id']) as lease:
                    launch={'kind':life.KIND,'id':request['id'],'request_sha256':life.digest(request),
                        'index':0,'stage':'CENTRAL_RUN','lease':life._lease_identity(lease),'parent':life.process_identity()}
                    life.write_new(path/'launch.json',launch)
                    code="""import sys,json
from pathlib import Path
sys.path.insert(0,sys.argv[1])
import scripts.masterpiece
scripts.masterpiece.__path__=[sys.argv[2],*scripts.masterpiece.__path__]
from scripts.masterpiece import graph_lifecycle as m
m.current_fence=lambda *a,**k: None
m.controls=lambda *a: {}
m.current_owner=lambda *a: None
m.tracked_snapshot=lambda *a: json.loads(sys.argv[8])
def producer(directory,record,path,lease):
    (path/'executed').write_text('explicit synthetic producer')
    return {'fixture_only':True}
m.producer=producer
m.owned_stage(Path(sys.argv[3]),sys.argv[4],0,int(sys.argv[5]),int(sys.argv[6]),int(sys.argv[7]))
"""
                    child=subprocess.Popen([sys.executable,'-I','-B','-c',code,str(Path(life.canonical.__file__).resolve().parents[2]),
                        str(Path(life.__file__).parent),str(directory),request['id'],str(lease),str(ready_w),str(permit_r),json.dumps(stable)],
                        pass_fds=(lease,ready_w,permit_r),start_new_session=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
                    os.close(ready_w);os.close(permit_r)
                    try:
                        self.assertTrue(select.select([ready_r],[],[],10)[0], 'owned child must announce before producer')
                        raw=os.read(ready_r,4096)
                        if not raw:
                            out,err=child.communicate();self.fail('owned child exited before handshake: '+err.decode())
                        owned=graph.strict_json(raw);self.assertFalse((path/'executed').exists())
                        if permit:
                            life.append_event(directory,request,'STARTED',{'owned':owned})
                            life.write_new(path/'ack.json',{'owned_sha256':life.digest(owned),
                                'request_sha256':life.digest(request),'stage':'CENTRAL_RUN','index':0})
                            os.write(permit_w,b'G')
                        os.close(permit_w);permit_w=None
                        stdout,stderr=child.communicate()
                        self.assertEqual(child.returncode,0 if permit else 1,stderr.decode())
                        self.assertEqual((path/'executed').exists(),permit)
                        self.assertEqual((path/'result.json').exists(),permit)
                        if permit:
                            result=life.load(path/'result.json')
                            self.assertEqual(result['origin'],{'kind':'ACKNOWLEDGED_CHILD_RESULT'})
                            self.assertEqual(result['owned_sha256'],life.digest(owned))
                            self.assertEqual(life.load(path/'before.json'),stable)
                    finally:
                        if child.poll() is None:
                            os.killpg(child.pid,9);child.communicate()
                        os.close(ready_r)
                        if permit_w is not None:os.close(permit_w)


    def test_central_producer_creates_exact_private_directory_and_refuses_reuse(self):
        from scripts.masterpiece import graph_lifecycle as life, central_verification
        import stat, tempfile
        with tempfile.TemporaryDirectory() as temporary:
            shared = Path(temporary).resolve()
            identifier = str(uuid.uuid4())
            request = {'id': identifier, 'stages': ['CENTRAL_RUN'], 'inputs': {},
                'canonical_before': {'central': {'source_sha256': 'a' * 64, 'state_sha256': 'b' * 64}}}
            record = {'request': request, 'stage_index': 0}
            output = shared / ('central-' + identifier)
            calls = []

            def run(root, directory, lock, *, source_sha256, state_sha256):
                self.assertEqual((root, directory, lock),
                    (graph.ROOT, output, shared / '.run-round.lock'))
                self.assertEqual((source_sha256, state_sha256), ('a' * 64, 'b' * 64))
                self.assertEqual(stat.S_IMODE(directory.lstat().st_mode), 0o700)
                self.assertEqual(list(directory.iterdir()), [])
                (directory / 'receipt.json').write_bytes(b'{"fixture":"central"}\n')
                calls.append('run')

            def validate(root, directory, *, receipt_sha256, require_current_source):
                self.assertEqual((root, directory, require_current_source), (graph.ROOT, output, True))
                self.assertEqual(receipt_sha256, hashlib.sha256((output / 'receipt.json').read_bytes()).hexdigest())
                calls.append('validate')
                return {'validated': 'central'}

            with patch.object(life, 'canonical_namespace', return_value=shared), \
                    patch.object(central_verification, 'run', side_effect=run), \
                    patch.object(central_verification, 'validate', side_effect=validate):
                result = life.producer(shared, record, shared / 'stage', -1)
                self.assertEqual(result['receipt'], life.file_pin(output / 'receipt.json'))
                self.assertEqual(result['validated_sha256'], life.digest({'validated': 'central'}))
                self.assertEqual(calls, ['run', 'validate'])
                with self.assertRaisesRegex(graph.GraphError, 'already exists'):
                    life.producer(shared, record, shared / 'stage', -1)
                linked = dict(request, id=str(uuid.uuid4()))
                (shared / ('central-' + linked['id'])).symlink_to(output, target_is_directory=True)
                with self.assertRaisesRegex(graph.GraphError, 'already exists'):
                    life.producer(shared, {'request': linked, 'stage_index': 0}, shared / 'stage', -1)
                self.assertEqual(calls, ['run', 'validate'])

    def test_control_publications_refuse_overlapping_canonical_runner_lock(self):
        from scripts.masterpiece import graph_lifecycle as life
        import tempfile
        with tempfile.TemporaryDirectory() as temporary:
            shared = Path(temporary).resolve()
            lock = shared / '.run-round.lock'
            lock.mkdir(mode=0o700)
            with patch.object(life, 'canonical_namespace', return_value=shared), \
                    patch.object(life.canonical, 'restart_fresh_generation') as fresh, \
                    patch.object(life.canonical, 'renew_audit_ledger') as ledger:
                for stage in ('FRESH_GENERATION', 'LEDGER_WRITE'):
                    with self.subTest(stage=stage):
                        record = {'request': {'id': str(uuid.uuid4()), 'stages': [stage],
                            'inputs': {}, 'canonical_before': {}}, 'stage_index': 0}
                        with self.assertRaisesRegex(life.canonical.ContractError, 'already held'):
                            life.producer(shared, record, shared / 'stage', -1)
                fresh.assert_not_called()
                ledger.assert_not_called()
                self.assertTrue(lock.is_dir())


class LifecycleRecoveryTests(unittest.TestCase):
    def test_g12_killed_writer_lock_recovery_and_replaced_lock_refusal(self):
        from scripts.masterpiece import graph_lifecycle as life
        import shutil, tempfile, traceback
        for stage in ('FRESH_GENERATION', 'LEDGER_WRITE'):
            with self.subTest(stage=stage), tempfile.TemporaryDirectory() as temporary:
                area = Path(temporary).resolve(); rounds = area / 'rounds'; rounds.mkdir()
                path = area / 'stage'; path.mkdir(); lock = rounds / '.run-round.lock'
                control = area / 'root' / (life.STATE_PATH if stage == 'FRESH_GENERATION' else life.LEDGER_PATH)
                control.parent.mkdir(parents=True); control.write_text('{"prior":true}\n')
                request = {'id': str(uuid.uuid4()), 'stages': [stage], 'inputs': {},
                    'control': {}, 'ownership': None}
                record = {'request': request, 'stage_index': 0, 'state': 'RUNNING'}
                launch = {'id': request['id'], 'request_sha256': life.digest(request),
                    'index': 0, 'stage': stage}
                life.write_new(path / 'launch.json', launch)
                life.write_new(path / 'before.json', {'source': {'head': 'a' * 40},
                    'modes': {}, 'controls': {}})
                ready_read, ready_write = os.pipe(); permit_read, permit_write = os.pipe()
                child = os.fork()
                if child == 0:
                    try:
                        os.close(ready_read); os.close(permit_write); os.setsid()
                        owned = {'process': life.process_identity(), 'launch_sha256': life.digest(launch)}
                        record['owned'] = owned
                        life.write_new(path / 'owned.json', owned)
                        os.write(ready_write, b'R'); os.close(ready_write)
                        if os.read(permit_read, 1) != b'G':
                            os._exit(74)
                        os.close(permit_read)
                        with life.canonical.ExclusiveLock(lock):
                            life.write_g12_lock_intent(record, path, lock)
                            life.canonical.atomic_json(control, {'produced': stage})
                            os._exit(73)  # Real atomic control write, before lock exit or producer result.
                    except BaseException:
                        (path / 'child-error.txt').write_text(traceback.format_exc())
                        os._exit(76)
                os.close(ready_write); os.close(permit_read)
                try:
                    self.assertEqual(os.read(ready_read, 1), b'R')
                    owned = life.load(path / 'owned.json'); record['owned'] = owned
                    life.write_new(path / 'ack.json', {'owned_sha256': life.digest(owned),
                        'request_sha256': life.digest(request), 'stage': stage, 'index': 0})
                    os.write(permit_write, b'G'); os.close(permit_write); permit_write = None
                    _, status = os.waitpid(child, 0); child = None
                    self.assertEqual(os.waitstatus_to_exitcode(status), 73,
                        (path / 'child-error.txt').read_text() if (path / 'child-error.txt').exists() else 'child failed')
                finally:
                    os.close(ready_read)
                    if permit_write is not None:
                        os.close(permit_write)
                    if child is not None:
                        os.killpg(child, 9); os.waitpid(child, 0)
                self.assertTrue(lock.is_dir())
                self.assertTrue((path / 'g12-lock-intent.json').is_file())
                self.assertFalse((path / 'result.json').exists())
                exact, inode = control.read_bytes(), control.stat().st_ino
                self.assertEqual(exact, life.canonical.canonical_bytes({'produced': stage}) + b'\n')
                with patch.object(life, 'canonical_namespace', return_value=rounds):
                    displaced = rounds / 'original-dead-lock'
                    lock.rename(displaced)
                    lock.mkdir(); (lock / 'owner').write_bytes((displaced / 'owner').read_bytes())
                    with self.assertRaisesRegex(graph.GraphError, 'replaced'):
                        life.retain_dead_g12_lock(record, path, required=True)
                    self.assertFalse((path / 'recovered-g12-lock').exists())
                    shutil.rmtree(lock); displaced.rename(lock)
                    life.retain_dead_g12_lock(record, path, required=True)
                    life.retain_dead_g12_lock(record, path, required=True)
                    self.assertFalse(lock.exists())
                    self.assertTrue((path / 'recovered-g12-lock' / 'owner').is_file())
                    self.assertFalse((path / 'result.json').exists())  # Retirement is not success or retry.
                    self.assertEqual((control.read_bytes(), control.stat().st_ino), (exact, inode))
                    life.runner_idle()

    def test_g12_afterimage_recovery_derives_exact_bytes_without_rewriting(self):
        from scripts.masterpiece import graph_lifecycle as life
        import tempfile,copy
        def git(root,*args):
            return subprocess.run(['git',*args],cwd=root,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE).stdout
        with tempfile.TemporaryDirectory() as temporary:
            root=Path(temporary).resolve()/'root';root.mkdir();evidence=root.parent/'evidence';evidence.mkdir()
            git(root,'init','-q');git(root,'config','user.email','fixture@example.invalid');git(root,'config','user.name','Fixture')
            (root/life.STATE_PATH).parent.mkdir(parents=True);(root/life.STATE_PATH).write_text('{"prior":1}\n')
            (root/life.LEDGER_PATH).write_text('{"fixture":true}\n');(root/'source').write_text('stable')
            git(root,'add','.');git(root,'commit','-qm','before')
            before=life.tracked_snapshot(root);path=evidence/'stage';path.mkdir()
            life.write_new(path/'before.json',before);life.write_new(path/'launch.json',{'index':0})
            value={'derived_by_explicit_canonical_fixture':True}
            raw=life.canonical.canonical_bytes(value)+b'\n';(root/life.STATE_PATH).write_bytes(raw)
            inode=(root/life.STATE_PATH).stat().st_ino
            record={'stage_index':0,'request':{'stages':['FRESH_GENERATION'],'inputs':{'reason':'fixture'},'control':{},'ownership':None}}
            with patch.object(life.graph,'ROOT',root),patch.object(life,'controls',return_value={}), \
                 patch.object(life,'current_owner',return_value=None), \
                 patch.object(life.canonical,'derive_fresh_generation',return_value=value,create=True) as derive:
                result=life.derive_g12_afterimage(evidence,record,path)
                self.assertEqual(result['value_sha256'],life.digest(value))
                self.assertEqual((root/life.STATE_PATH).read_bytes(),raw)
                self.assertEqual((root/life.STATE_PATH).stat().st_ino,inode)
                self.assertEqual(derive.call_args.kwargs['expected_head'],before['source']['head'])
                (root/life.STATE_PATH).write_text('{"forged":true}\n')
                with self.assertRaisesRegex(graph.GraphError,'exact canonically derived'):
                    life.derive_g12_afterimage(evidence,record,path)
                (root/life.STATE_PATH).write_bytes(raw);(root/'source').write_text('unrelated drift')
                with self.assertRaisesRegex(graph.GraphError,'unrelated source'):
                    life.derive_g12_afterimage(evidence,record,path)

    def test_legacy_control_writers_recover_exact_owned_publication_after_crash(self):
        """Real Git, acknowledged child, canonical writes and death; proof approvals are explicit fixtures."""
        import copy, tempfile, traceback
        from contextlib import ExitStack
        from scripts.masterpiece import graph_lifecycle as life
        cp = life.canonical
        def git(root, *args):
            return subprocess.run(['git', *args], cwd=root, check=True,
                stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout
        for stage in ('ANCHOR_ACTIVATE', 'REPEAT_ADVANCE', 'BOOTSTRAP_WRITE'):
            with self.subTest(stage=stage), tempfile.TemporaryDirectory(prefix='g01-legacy-publication-fixture-') as temporary:
                area=Path(temporary).resolve();root=area/'root';root.mkdir();directory=area/'evidence';directory.mkdir()
                path=directory/'stage';path.mkdir();rounds=directory/'rounds';rounds.mkdir();rd=rounds/'R001';rd.mkdir()
                state_path=root/life.STATE_PATH;state_path.parent.mkdir(parents=True)
                ledger_path=root/life.LEDGER_PATH;reachable=root/cp.CANONICAL_REACHABLE_PATH
                (root/'source').write_text('stable source')
                reachable.write_text('["source"]\n');ledger_path.write_text('{"version":1,"legacy":true}\n')
                anchor_path=directory/'anchor.json';reconciliation=directory/'reconciliation.json'
                reconciliation.write_text('{"fixture":"not canonical approval"}\n')
                source_sha=hashlib.sha256((root/'source').read_bytes()).hexdigest()
                git(root,'init','-q');git(root,'config','user.email','fixture@example.invalid');git(root,'config','user.name','Fixture')
                git(root,'add','.');git(root,'commit','-qm','exact original source')
                # The anchor's origin fingerprint is the canonical producer's own input, so
                # it must be computed from the very snapshot activate_anchor recomputes:
                # require_clean_snapshot's manifest is every tracked path minus
                # MUTABLE_CONTROL_OUTPUTS (state.json, audited_files.json) unioned with the
                # anchor's assigned paths -- i.e. 'source' AND the tracked canonical
                # reachable inventory, not 'source' alone.
                snapshot=cp.require_clean_snapshot(root,explicit_paths=['source'])
                source_digests={item['path']:item['sha256'] for item in snapshot['manifest']}
                assert source_digests['source']==source_sha
                anchor={'anchor_id':'fixture-anchor','question_fingerprint':'a'*64,
                    'origin':{'evidence_root':str(rd),'dispatch':{'path':'_dispatch.json'},
                        'audit_input_fingerprint':cp.audit_input_fingerprint(source_digests)},
                    'tasks':[{'assigned_paths':['source']}]}
                anchor_path.write_text(json.dumps(anchor))
                prior={'round':1,'known_open':[],'unchanged_user_field':{'keep':[1,2]},
                    'consecutive_zero_rounds':0,'next_round_plan':{'round':1,'mode':'fresh_sweep','status':'READY'}}
                if stage=='REPEAT_ADVANCE':
                    prior['masterpiece_control']={'active_anchor':{'path':str(anchor_path),'sha256':cp.sha256_file(anchor_path),
                        'anchor_id':anchor['anchor_id'],'question_fingerprint':anchor['question_fingerprint'],'first_repeat_round':1},
                        'r122_reconciliation':{'path':str(reconciliation),'sha256':cp.sha256_file(reconciliation)},
                        'qualified_repeats':[],'status':'ANCHOR_ACTIVE'}
                    prior['next_round_plan']={'round':1,'mode':'repeat_sweep','anchor_path':str(anchor_path),
                        'anchor_id':anchor['anchor_id'],'question_fingerprint':anchor['question_fingerprint'],'status':'READY'}
                cp.atomic_json(state_path,prior)
                git(root,'add','-A');git(root,'commit','-qm','exact original control')
                before=life.tracked_snapshot(root)
                dispatch={'round':1,'round_dir':str(rd),'source':{'head':before['source']['head'],
                    'pre_tree_fingerprint':'b'*64},'matrix_fingerprint':'c'*64,
                    'tasks':[{'id':'sweep','kind':'sweep','assigned_files':[{'path':'source'}]}]}
                cp.atomic_json(rd/'_dispatch.json',dispatch)
                receipt={'round':1,'dispatch':{'matrix_fingerprint':'c'*64},'source':{'pre_fingerprint':'d'*64}}
                cp.atomic_json(rd/'_qualification.json',receipt)
                dispatch_pin=life.file_pin(rd/'_dispatch.json')
                values={'SWEEP_RUN':{'round_dir':str(rd),'dispatch':dispatch_pin},
                    'ANCHOR_FREEZE':{'anchor':life.file_pin(anchor_path)},
                    'REPEAT_QUALIFY':{'qualification':life.file_pin(rd/'_qualification.json')}}
                request={'id':str(uuid.uuid4()),'stages':[stage,'SETTLE_LEDGER' if stage=='BOOTSTRAP_WRITE' else 'SETTLE_STATE'],
                    'inputs':{'reachable':life.file_pin(reachable),'reconciliation':life.file_pin(reconciliation)},'control':{},'ownership':None}
                record={'request':request,'stage_index':0,'state':'RUNNING'}
                launch={'id':request['id'],'request_sha256':life.digest(request),'index':0,'stage':stage}
                life.write_new(path/'launch.json',launch);life.write_new(path/'before.json',before)
                validated={'dispatch':dispatch,'artifact_root':rd,'finding_count':0,'reachable':['source'],
                    'source_digests':{'source':source_sha},'dispatch_sha256':dispatch_pin['sha256']}
                def fixture_witness(evidence,*args):
                    # Exact file/tree capture is real; this tiny declared proof is synthetic.
                    evidence.round(rd);evidence.file(anchor_path);evidence.file(reconciliation)
                    return copy.deepcopy(prior)
                def exact_before(_directory,_request,_index,value):
                    if value!=before:raise graph.GraphError('fixture predecessor changed')
                with ExitStack() as patches:
                    for target,name,replacement in [
                        (life.graph,'ROOT',root),(life,'controls',lambda *a:{}),(life,'current_owner',lambda *a:None),
                        (life,'canonical_namespace',lambda:rounds),(life,'previous_value',lambda rec,key:values[key]),
                        (life,'validate_stage_before',exact_before),(life,'_legacy_proof_witness',fixture_witness),
                        (cp,'validate_current_audit_coverage',lambda *a:None),(cp,'validate_reconciliation',lambda *a:{}),
                        (cp,'validate_anchor',lambda *a:copy.deepcopy(anchor)),
                        (cp,'validate_masterpiece_state',lambda *a,**k:copy.deepcopy(prior)),
                        (cp,'_validate_masterpiece_aggregate',lambda value,*a,**k:value),
                        (cp,'validate_qualification_receipt',lambda *a,**k:copy.deepcopy(receipt)),
                        (cp,'validate_historical_qualification_receipt',lambda *a,**k:copy.deepcopy(receipt)),
                        (cp,'validate_partition_dispatch',lambda *a,**k:validated),
                        (cp,'_validate_bootstrap_dispatch_contract',lambda *a:None),
                        (cp,'_validate_audit_ledger_bootstrap_contents',lambda value,**k:value),
                        (cp,'_bootstrap_artifact_inventory',lambda *a:[])]:
                        patches.enter_context(patch.object(target,name,replacement))
                    ready_r,ready_w=os.pipe();permit_r,permit_w=os.pipe()
                    child=os.fork()
                    if child==0:
                        try:
                            os.close(ready_r);os.close(permit_w);os.setsid()
                            owned={'process':life.process_identity(),'launch_sha256':life.digest(launch)}
                            life.write_new(path/'owned.json',owned);record['owned']=owned
                            os.write(ready_w,b'R');os.close(ready_w)
                            if os.read(permit_r,1)!=b'G':os._exit(74)
                            os.close(permit_r)
                            original=cp.atomic_json
                            def publish_then_die(target,value):
                                original(target,value)
                                os._exit(73)  # Genuine final atomic write, before producer result/lock exit.
                            cp.atomic_json=publish_then_die
                            with life.legacy_publication_boundary(directory,record,path):
                                life.producer(directory,record,path,-1)
                            os._exit(75)
                        except BaseException:
                            (path/'child-error.txt').write_text(traceback.format_exc())
                            os._exit(76)
                    os.close(ready_w);os.close(permit_r)
                    try:
                        self.assertEqual(os.read(ready_r,1),b'R')
                        owned=life.load(path/'owned.json');record['owned']=owned
                        life.write_new(path/'ack.json',{'owned_sha256':life.digest(owned),
                            'request_sha256':life.digest(request),'stage':stage,'index':0})
                        self.assertFalse((path/'control-publication-intent.json').exists())
                        os.write(permit_w,b'G');os.close(permit_w);permit_w=None
                        _,status=os.waitpid(child,0);child=None
                        self.assertEqual(os.waitstatus_to_exitcode(status),73,
                            (path/'child-error.txt').read_text() if (path/'child-error.txt').exists() else 'unexpected child exit')
                    finally:
                        os.close(ready_r)
                        if permit_w is not None:os.close(permit_w)
                        if child is not None:
                            os.killpg(child,9);os.waitpid(child,0)
                    self.assertFalse((path/'result.json').exists());self.assertFalse((path/'failure.json').exists())
                    target=ledger_path if stage=='BOOTSTRAP_WRITE' else state_path
                    exact=target.read_bytes();inode=target.stat().st_ino
                    result=life.derive_legacy_control_afterimage(directory,record,path)
                    self.assertEqual(target.read_bytes(),exact);self.assertEqual(target.stat().st_ino,inode)
                    self.assertEqual(result['value_sha256'],life.digest(json.loads(exact)))
                    if stage=='REPEAT_ADVANCE':
                        self.assertTrue((rounds/'.run-round.lock').is_dir())
                        (rounds/'.run-round.lock'/'foreign').write_text('extra')
                        with self.assertRaises((graph.GraphError,cp.ContractError)):
                            life.retain_dead_legacy_lock(directory,record,path)
                        (rounds/'.run-round.lock'/'foreign').unlink()
                        life.retain_dead_legacy_lock(directory,record,path)
                        life.retain_dead_legacy_lock(directory,record,path)
                        self.assertFalse((rounds/'.run-round.lock').exists())
                        self.assertTrue((path/'recovered-finalize-lock'/'owner').is_file())
                    produced={'id':request['id'],'request_sha256':life.digest(request),'stage':stage,'index':0,
                        'owned_sha256':life.digest(owned),'before':before,
                        'origin':{'kind':'DERIVED_CANONICAL_CONTROL_AFTERIMAGE'}}
                    life.write_new(path/'result.json',produced)
                    replay=dict(record,state='STAGE_COMPLETE',stage_index=1,result=life.file_pin(path/'result.json'))
                    self.assertEqual(life.derive_legacy_control_afterimage(directory,replay,path),result)
                    with self.assertRaises(graph.GraphError):
                        life.derive_legacy_control_afterimage(directory,dict(replay,result=None),path)
                    with patch.object(life,'process_alive',return_value=True),self.assertRaises(graph.GraphError):
                        life.derive_legacy_control_afterimage(directory,record,path)
                    target.chmod(0o755)
                    with self.assertRaises(graph.GraphError):life.derive_legacy_control_afterimage(directory,record,path)
                    target.chmod(0o644)
                    intent_path=path/'control-publication-intent.json';original_intent=intent_path.read_bytes()
                    altered=json.loads(original_intent)
                    if stage=='BOOTSTRAP_WRITE':altered['candidate']['bootstrap']['dispatch']['sha256']='f'*64
                    else:altered['candidate']['unchanged_user_field']={'forged_but_schema_valid':True}
                    forged=cp.canonical_bytes(altered['candidate'])+b'\n'
                    altered['after_sha256']=hashlib.sha256(forged).hexdigest()
                    cp.atomic_json(intent_path,altered);target.write_bytes(forged)
                    with self.assertRaises(graph.GraphError):life.derive_legacy_control_afterimage(directory,record,path)
                    intent_path.write_bytes(original_intent);target.write_bytes(exact)
                    (root/'source').write_text('unrelated drift')
                    with self.assertRaises(graph.GraphError):life.derive_legacy_control_afterimage(directory,record,path)
                    (root/'source').write_text('stable source')
                    (rd/'_dispatch.json').write_bytes((rd/'_dispatch.json').read_bytes()+b' ')
                    with self.assertRaises(graph.GraphError):life.derive_legacy_control_afterimage(directory,record,path)


# Real SQLite/event chains, private retained bytes/hashes and report validation.
# Original three-stage/owner authority, current graph/workspace and liveness are
# explicit synthetic seams; no actual graph selection, check run or publication.
class SourceRepairContinuationTests(unittest.TestCase):
    enclose = OrderedSourceRepairProofTests.enclose
    event = OrderedSourceRepairProofTests.event
    parse = OrderedSourceRepairProofTests.parse
    seams = OrderedSourceRepairProofTests.seams

    def setUp(self):
        OrderedSourceRepairProofTests.setUp(self)
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name).resolve()
        self.db.execute('ALTER TABLE attempts ADD COLUMN process_group INTEGER')
        self.failed['process_group'] = None
        self._artifacts(self.failed, b'{"original_failed_projection":true}', b'original failure')
        self.db.execute('UPDATE attempts SET report_sha=?,log_sha=? WHERE id=?',
            (self.failed['report_sha'], self.failed['log_sha'], self.failed['id']))
        failure = {'state': 'FAILED', 'log_sha256': self.failed['log_sha'],
                   'result_sha256': self.failed['report_sha'], 'missing_result': False}
        self.request['origin']['failed_attempt'] = self.failed
        self.request['origin']['failure_evidence'] = failure
        self.data = OrderedSourceRepairProofTests.enclose(self, self.request)
        recovery = self.ordered['decoded_progress']['recovery']
        recovery['failure_evidence'] = failure
        recovery['attempt_sha256'] = graph.digest(self.failed)
        recovery['source_repair']['request_sha256'] = self.data['request_sha']
        self.ordered['progress_sha'] = hashlib.sha256(json.dumps(self.ordered['decoded_progress'], sort_keys=True).encode()).hexdigest()
        self.event(execution.SOURCE_REPAIR_EVENT, self.data)
        self.add_attempt('GRAPH-PROJECTION', self.new_source, 'PASSED')
        self.adverse = self.add_attempt('GRAPH-RUNTIME', self.new_source, 'INDETERMINATE')
        self.db.commit()

    def _private(self, path, raw):
        path.write_bytes(raw)
        path.chmod(0o600)
        return hashlib.sha256(raw).hexdigest()

    def _artifacts(self, row, report, log):
        path = self.directory / row['id']
        path.mkdir(mode=0o700, exist_ok=True)
        row['log_sha'] = self._private(path / 'output.log', log)
        row['report_sha'] = self._private(path / 'result.json', report) if report is not None else None

    def add_attempt(self, task, source, state):
        row = {'id': str(uuid.uuid4()), 'task': task, 'binding': source, 'state': state,
               'exit_code': 0 if state == 'PASSED' else 1 if state == 'FAILED' else None,
               'report_sha': None, 'log_sha': None, 'process_group': None}
        cases = ['scripts.masterpiece.synthetic.' + task.replace('-', '_')]
        report = {'schema_version': 1, 'check': runtime.TASKS[task]['check'],
            'attempt': row['id'], 'binding': source, 'planned': cases, 'successes': cases if state == 'PASSED' else [],
            'tests_run': 1, 'failures': int(state != 'PASSED'), 'errors': 0, 'skipped': 0,
            'expected_failures': 0, 'unexpected_successes': 0}
        if task == 'GRAPH-RUNTIME':
            report['viewer_coexistence'] = {'schema_version': 1, 'state': 'PASSED', 'cold_start': True,
                'restart': True, 'samples': 2, 'observed_during_suite': True,
                'all_views_observed_during_suite': True, 'current_build_only': True,
                'explicit_freshness': True, 'errors': []}
        self._artifacts(row, None if state == 'INDETERMINATE' else json.dumps(report).encode(), b'actual synthetic check log')
        self.db.execute('INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?)', tuple(row.values()))
        self.event('CHECK_RESERVED', {'attempt': row['id'], 'task': task})
        self.db.execute('INSERT INTO graph_execution_checks VALUES (?,?,?)', (self.ids['execution'], row['id'], task))
        return row

    @_source_repair_contextmanager
    def connection(self, _directory, **_kwargs):
        # Exact SQL/event validation is real; storage path/lease authority is a
        # named seam so these tests never borrow a canonical evidence database.
        try:
            yield self.db
        except BaseException:
            if _kwargs.get('writable'):
                self.db.rollback()
            raise
        else:
            if _kwargs.get('writable'):
                self.db.commit()

    def control(self, _directory=None):
        return {'graph_execution_events': [list(v) for v in self.db.execute(
            'SELECT execution,seq,kind,previous_sha,sha FROM graph_execution_events ORDER BY rowid')],
            'attempts': [list(v) for v in self.db.execute('SELECT * FROM attempts ORDER BY rowid')],
            'graph_ordered_setup': [self.ordered['id'], self.ordered['progress_sha']],
            'unrelated': ['preserved']}

    @_source_repair_contextmanager
    def authority(self):
        with self.seams(), _SourceRepairStack() as stack:
            stack.enter_context(patch.object(runtime, 'connect', side_effect=self.connection))
            stack.enter_context(patch.object(runtime, 'rows', side_effect=lambda _d: [dict(v) for v in self.db.execute('SELECT * FROM attempts ORDER BY rowid')]))
            stack.enter_context(patch.object(runtime, 'artifact', side_effect=lambda _d, a, n: self.directory / a['id'] / n))
            stack.enter_context(patch.object(runtime, 'group_alive', return_value=False))
            stack.enter_context(patch.object(execution, '_ordered_recovered', return_value=self.ordered['decoded_progress']['recovery']))
            stack.enter_context(patch.object(execution, '_source_repair_control', side_effect=self.control))
            stack.enter_context(patch.object(execution, 'owned'))
            stack.enter_context(patch.object(execution, 'scope_record', return_value=(self.scope, self.scope_request)))
            stack.enter_context(patch.object(scopes, 'assert_closed'))
            stack.enter_context(patch.object(scopes, 'rows', return_value=[self.scope]))
            stack.enter_context(patch.object(repairs, 'recovery_epoch', return_value=self.epoch))
            stack.enter_context(patch.object(handoffs, 'assert_no_processes'))
            stack.enter_context(patch.object(execution, '_ordered_unresolved_attempts', return_value=[]))
            yield

    def next_data(self, source, adverse=None):
        previous = self.parse()
        proof = previous['revalidation']
        baseline = _SourceRepairCopy.deepcopy(proof['snapshot'])
        name = 'scripts/masterpiece/graph_execution.py'
        before = baseline['files'][name]
        old_raw = base64.b64decode(next(c['after_base64'] for c in proof['request']['capsule']['changes'] if c['path'] == name))
        new_raw = old_raw + b'\nnext exact independently reviewed correction'
        change = {'path': name, 'before': before, 'after': workspace.after_identity(new_raw, before, 'sha1'),
            'before_base64': base64.b64encode(old_raw).decode(), 'after_base64': base64.b64encode(new_raw).decode(),
            'dirty_preservation_review_required': name in baseline['dirty_paths']}
        attempt = adverse or self.adverse
        evidence = {'state': attempt['state'], 'log_sha256': attempt['log_sha'],
            'result_sha256': attempt['report_sha'], 'missing_result': attempt['report_sha'] is None}
        request = {'kind': execution.SOURCE_REPAIR_NEXT_KIND, 'id': str(uuid.uuid4()),
            'owner': self.base['owner'], 'reviewer': 'synthetic-independent-reviewer',
            'handoff': self.base['handoff'], 'seq': self.base['seq'], 'producer_sha256': '9' * 64,
            'observer_sha256': 'e' * 64,
            'origin': execution._source_repair_origin(self.ordered, previous, self.scope, previous['check_plan'], attempt, evidence),
            'baseline': baseline, 'capsule': {'schema_version': 1, 'baseline_sha256': graph.digest(baseline),
                'changes': [change], 'implementation_authority': False, 'completion_authority': False},
            'index_view_sha256': proof['request']['index_view_sha256'], 'control': self.control(),
            'exclusions': execution.SOURCE_REPAIR_EXCLUSIONS,
            'predecessor': execution._source_repair_predecessor(proof)}
        request['origin']['execution_seq'] = previous['seq']
        old = self.new_source
        self.new_source = source
        data = OrderedSourceRepairProofTests.enclose(self, request)
        self.new_source = old
        return data

    def pending(self, data):
        self.event(execution.SOURCE_REPAIR_PENDING, {k: data[k] for k in ('request', 'request_sha', 'review', 'review_sha')})
        return self.parse()

    def finish(self, data):
        self.event(execution.SOURCE_REPAIR_EVENT, data)
        return self.parse()

    def retained(self, data):
        request = json.loads(data['request'])
        paths = {'request': self.directory / ('ordered-source-repair-' + request['id'] + '.json'),
            'review': self.directory / ('review-' + request['id'] + '.json'),
            'receipt': self.directory / ('ordered-source-repair-observation-' + request['id'] + '.json'),
            'envelope': self.directory / ('envelope-' + request['id'] + '.json')}
        for key in ('request', 'review', 'receipt'):
            self._private(paths[key], data[key].encode())
        self._private(paths['envelope'], json.dumps(data).encode())
        return paths

    def test_two_successive_repairs_preserve_history_and_reset_only_current_segment(self):
        with self.authority():
            before = self.parse()
            rows = [dict(v) for v in self.db.execute('SELECT * FROM attempts')]
            data = self.next_data('f' * 64)
            pending = self.pending(data)
            self.assertTrue(execution.source_repair_pending(self.directory, self.ordered))
            self.assertEqual(pending['current_checks'], before['current_checks'])
            first = self.finish(data)
            self.assertEqual(first['current_checks'], [])
            self.assertEqual(first['checks'], before['checks'])
            self.assertEqual(first['events'][:-2], before['events'])
            self.assertFalse(execution.source_repair_pending(self.directory, self.ordered))
            failed_again = self.add_attempt('GRAPH-PROJECTION', 'f' * 64, 'FAILED')
            next_data = self.next_data('8' * 64, failed_again)
            self.pending(next_data)
            second = self.finish(next_data)
            self.assertEqual(second['check_plan']['source'], '8' * 64)
            self.assertEqual(second['current_checks'], [])
            self.assertEqual(len(second['source_repairs']), 3)
            self.assertEqual(second['events'][:len(first['events'])], first['events'])
            self.assertEqual([dict(v) for v in self.db.execute('SELECT * FROM attempts')][:len(rows)], rows)
            self.assertFalse(execution.source_repair_pending(self.directory, self.ordered))

    def test_continuation_refuses_wrong_predecessor_scope_owner_failure_and_extra_paths(self):
        with self.authority():
            data = self.next_data('f' * 64)
            item = self.parse()
            for variant in ('predecessor', 'owner', 'seq', 'head', 'index', 'outside', 'missing', 'passed', 'ceiling'):
                request = json.loads(data['request'])
                if variant == 'predecessor': request['predecessor']['receipt_sha256'] = '0' * 64
                elif variant == 'owner': request['owner'] = 'other-owner'
                elif variant == 'seq': request['seq'] = 1
                elif variant == 'head': request['origin']['execution_head'] = '0' * 64
                elif variant == 'index': request['baseline']['git']['inputs']['index']['sha256'] = '0' * 64
                elif variant == 'outside': request['baseline']['files']['outside.txt']['sha256'] = '0' * 64
                elif variant == 'missing': request['origin']['failure_evidence']['missing_result'] = False
                elif variant == 'passed': request['origin']['failed_attempt']['state'] = 'PASSED'
                else: request['capsule']['changes'][0]['path'] = 'apps/portal/src/unapproved.ts'
                with self.subTest(variant=variant), self.assertRaises(graph.GraphError):
                    execution._source_repair_request_v2(request, self.base, self.scope, item['check_plan'],
                        item['head'], item['seq'], self.ordered, self.adverse, item['revalidation'])
            stale = self.add_attempt('GRAPH-RUNTIME', self.new_source, 'INDETERMINATE')
            item = self.parse()
            with self.assertRaises(graph.GraphError):
                execution._source_repair_pending_envelope({k: data[k] for k in ('request','request_sha','review','review_sha')},
                    self.base, self.scope, item['check_plan'], item['head'], item['seq'], self.db,
                    item['current_checks'], item['revalidation'])
            self.assertEqual(stale['state'], 'INDETERMINATE')

            # The follow-on origin may be a definite FAILED Runtime with its
            # real retained report, rather than an absent-result interruption.
            failed = self.add_attempt('GRAPH-RUNTIME', self.new_source, 'FAILED')
            report = json.loads((self.directory / failed['id'] / 'result.json').read_bytes())
            with patch.object(runtime, 'collect', return_value=([], report['planned'])):
                evidence = repairs.failure_evidence(self.directory, failed, self.new_source)
            self.assertFalse(evidence['missing_result'])
            data = self.next_data('f' * 64, failed)
            item = self.parse()
            pending = execution._source_repair_pending_envelope(
                {k: data[k] for k in ('request', 'request_sha', 'review', 'review_sha')},
                self.base, self.scope, item['check_plan'], item['head'], item['seq'], self.db,
                item['current_checks'], item['revalidation'])
            self.assertEqual(pending['request']['origin']['failure_evidence'], evidence)

            # Exercise the newly reviewed finite image boundary separately
            # from origin authority: only the exact controller test leaf is
            # added; outside bytes, index, modes and historical V1 stay strict.
            request = _SourceRepairCopy.deepcopy(pending['request'])
            name = 'scripts/masterpiece/test_graph_controller.py'
            old_raw, new_raw = b'original controller fixture\n', b'reviewed controller fixture\n'
            before = workspace.after_identity(old_raw, None, 'sha1')
            request['baseline']['files'][name] = before
            request['capsule']['baseline_sha256'] = graph.digest(request['baseline'])
            change = {'path': name, 'before': before,
                'after': workspace.after_identity(new_raw, before, 'sha1'),
                'before_base64': base64.b64encode(old_raw).decode(),
                'after_base64': base64.b64encode(new_raw).decode(),
                'dirty_preservation_review_required': False}
            request['capsule']['changes'] = [change]
            expected = _SourceRepairCopy.deepcopy(request['baseline'])
            expected['files'][name] = change['after']
            self.assertEqual(execution._source_repair_images(request), expected)
            for variant in ('sibling', 'mixed-outside', 'bytes', 'mode', 'v1'):
                changed = _SourceRepairCopy.deepcopy(request)
                if variant == 'sibling':
                    changed['capsule']['changes'][0]['path'] = 'scripts/masterpiece/test_graph_scopes.py'
                elif variant == 'mixed-outside':
                    extra = {**change, 'path': 'outside.txt'}
                    changed['capsule']['changes'] = sorted([change, extra], key=lambda c: c['path'])
                elif variant == 'bytes':
                    changed['capsule']['changes'][0]['after_base64'] = base64.b64encode(b'unreviewed').decode()
                elif variant == 'mode':
                    changed['capsule']['changes'][0]['after']['mode'] = 0o600
                else:
                    changed['kind'] = execution.SOURCE_REPAIR_KIND
                with self.subTest(controller_ceiling=variant), self.assertRaises(graph.GraphError):
                    execution._source_repair_images(changed)

    def test_pending_fences_checks_completion_and_unrelated_control(self):
        with self.authority():
            data = self.next_data('f' * 64)
            request = json.loads(data['request'])
            self.pending(data)
            expected = execution.source_repair_publication_control(self.directory, request, data['request_sha'], data['review_sha'])
            self.assertEqual(expected, self.control())
            with self.assertRaisesRegex(graph.GraphError, 'RECONCILE_ORDERED_SOURCE_REPAIR'):
                execution.check_context(self.directory, self.ids['execution'], self.base['owner'], self.base['handoff'], 0)
            with self.assertRaisesRegex(graph.GraphError, 'pending source repair'):
                execution.revalidation_completion(self.directory, self.new_source, {})
            drift = self.control(); drift['unrelated'] = ['changed']
            with patch.object(execution, '_source_repair_control', return_value=drift), self.assertRaisesRegex(graph.GraphError, 'one pending event'):
                execution.source_repair_publication_control(self.directory, request, data['request_sha'], data['review_sha'])
            with self.assertRaisesRegex(graph.GraphError, 'exact reviewed pending'):
                execution.source_repair_publication_control(self.directory, request, data['request_sha'], '0' * 64)

    def test_begin_replays_same_pending_after_partial_publication_without_reusing_before_source(self):
        with self.authority():
            data = self.next_data('f' * 64)
            paths = self.retained(data)
            prior = self.parse()
            arguments = (self.directory, self.base['owner'], self.base['handoff'], 0, self.ids['execution'],
                paths['request'], data['request_sha'], paths['review'], data['review_sha'])
            with patch.object(execution, '_correction_lease', side_effect=lambda _d: nullcontext()), \
                    patch.object(execution, 'check_context', return_value=(prior, prior['check_plan'])), \
                    patch.object(execution, '_source_repair_current'):
                first = execution.source_repair_begin(*arguments)
            self.db.commit()
            rows = list(self.db.execute('SELECT * FROM graph_execution_events'))
            # A known prefix is the external publisher's responsibility. The
            # resumed BEGIN must not demand prepublication graph/workspace bytes.
            with patch.object(execution, '_correction_lease', side_effect=lambda _d: nullcontext()), \
                    patch.object(execution, 'check_context', side_effect=AssertionError('old before-source must not be re-read')), \
                    patch.object(execution, '_source_repair_current', side_effect=AssertionError('partial prefix is not the old source')):
                second = execution.source_repair_begin(*arguments)
            self.assertEqual(second, first)
            self.assertEqual(list(self.db.execute('SELECT * FROM graph_execution_events')), rows)
            self.assertEqual(set(first), {'execution','pending_head','pending_seq','request_sha256','review_sha256'})
            changed = json.loads(data['review']); changed['producer_assessment'] += ' changed'
            raw = json.dumps(changed).encode(); new_sha = self._private(paths['review'], raw)
            arguments = (*arguments[:-1], new_sha)
            with patch.object(execution, '_correction_lease', side_effect=lambda _d: nullcontext()), self.assertRaisesRegex(graph.GraphError, 'another request/review'):
                execution.source_repair_begin(*arguments)

    def test_record_exact_pending_proof_and_identical_lost_ack_reuse(self):
        with self.authority():
            data = self.next_data('f' * 64)
            paths = self.retained(data)
            self.pending(data); self.db.commit()
            snapshot = json.loads(data['receipt'])['snapshot']
            with patch.object(execution, '_correction_lease', side_effect=lambda _d: nullcontext()), \
                    patch.object(execution, 'validate_logs'), \
                    patch.object(repairs, 'recovery_epoch', return_value=self.epoch), \
                    patch.object(workspace, 'snapshot', return_value=snapshot), \
                    patch.object(workspace, 'git', return_value=b'synthetic unchanged raw index view'):
                args = (self.directory, self.base['owner'], self.base['handoff'], 0, self.ids['execution'],
                        paths['envelope'], data['request_sha'], data['review_sha'])
                result = execution.record_source_repair(*args)
                self.db.commit()
                rows = list(self.db.execute('SELECT * FROM graph_execution_events'))
                repeated = execution.record_source_repair(*args)
                self.assertFalse(result['reused']); self.assertTrue(repeated['reused'])
                self.assertEqual(list(self.db.execute('SELECT * FROM graph_execution_events')), rows)
                self.assertEqual(self.parse()['current_checks'], [])
                (self.directory / self.adverse['id'] / 'result.json').write_bytes(b'late result after recorded proof')
                with self.assertRaisesRegex(graph.GraphError, 'adverse artifacts'):
                    execution.record_source_repair(*args)
                self.assertEqual(list(self.db.execute('SELECT * FROM graph_execution_events')), rows)

    def test_newest_full_pair_completes_while_old_failed_segments_remain_failed(self):
        with self.authority():
            data = self.next_data('f' * 64)
            self.pending(data); self.finish(data)
            with self.assertRaisesRegex(graph.GraphError, 'current segment joined checks'):
                execution.revalidation_completion(self.directory, 'f' * 64, {})
            projection = self.add_attempt('GRAPH-PROJECTION', 'f' * 64, 'PASSED')
            runtime_row = self.add_attempt('GRAPH-RUNTIME', 'f' * 64, 'PASSED')
            self.db.commit()
            receipt = json.loads(data['receipt'])
            linked = {'GRAPH-PROJECTION': projection['id'], 'GRAPH-RUNTIME': runtime_row['id']}
            with patch.object(workspace, 'snapshot', return_value=receipt['snapshot']), \
                    patch.object(workspace, 'git', return_value=b'synthetic unchanged raw index view'), \
                    patch.object(graph, 'build', return_value={}), \
                    patch.object(runtime, 'binding', return_value='f' * 64), \
                    patch.object(runtime, 'collect', side_effect=lambda check: (None, receipt['cases'][next(
                        t for t in execution.PLAN if runtime.TASKS[t]['check'] == check)])):
                execution.revalidation_completion(self.directory, 'f' * 64, linked)
                with self.assertRaisesRegex(graph.GraphError, 'standalone receipts'):
                    execution.revalidation_completion(self.directory, 'f' * 64,
                        {**linked, 'GRAPH-PROJECTION': self.original_links[0]['attempt']})
                (self.directory / self.adverse['id'] / 'result.json').write_bytes(b'fabricated result')
                with self.assertRaisesRegex(graph.GraphError, 'adverse artifacts'):
                    execution._source_repair_current(self.directory, self.parse())
            self.assertEqual(dict(self.db.execute('SELECT * FROM attempts WHERE id=?', (self.failed['id'],)).fetchone())['state'], 'FAILED')
            self.assertEqual(dict(self.db.execute('SELECT * FROM attempts WHERE id=?', (self.adverse['id'],)).fetchone())['state'], 'INDETERMINATE')

    def test_late_missing_result_appearance_refuses_commit_and_preserves_pending(self):
        with self.authority():
            data = self.next_data('f' * 64)
            paths = self.retained(data)
            self.pending(data); self.db.commit()
            pending = self.parse()
            snapshot = json.loads(data['receipt'])['snapshot']
            original = execution._source_repair_published_bytes
            calls = []
            def during_terminal_workspace(proof):
                original(proof)
                calls.append(True)
                if len(calls) == 2:
                    # Appears after the earlier failure replay, inside the final
                    # workspace fence immediately preceding event insertion.
                    (self.directory / self.adverse['id'] / 'result.json').write_bytes(b'late fabricated result')
            with patch.object(execution, '_correction_lease', side_effect=lambda _d: nullcontext()), \
                    patch.object(execution, 'validate_logs'), \
                    patch.object(workspace, 'snapshot', return_value=snapshot), \
                    patch.object(workspace, 'git', return_value=b'synthetic unchanged raw index view'), \
                    patch.object(execution, '_source_repair_published_bytes', side_effect=during_terminal_workspace):
                with self.assertRaisesRegex(graph.GraphError, 'adverse artifacts'):
                    execution.record_source_repair(self.directory, self.base['owner'], self.base['handoff'], 0,
                        self.ids['execution'], paths['envelope'], data['request_sha'], data['review_sha'])
            self.assertEqual(len(calls), 2)
            self.assertEqual(self.parse(), pending)
            self.assertTrue(execution.source_repair_pending(self.directory, self.ordered))

class RuntimeViewerEvidenceTests(unittest.TestCase):
    """Registered runtime execution requires complete, safely diagnosed viewer evidence."""
    def setUp(self):
        directory = tempfile.TemporaryDirectory(prefix="brightpath-viewer-coverage-")
        self.addCleanup(directory.cleanup)
        self.viewer = check_worker.LiveViewer(Path(sys.executable), Path(directory.name))
        self.viewer.url = "http://127.0.0.1:4317"
        self.viewer.cold_start = self.viewer.restart = self.viewer.suite_started = True

    def payload(self, states, collection=None):
        return {"read_only": True,
                "renderer": {"input_sha256": "a" * 64, "server_state": "CURRENT_BUILD", "state": "CURRENT_BUILD"},
                "collection": collection,
                "views": {name: {"state": states.get(name, "observed"), "error": None,
                                  "schedule": "collecting" if name == "graph" else "queued",
                                  "value": None if states.get(name) == "starting" else
                                           {"observed_at": "2026-01-01T00:00:00+00:00"}}
                          for name in check_worker.VIEWER_VIEWS}}

    def finish_with(self, payload):
        with patch.object(self.viewer, "_request", return_value=payload):
            self.viewer._sample()
            return self.viewer.finish()

    def diagnostic(self, report):
        prefix = "viewer views were never observed during suite: "
        self.assertEqual(len(report["errors"]), 1)
        self.assertTrue(report["errors"][0].startswith(prefix))
        return json.loads(report["errors"][0][len(prefix):])

    def test_incomplete_initial_round_names_exact_missing_views_without_changing_receipt(self):
        report = self.finish_with(self.payload({name: "starting" for name in ("graph", "overview", "authority")},
            {"expensive_active": "graph", "initial_round_remaining": 3}))
        self.assertEqual(set(report), check_worker.VIEWER_REPORT_FIELDS)
        self.assertTrue(check_worker.viewer_report_shape_valid(report))
        self.assertFalse(check_worker.viewer_report_valid(report))
        self.assertEqual(report["state"], "FAILED")
        self.assertTrue(report["observed_during_suite"])
        self.assertTrue(report["explicit_freshness"])
        self.assertFalse(report["all_views_observed_during_suite"])
        self.assertEqual(self.diagnostic(report), {
            "missing_views": ["authority", "graph", "overview"],
            "last_views": {"authority": {"state": "starting", "schedule": "queued"},
                           "graph": {"state": "starting", "schedule": "collecting"},
                           "overview": {"state": "starting", "schedule": "queued"}},
            "collection": {"expensive_active": "graph", "initial_round_remaining": 3}})

    def test_stale_and_presuite_observations_do_not_supply_missing_coverage(self):
        self.viewer.suite_started = False
        with patch.object(self.viewer, "_request", return_value=self.payload({})):
            self.viewer._sample()
        self.viewer.suite_started = True
        report = self.finish_with(self.payload({"overview": "stale"}))
        self.assertFalse(check_worker.viewer_report_valid(report))
        diagnostic = self.diagnostic(report)
        self.assertEqual(diagnostic["missing_views"], ["overview"])
        self.assertEqual(diagnostic["last_views"], {"overview": {"state": "stale", "schedule": "queued"}})

    def test_independently_observed_views_preserve_existing_union_acceptance(self):
        for observed in check_worker.VIEWER_VIEWS:
            payload = self.payload({name: "observed" if name == observed else "stale"
                                    for name in check_worker.VIEWER_VIEWS})
            with patch.object(self.viewer, "_request", return_value=payload):
                self.viewer._sample()
        report = self.finish_with(self.payload({name: "stale" for name in check_worker.VIEWER_VIEWS}))
        self.assertTrue(check_worker.viewer_report_valid(report))
        self.assertEqual(set(report), check_worker.VIEWER_REPORT_FIELDS)
        self.assertEqual(report["errors"], [])

    def test_missing_view_diagnostics_exclude_arbitrary_values_and_unvalidated_metadata(self):
        payload = self.payload({name: "stale" for name in check_worker.VIEWER_VIEWS},
            {"expensive_active": {"private": "DO_NOT_RETAIN"}, "initial_round_remaining": True,
             "private": "DO_NOT_RETAIN"})
        for slot in payload["views"].values():
            slot.update(schedule=["DO_NOT_RETAIN"], private="DO_NOT_RETAIN")
            slot["value"]["private"] = "DO_NOT_RETAIN"
        report = self.finish_with(payload)
        diagnostic = self.diagnostic(report)
        self.assertFalse(check_worker.viewer_report_valid(report))
        self.assertEqual(diagnostic["missing_views"], sorted(check_worker.VIEWER_VIEWS))
        self.assertEqual(diagnostic["collection"], {"expensive_active": None, "initial_round_remaining": None})
        self.assertTrue(all(item["schedule"] is None for item in diagnostic["last_views"].values()))
        self.assertNotIn("DO_NOT_RETAIN", json.dumps(report))
        self.assertLess(len(report["errors"][0]), 1000)

