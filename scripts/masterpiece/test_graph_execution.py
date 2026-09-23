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
