"""Joined integration tests; real copied protocol, explicitly synthetic TCB.

No import-time fixture execution or dependency on earlier temporary scripts.
The copied four-case registry and synthetic review judgments do not approve the
installed product. Integration never recursively invokes its enclosing suite.
Fixtures and complete command transcripts are retained for independent review.
"""
import argparse
import ast
import base64
from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import stat
import sqlite3
import subprocess
import sys
import tempfile
import time
import threading
import unittest
from unittest.mock import patch


REPOSITORY_ROOT = Path(__file__).resolve().parents[2]


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':')).encode()


CASES = ['test_value_is_integer', 'test_artifact_matches_spec',
         'test_authority_stays_engineering', 'test_value_is_bounded']
EXPECTED = sorted('scripts.masterpiece.fixture_checks.FixtureChecks.' + name for name in CASES)
CHECKER = '''import json
from pathlib import Path
import unittest
ROOT = Path(__file__).resolve().parents[2]
class FixtureChecks(unittest.TestCase):
    def spec(self):
        return json.loads((ROOT / 'scripts/masterpiece/fixture_spec.json').read_text())
    def test_value_is_integer(self):
        self.assertIs(type(self.spec()['value']), int)
    def test_artifact_matches_spec(self):
        self.assertEqual(int((ROOT / 'scripts/masterpiece/fixture_value.txt').read_text()), self.spec()['value'])
    def test_authority_stays_engineering(self):
        self.assertEqual(self.spec()['authority'], 'engineering')
    def test_value_is_bounded(self):
        self.assertIn(self.spec()['value'], (0, 1))
'''


# The copied corpus substitutes only provider/profile/service observations. The
# installed admission and bridge source bytes, native producer, SQLite grants,
# review checks, custody checks, and scope consumers still run in fresh CLI processes.
SYNTHETIC_NATIVE_BOUNDARY = """import os
from pathlib import Path
from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_ge_bridge as bridge

PROJECT_ID = 'brightpath-native-fixture'
SERVICE = {'fixture': 'owned-synthetic-service'}
RESULT = b'{"synthetic_both":true}'

def profile():
    return {'binding': {'profiles_sha256': '2' * 64},
            'policy': {'fixture': 'reviewed-synthetic-decision-policy'}}

def service_profile(binding, dual):
    if binding != SERVICE or dual != profile():
        raise graph.GraphError('fixture service/profile changed')
    return 'fixture-only-loopback'

def service_status(binding):
    if binding != SERVICE:
        raise graph.GraphError('fixture service binding changed')
    return {'synthetic': True}

def replay(attempt_directory, dual_request, *, expected_request_sha256, expected_result_sha256, advisory=False):
    # This is a closed synthetic provider boundary, never a genuine BOTH receipt.
    if advisory is not True:
        raise graph.GraphError('fresh native advice must be read in advisory mode')
    attempt = Path(attempt_directory)
    if (not attempt.is_absolute() or attempt != attempt.resolve(strict=True)
            or not attempt.is_dir() or attempt.stat().st_uid != os.getuid()
            or attempt.stat().st_mode & 0o077
            or {path.name for path in attempt.iterdir()} != {'INTENT.json', 'RESULT.json'}):
        raise graph.GraphError('fixture native consultation custody changed')
    intent = graph.strict_json(bridge._transport_private_bytes(attempt / 'INTENT.json'))
    result = bridge._transport_private_bytes(attempt / 'RESULT.json', expected_result_sha256)
    if (graph.digest(dual_request) != expected_request_sha256
            or intent != {'request': dual_request, 'request_sha256': expected_request_sha256,
                          'manifest_sha256': bridge.DUAL_MANIFEST_SHA256}
            or result != RESULT):
        raise graph.GraphError('fixture native consultation pins changed')
    return graph.strict_json(result)


from contextlib import contextmanager
from unittest.mock import patch
from scripts.masterpiece import graph_admission, graph_execution
ORIGINAL_WORKER_COMMAND = graph_execution.worker_command

@contextmanager
def observations():
    with patch.object(graph_admission, '_native_profile', side_effect=profile), \\
            patch.object(bridge, '_config', return_value={'projectId': PROJECT_ID}), \\
            patch.object(bridge, '_transport_service_profile', side_effect=service_profile), \\
            patch.object(bridge, '_transport_service_status', side_effect=service_status), \\
            patch.object(bridge, 'native_dual_replay', side_effect=replay):
        yield

WORKER_WRAPPER = 'import sys\\nsys.path.insert(0, sys.argv.pop(1))\\nfrom scripts.masterpiece import graph_execution\\nfrom scripts.masterpiece import fixture_native_boundary as native\\nwith native.observations():\\n    raise SystemExit(graph_execution.main())\\n'

def worker_command(directory, key, dispatch, descriptors):
    import sys
    original = ORIGINAL_WORKER_COMMAND(directory, key, dispatch, descriptors)
    expected = [sys.executable, '-I', '-B', str(Path(graph_execution.__file__).resolve()), 'worker']
    if original[:5] != expected:
        raise graph.GraphError('fixture execution launch contract changed')
    # Preserve real worker arguments, handshake, lease descriptors and publisher.
    return original[:3] + ['-c', WORKER_WRAPPER, str(graph.ROOT)] + original[4:]
"""


class ProtocolFixture:
    def __init__(self, test, original):
        self.test = test
        self.original = original.resolve()
        self.base = Path(tempfile.mkdtemp(prefix='brightpath-selfcontained-integration-')).resolve()
        self.root, self.evidence = self.base / 'corpus', self.base / 'evidence'
        self.root.mkdir()
        self.evidence.mkdir(mode=0o700)
        self.env = {'PATH': os.environ['PATH'], 'PYTHONDONTWRITEBYTECODE': '1',
                    'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': '/dev/null'}
        self.sequence = 0
        self.quarantined = False
        enclosing = sys.modules.get('scripts.masterpiece.engineering_graph_runtime')
        self.ancestor_leases = tuple(getattr(enclosing, 'INHERITED_LEASES', ()))
        self.test.assertEqual(len(self.ancestor_leases), len(set(self.ancestor_leases)))
        for descriptor in self.ancestor_leases:
            self.test.assertIs(type(descriptor), int)
            self.test.assertGreaterEqual(descriptor, 0)
            os.fstat(descriptor)
        self.inputs = {}
        print('RETAINED_PROTOCOL_FIXTURE ' + str(self.base), flush=True)
        self.build()

    def copy(self, relative):
        source = self.original / relative
        if source.is_file():
            self.test.assertFalse(source.is_symlink())
            before = source.stat()
            raw = source.read_bytes()
            self.test.assertEqual(source.stat(), before, 'source changed during capture')
            identity = {'sha256': digest(raw), 'mode': stat.S_IMODE(before.st_mode)}
            if str(relative) in self.inputs:
                self.test.assertEqual(self.inputs[str(relative)], identity, 'repeated source capture changed')
            self.inputs[str(relative)] = identity
            destination = self.root / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(raw)
            destination.chmod(identity['mode'])
            self.test.assertEqual(destination.read_bytes(), raw)
            self.test.assertEqual(stat.S_IMODE(destination.stat().st_mode), identity['mode'])

    def save(self, name, value):
        path = self.evidence / name
        with path.open('xb') as stream:
            stream.write(canonical(value))
        return path

    def private(self, name, raw):
        path = self.evidence / name
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), 'wb') as stream:
            stream.write(raw)
        return path

    def build(self):
        folder = self.original / 'scripts/masterpiece'
        self.test.assertTrue((folder / 'engineering_graph.py').is_file())
        for source in folder.glob('*.py'):
            if not source.name.startswith('test_') and source.name != 'graph_dashboard.py':
                self.copy(source.relative_to(self.original))
        for source in folder.glob('*.json'):
            self.copy(source.relative_to(self.original))
        tree = ast.parse((folder / 'engineering_graph.py').read_text())
        build = next(item for item in tree.body if isinstance(item, ast.FunctionDef) and item.name == 'build')
        paths = next(ast.literal_eval(item.value) for item in build.body if isinstance(item, ast.Assign)
                     and any(isinstance(target, ast.Name) and target.id == 'paths' for target in item.targets))
        for relative in paths.values():
            self.copy(relative)
        catalogue_path = self.root / 'scripts/masterpiece/engineering-graph.json'
        catalogue = json.loads(catalogue_path.read_bytes())
        for task in catalogue['tasks']:
            for reference in task['trace'].values():
                self.copy(reference['path'])
        for relative, identity in self.inputs.items():
            source = self.original / relative
            self.test.assertEqual(digest(source.read_bytes()), identity['sha256'], 'source changed across fixture capture')
            self.test.assertEqual(stat.S_IMODE(source.stat().st_mode), identity['mode'])
        # This copied protocol corpus intentionally carries no real product
        # catalogue or semantic approval; do not inherit the live terminal seed.
        from scripts.masterpiece.test_graph_product_tasks import unresolved_blueprint_fixture
        from scripts.masterpiece import build_blueprint_task_catalog as chapter_catalogue
        unresolved_blueprint_fixture(self.root)
        (self.root / chapter_catalogue.CATALOG_PATH).write_bytes(chapter_catalogue.catalogue_bytes(self.root))
        target = next(task for task in catalogue['tasks'] if task['id'] == 'GRAPH-COMPLETION')
        self.test.assertEqual(target['requires'], ['GRAPH-TASKS'])
        target['priority'] = 1000
        target['write_paths'] = ['scripts/masterpiece/fixture_spec.json', 'scripts/masterpiece/fixture_value.txt']
        catalogue_path.write_bytes(canonical(catalogue))
        self.spec = self.root / target['write_paths'][0]
        self.value = self.root / target['write_paths'][1]
        self.spec.write_bytes(canonical({'value': 0, 'authority': 'engineering'}))
        self.value.write_bytes(b'0\n')
        (self.root / 'scripts/masterpiece/fixture_checks.py').write_text(CHECKER)
        worker = self.root / 'scripts/masterpiece/graph_check_worker.py'
        source = worker.read_text()
        installed_worker_sha256 = digest(source.encode())
        self.test.assertNotIn('SYNTHETIC_PROTOCOL_FIXTURE', source,
                              'installed runtime worker must never have a fixture viewer bypass')
        assignment = next(item for item in ast.parse(source).body if isinstance(item, ast.Assign)
                          and any(isinstance(target, ast.Name) and target.id == 'CHECKS' for target in item.targets))
        lines = source.splitlines(keepends=True)
        registry = {key: ['scripts.masterpiece.fixture_checks'] for key in ('graph-projection-v1', 'graph-runtime-v1')}
        fixture_marker = '''CHECKS = {registry!r}
SYNTHETIC_PROTOCOL_FIXTURE = True
SYNTHETIC_VIEWER_REPORT = {{
    "schema_version": 1, "state": "PASSED", "cold_start": True, "restart": True,
    "samples": 2, "observed_during_suite": True, "all_views_observed_during_suite": True,
    "current_build_only": True, "explicit_freshness": True, "errors": [],
}}
'''.format(registry=registry)
        patched = ''.join(lines[:assignment.lineno - 1]) + fixture_marker + ''.join(lines[assignment.end_lineno:])
        variants = [('    viewer = None\n    if args.check == "graph-runtime-v1":\n        if args.evidence_dir is None or args.node_executable is None:\n            raise ValueError("full runtime verification requires fixed viewer evidence and Node inputs")\n        viewer = LiveViewer(args.node_executable, runtime.safe_directory(args.evidence_dir))\n        viewer.start()\n        viewer.mark_suite_started()\n    result = unittest.TextTestRunner(verbosity=2, resultclass=Result).run(suite)\n    viewer_report = viewer.finish() if viewer is not None else None\n', '    viewer = None\n    viewer_report = None\n    if args.check == "graph-runtime-v1":\n        if SYNTHETIC_PROTOCOL_FIXTURE:\n            # This byte-modified, separately committed temporary corpus has no dashboard assets.\n            # Its source binding cannot be used as installed GRAPH-RUNTIME evidence.\n            viewer_report = dict(SYNTHETIC_VIEWER_REPORT)\n        else:\n            if args.evidence_dir is None or args.node_executable is None:\n                raise ValueError("full runtime verification requires fixed viewer evidence and Node inputs")\n            viewer = LiveViewer(args.node_executable, runtime.safe_directory(args.evidence_dir))\n            viewer.start()\n            viewer.mark_suite_started()\n    result = unittest.TextTestRunner(verbosity=2, resultclass=Result).run(suite)\n    if viewer is not None:\n        viewer_report = viewer.finish()\n'), ('    viewer = None\n    if args.check == "graph-runtime-v1" and args.module_index is None:\n        if args.evidence_dir is None or args.node_executable is None:\n            raise ValueError("full runtime verification requires fixed viewer evidence and Node inputs")\n        viewer = LiveViewer(args.node_executable, runtime.safe_directory(args.evidence_dir))\n    runner = (lambda ignored: run_modules(args, planned)) if viewer is not None else None\n    result, viewer_report = run_suite(suite, viewer, runner)\n', '    viewer = None\n    if args.check == "graph-runtime-v1" and args.module_index is None:\n        # This separately byte-modified committed corpus is synthetic only.\n        class FixtureViewer:\n            def start(self): pass\n            def mark_suite_started(self): pass\n            def finish(self): return dict(SYNTHETIC_VIEWER_REPORT)\n        viewer = FixtureViewer()\n    runner = (lambda ignored: run_modules(args, planned)) if viewer is not None else None\n    result, viewer_report = run_suite(suite, viewer, runner)\n')]
        matches = [(before, after) for before, after in variants if before in patched]
        self.test.assertEqual(len(matches), 1, 'exact installed worker fixture boundary required')
        before, after = matches[0]
        worker.write_text(patched.replace(before, after, 1))
        self.test.assertNotEqual(digest(worker.read_bytes()), installed_worker_sha256)
        native_boundary = self.root / 'scripts/masterpiece/fixture_native_boundary.py'
        self.test.assertFalse((self.original / native_boundary.relative_to(self.root)).exists(),
                              'fixture-only native provider boundary must not be installed')
        native_boundary.write_text(SYNTHETIC_NATIVE_BOUNDARY)
        completion = self.root / 'scripts/masterpiece/graph_completion.py'
        completion.write_text(completion.read_text() + '\n# Synthetic fixture-only criterion routing.\n'
                              + "HANDLERS['GRAPH-COMPLETION'] = "
                              + repr([['fixture_checks.FixtureChecks.' + name] for name in CASES]) + '\n')
        self.save('fixture-tcb.json', {'source_inputs': self.inputs, 'registry': registry,
            'criterion_cases': CASES,
            'synthetic': ['catalogue priority/paths', 'checker and routing', 'review judgments',
                          'byte-modified fixture-only viewer receipt', 'explicit unresolved Blueprint seed',
                          'fixture-only native provider/profile/service observations',
                          'fixture-only worker wrapper propagating those same observations'],
            'installed_worker_sha256': installed_worker_sha256,
            'fixture_worker_sha256': digest(worker.read_bytes()),
            'fixture_native_boundary_sha256': digest(native_boundary.read_bytes()),
            'installed_native_admission_sha256': self.inputs['scripts/masterpiece/graph_admission.py']['sha256'],
            'fixture_native_admission_sha256': digest((self.root / 'scripts/masterpiece/graph_admission.py').read_bytes()),
            'installed_authority': False,
            'production_viewer_requirement_preserved': True,
            'production_native_gate_preserved': True})
        for args in [('init', '-b', 'dev'), ('add', '--all'), ('commit', '-m', 'Synthetic integration corpus')]:
            self.command(['git', '-c', 'user.name=Graph Fixture', '-c', 'user.email=fixture@example.invalid', *args])

    def quiescence(self, prefix):
        """Read-only conservative fence. Never signal a retained group/PID."""
        code = '''import sys
from pathlib import Path
sys.path.insert(0,sys.argv[1])
from scripts.masterpiece import engineering_graph_runtime as r
from scripts.masterpiece import graph_execution as e
directory=Path(sys.argv[2])
with r.lease(directory,admit_work=False):
    assert not any(r.group_alive(row.get('process_group')) for row in r.rows(directory))
    assert not e.live_groups(directory)
print('QUIESCENT')
'''
        with prefix.with_suffix('.quiescence.stdout').open('xb') as stdout, prefix.with_suffix('.quiescence.stderr').open('xb') as stderr:
            probe = subprocess.Popen([sys.executable, '-I', '-B', '-c', code, str(self.root), str(self.evidence)],
                                     cwd=self.root, env=self.env, stdout=stdout, stderr=stderr,
                                     pass_fds=self.ancestor_leases)
            try:
                code = probe.wait(timeout=15)
            except subprocess.TimeoutExpired:
                probe.kill()  # This Popen is owned here; no observed PID is signalled.
                try:
                    probe.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    return False
                return False
        return code == 0 and prefix.with_suffix('.quiescence.stdout').read_bytes() == b'QUIESCENT\n'

    def command(self, argv, expected=0, timeout=120):
        if self.quarantined:
            self.test.fail('fixture is quarantined; no further command may run')
        self.sequence += 1
        prefix = self.base / f'{self.sequence:03d}'
        prefix.with_suffix('.launch.json').write_bytes(canonical({'argv': argv, 'timeout_seconds': timeout}))
        timed_out, forced, interrupted, process = False, False, False, None
        started = time.monotonic()
        # File redirection cannot hang communicate() on descendant-retained pipes.
        with prefix.with_suffix('.stdout').open('xb') as stdout, prefix.with_suffix('.stderr').open('xb') as stderr:
            try:
                process = subprocess.Popen(argv, cwd=self.root, env=self.env, stdout=stdout, stderr=stderr,
                                           pass_fds=self.ancestor_leases)
                try:
                    process.wait(timeout=timeout)
                except subprocess.TimeoutExpired:
                    timed_out = True
                    self.quarantined = True
                except BaseException:
                    interrupted = True
                    self.quarantined = True
                    raise
            finally:
                if process is not None and process.poll() is None:
                    process.send_signal(signal.SIGINT)
                    try:
                        process.wait(timeout=10)
                    except subprocess.TimeoutExpired:
                        forced = True
                        process.kill()  # Only this unreaped, directly owned child.
                        try:
                            process.wait(timeout=5)
                        except subprocess.TimeoutExpired:
                            self.quarantined = True
                quiescent = self.quiescence(prefix) if timed_out or interrupted or forced else None
                raw, errors = prefix.with_suffix('.stdout').read_bytes(), prefix.with_suffix('.stderr').read_bytes()
                prefix.with_suffix('.command.json').write_bytes(canonical({'argv': argv,
                    'pid': process.pid if process else None, 'exit': process.returncode if process else None,
                    'elapsed_seconds': time.monotonic() - started, 'timed_out': timed_out,
                    'interrupted': interrupted, 'forced_direct_child_kill': forced, 'quiescent': quiescent,
                    'transcript_status': ('TERMINAL_AFTER_QUIESCENCE' if quiescent is True else
                                          'PROVISIONAL_NOT_QUIESCENT' if quiescent is False else 'DIRECT_CHILD_EXIT'),
                    'stdout_sha256': digest(raw), 'stderr_sha256': digest(errors)}))
        if timed_out:
            self.test.fail('command timed out; fixture quarantined, transcript and quiescence retained: ' + str(prefix))
        self.test.assertIsNotNone(process)
        self.test.assertEqual(process.returncode, expected, raw.decode(errors='replace') + errors.decode(errors='replace'))
        return raw

    def cli(self, command, *args, expected=0):
        code = '''import os, sys
sys.path.insert(0, sys.argv.pop(1))
leases = tuple(int(x) for x in sys.argv.pop(1).split(',') if x)
[os.fstat(fd) for fd in leases]
from scripts.masterpiece import engineering_graph_runtime as runtime
runtime.INHERITED_LEASES = leases
from scripts.masterpiece import engineering_graph, graph_execution
from scripts.masterpiece import fixture_native_boundary as native
from unittest.mock import patch
with native.observations(), patch.object(graph_execution, 'worker_command', side_effect=native.worker_command):
    raise SystemExit(engineering_graph.main())
'''
        return json.loads(self.command([sys.executable, '-I', '-B', '-c', code, str(self.root),
            ','.join(map(str, self.ancestor_leases)), command, '--evidence-dir', str(self.evidence),
            *map(str, args)], expected=expected))

    def select(self, action, node):
        value = self.cli('next')
        self.test.assertEqual((value['action'], value['node']), (action, node))
        return value

    def inventory(self):
        """Independent all-files/links inventory, not Git's unstaged-only diff."""
        result = {}
        for directory, folders, files in os.walk(self.root, followlinks=False):
            if Path(directory) == self.root:
                folders[:] = [name for name in folders if name != '.git']
            for name in folders + files:
                path = Path(directory) / name
                info = path.lstat()
                item = {'mode': stat.S_IMODE(info.st_mode)}
                if stat.S_ISLNK(info.st_mode):
                    item.update(kind='symlink', target=os.readlink(path))
                elif stat.S_ISREG(info.st_mode):
                    item.update(kind='file', sha256=digest(path.read_bytes()), links=info.st_nlink)
                elif stat.S_ISDIR(info.st_mode):
                    item.update(kind='directory')
                else:
                    self.test.fail('unsupported fixture file type: ' + str(path))
                result[str(path.relative_to(self.root))] = item
        return result

    def owned(self):
        return ['--owner', self.active['owner'], '--handoff', self.active['id'], '--expected-seq', str(self.active['seq'])]

    def review(self, kind, prepared):
        request = prepared['request']
        criteria = []
        scopes = [item['id'] for item in request.get('scopes', []) if item['purpose'] == 'IMPLEMENTATION'
                  and item['application'] == 'MATCHES_PROPOSAL' and item['reconciliations'] == []]
        if kind == 'completion':
            self.test.assertTrue(scopes)
        for key in request['criteria']:
            item = {'id': key, 'boundary': 'Synthetic fixture protocol judgment',
                    'evidence': 'Actual subprocess checks and retained exact changes',
                    'falsifier': 'Changed, missing, failed or unjoined evidence refuses'}
            if kind == 'completion':
                item.update(tests=request['tests'][key], scopes=scopes)
            criteria.append(item)
        response = {'request_id': request['id'], 'request_sha256': prepared['request_sha256'],
                    'reviewer': request['reviewer'], 'binding': request['binding'], 'criteria': criteria,
                    'findings': [], 'in_scope_limitations': [], 'exclusions': request['exclusions']}
        path = self.save(f'{kind}-{request["id"]}.json', response)
        return self.cli(kind + '-record', '--request-id', request['id'], '--request-sha', prepared['request_sha256'],
                        '--review-sha', digest(path.read_bytes()), '--input', path)

    def bootstrap(self, retry=False):
        prepared = self.cli('bootstrap-prepare', *self.owned(), '--reviewer', 'fixture-bootstrap-reviewer',
                            *(['--retry'] if retry else []))
        self.test.assertEqual(self.review('bootstrap', prepared)['state'], 'CURRENT_ENGINEERING_EVIDENCE')

    def start(self):
        self.cli('init')
        self.cli('init-handoffs')
        self.cli('init-executions')
        for task in ('GRAPH-PROJECTION', 'GRAPH-RUNTIME'):
            self.select('RUN_REGISTERED_CHECK', task)
            self.test.assertEqual(self.cli('run', '--task', task)['state'], 'PASSED')
        selected = self.select('REVIEW_OR_DECOMPOSE', 'GRAPH-TASKS')
        self.active = self.cli('assign', '--owner', 'fixture-owner', '--expected-graph', selected['graph_sha256'])['active']
        self.bootstrap()
        self.release('GRAPH-TASKS')
        selected = self.select('REVIEW_OR_DECOMPOSE', 'GRAPH-COMPLETION')
        self.active = self.cli('assign', '--owner', 'fixture-owner', '--expected-graph', selected['graph_sha256'])['active']

    def release(self, task):
        selected = self.select('RELEASE_EVIDENCED_HANDOFF', task)
        original = self.active.copy()
        self.cli('release', *self.owned(), '--reason', 'Explicit fixture evidenced release')
        status = self.cli('handoff-status')
        self.test.assertIsNone(status['active'])
        with closing(sqlite3.connect(self.evidence / 'attempts.sqlite3')) as db:
            events = db.execute('SELECT kind,seq FROM graph_handoff_events WHERE handoff=? ORDER BY seq', (original['id'],)).fetchall()
        self.test.assertEqual(events[-1], ('RELEASED', original['seq'] + 1))

    def authorize_native_start(self):
        """Use the primary native CLI; only copied-corpus provider facts are synthetic.

        Laya/Jev advice is optional (owner D5): with native_advice False the start
        uses no decision service, no native-task-request and no --dual-evidence.
        """
        generation = getattr(self, 'native_generation', 0) + 1
        self.native_generation = generation
        advice = getattr(self, 'native_advice', True)
        identity = self.private(f'native-identity-{generation}.json',
                                canonical({'fixture': 'reviewed coordinator identity, not authentication'}))
        data = {'generation': generation, 'summary': 'Synthetic engineering scope with exact native start provenance',
                'project_id': 'brightpath-native-fixture', 'reservation': None,
                'service': {'fixture': 'owned-synthetic-service'} if advice else None,
                'runner': {'tool': 'codex', 'provider': 'fixture', 'model': 'fixture-model', 'effort': None,
                           'identity_path': str(identity), 'identity_sha256': digest(identity.read_bytes())}}
        prepared_input = self.save(f'native-prepare-{generation}.json', data)
        prepared = self.cli('native-task-prepare', *self.owned(), '--reviewer', 'fixture-native-reviewer',
                            '--input', prepared_input)
        self.test.assertEqual(prepared['state'], 'NATIVE_TASK_REVIEW_REQUIRED')
        request, request_sha = prepared['request'], prepared['request_sha256']
        response = {'kind': 'NATIVE_TASK_REVIEW_V1', 'request_id': request['id'],
                    'request_sha256': request_sha, 'reviewer': request['reviewer'], 'decision': 'ACCEPT',
                    'subject_sha256': digest(canonical(request['subject'])),
                    'export_sha256': digest(canonical(request['decision_export'])),
                    'runner_sha256': digest(canonical(request['subject']['runner'])),
                    'reasoning': 'Synthetic independent review of exact fixture source, identity and export.',
                    'findings': [], 'limitations': [], 'exclusions': request['exclusions']}
        review = self.private(f'native-review-{generation}.json', canonical(response))
        start = ['native-task-start', '--owner', self.active['owner'], '--request-id', request['id'],
                 '--request-sha', request_sha, '--review-sha', digest(review.read_bytes()), '--input', review]
        if not advice:
            self.test.assertTrue(all(request[key] is None for key in
                ('decision_export', 'decision_policy', 'profiles_sha256', 'manifest_sha256', 'service')))
            refused = self.cli('native-task-request', '--request-id', request['id'], '--request-sha', request_sha,
                               '--review-sha', digest(review.read_bytes()), '--input', review, expected=1)
            self.test.assertIn('planned no advisory consultation', refused['error'])
            return self.native_grant(self.cli(*start), generation)
        reviewed = self.cli('native-task-request', '--request-id', request['id'], '--request-sha', request_sha,
                            '--review-sha', digest(review.read_bytes()), '--input', review)
        self.test.assertEqual(reviewed['state'], 'NATIVE_CONSULTATION_REVIEWED')
        self.test.assertFalse(reviewed['task_start_authority'])
        attempt = self.evidence / ('dual-' + request['id'])
        attempt.mkdir(mode=0o700)
        dual_request = reviewed['request']
        self.test.assertEqual(reviewed['request_sha256'], digest(canonical(dual_request)))
        with os.fdopen(os.open(attempt / 'INTENT.json', os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), 'wb') as stream:
            stream.write(canonical({'request': dual_request, 'request_sha256': reviewed['request_sha256'],
                                    'manifest_sha256': request['manifest_sha256']}))
        result = b'{"synthetic_both":true}'
        with os.fdopen(os.open(attempt / 'RESULT.json', os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), 'wb') as stream:
            stream.write(result)
        evidence = self.save(f'native-dual-evidence-{generation}.json',
                             {'attempt_directory': str(attempt), 'result_sha256': digest(result)})
        return self.native_grant(self.cli(*start, '--dual-evidence', evidence), generation)

    def native_grant(self, granted, generation):
        self.test.assertEqual(granted['state'], 'NATIVE_TASK_START_AUTHORIZED')
        for key in ('model_launched', 'implementation_authority', 'completion_authority'):
            self.test.assertFalse(granted[key])
        reference = granted['reference']
        retained = self.save(f'native-task-start-{generation}.json', reference)
        return ['--task-start-file', retained, '--task-start-sha256', digest(retained.read_bytes())]

    def apply(self, changes, repair=None):
        baseline = self.inventory()
        git_before = {name: (self.root / '.git' / name).read_bytes() for name in ('HEAD', 'index')}
        prefix = 'change-' + str(self.sequence)
        path = self.save(prefix + '-input.json', {'changes': [{'path': path, 'after_base64': base64.b64encode(raw).decode()}
                                                         for path, raw in changes.items()]})
        extra = ['--repair-input', self.save(prefix + '-repair.json', repair)] if repair else []
        start = []
        if repair is None:
            refused = self.cli('scope-propose', *self.owned(), '--input', path, expected=1)
            self.test.assertIn('fresh native development requires primary native-task-start', refused['error'])
            start = self.authorize_native_start()
        proposal = self.cli('scope-propose', *self.owned(), '--input', path, *start, *extra)
        proposed = self.save(prefix + '-proposal.json', proposal)
        prepared = self.cli('scope-request', *self.owned(), '--reviewer', 'fixture-scope-reviewer', '--input', proposed, *extra)
        request = prepared['request']
        response = {'request_id': request['id'], 'request_sha256': prepared['request_sha256'],
                    'reviewer': request['reviewer'], 'decision': 'ACCEPT', 'findings': [], 'limitations': [],
                    'exclusions': request['exclusions'], 'changes': []}
        if repair:
            response['repair_assessment'] = {
                'repair_sha256': digest(canonical(request['repair'])),
                'criterion': request['repair']['criterion'],
                'diagnosis': 'Synthetic review: fix implementation to satisfy the unchanged specification; retain failed-attempt lineage.',
                'falsifier': 'Wrong failed attempt, altered specification or outside-file mutation must refuse the repair.'}
        for change in request['proposal']['capsule']['changes']:
            response['changes'].append({'path': change['path'],
                'before': digest(canonical(change['before'])) if change['before'] else None,
                'after': digest(canonical(change['after'])) if change['after'] else None,
                'preservation': 'PRESERVED' if change['dirty_preservation_review_required'] else 'NOT_APPLICABLE',
                'reason': 'Exact fixture change; all outside baseline bytes and modes independently asserted.'})
        reviewed = self.save(prefix + '-scope-review.json', response)
        accepted = self.cli('scope-record', '--request-id', request['id'], '--request-sha', prepared['request_sha256'],
                            '--review-sha', digest(reviewed.read_bytes()), '--input', reviewed)
        self.test.assertEqual(accepted['state'], 'IMPLEMENT_EXACT_SCOPE')
        executed = self.cli('scope-execute', *self.owned(), '--scope-id', request['id'])['executions']
        self.test.assertEqual(len(executed), 1)
        execution = executed[0]
        self.test.assertEqual((execution['scope'], execution['node'], execution['state']),
                              (request['id'], 'GRAPH-COMPLETION', 'MATCHES_PROPOSAL'))
        for field in ('pending', 'violations'):
            self.test.assertEqual(execution['conformance'][field], [])
        self.test.assertEqual(execution['live_groups'], [])
        self.test.assertIsNone(execution['graph_error'])
        expected = {path: dict(item) for path, item in baseline.items()}
        for path, raw in changes.items():
            self.test.assertEqual((self.root / path).read_bytes(), raw)
            self.test.assertEqual((self.root / path).stat().st_mode & 0o777, 0o644)
            expected[path]['sha256'] = digest(raw)
        self.test.assertEqual(self.inventory(), expected, 'outside bytes, modes or inventory changed')
        for name, raw in git_before.items():
            self.test.assertEqual((self.root / '.git' / name).read_bytes(), raw, 'Git metadata changed')
        closed = self.cli('scope-close', *self.owned(), '--scope-id', request['id'], '--reason', 'Exact fixture application')
        self.test.assertEqual(closed['state'], 'SCOPE_CLOSED_NONTERMINAL')
        return execution

    def verify(self, execution):
        checked = {}
        for task in ('GRAPH-PROJECTION', 'GRAPH-RUNTIME'):
            output = self.cli('execution-check', *self.owned(), '--execution-id', execution['id'], '--task', task)
            self.test.assertEqual(output['execution'], execution['id'])
            self.test.assertEqual(output['check']['state'], 'PASSED')
            self.test.assertEqual(output['check']['task'], task)
            self.test.assertFalse(output['completion_authority'])
            self.test.assertFalse(output['check']['sweep_authority'])
            checked[task] = output['check']
        with closing(sqlite3.connect(self.evidence / 'attempts.sqlite3')) as db:
            db.row_factory = sqlite3.Row
            rows = [dict(row) for row in db.execute('SELECT a.*,c.execution FROM graph_execution_checks c JOIN attempts a ON a.id=c.attempt WHERE c.execution=?', (execution['id'],))]
        self.test.assertEqual(sorted(row['task'] for row in rows), ['GRAPH-PROJECTION', 'GRAPH-RUNTIME'])
        self.test.assertEqual(len({row['id'] for row in rows}), 2)
        for row in rows:
            observed = checked[row['task']]
            self.test.assertEqual(observed['attempt'], row['id'])
            diagnostic = observed['diagnostic']
            self.test.assertEqual((diagnostic['attempt'], diagnostic['state'], diagnostic['phase'], diagnostic['worker_returncode']),
                                  (row['id'], 'PASSED', 'FINISHED', 0))
            self.test.assertIs(diagnostic['live_descendants'], False)
            self.test.assertEqual((row['state'], row['exit_code'], row['binding']), ('PASSED', 0, execution['source']))
            self.test.assertIsNone(row['process_group'])
            folder = self.evidence / row['id']
            raw, log = (folder / 'result.json').read_bytes(), (folder / 'output.log').read_bytes()
            self.test.assertEqual((digest(raw), digest(log)), (row['report_sha'], row['log_sha']))
            report = json.loads(raw)
            self.test.assertEqual(report['attempt'], row['id'])
            self.test.assertEqual(report['binding'], execution['source'])
            self.test.assertEqual(report['check'], 'graph-projection-v1' if row['task'] == 'GRAPH-PROJECTION' else 'graph-runtime-v1')
            self.test.assertEqual(report['planned'], EXPECTED)
            self.test.assertEqual(sorted(report['successes']), EXPECTED)
            self.test.assertEqual(report['tests_run'], 4)
            for field in ('failures', 'errors', 'skipped', 'expected_failures', 'unexpected_successes'):
                self.test.assertIs(type(report[field]), int)
                self.test.assertEqual(report[field], 0)

    def finish(self, after_renewal='REVALIDATE_HANDOFF', finalize=True):
        selected = self.select('REVALIDATE_HANDOFF', 'GRAPH-COMPLETION')
        self.test.assertEqual(selected['waiting_on'], ['GRAPH-TASKS'])
        refusal = self.cli('rebind', *self.owned(), '--expected-graph', selected['graph_sha256'],
                           '--reason', 'Explicit stale prerequisite refusal test', expected=1)
        self.test.assertIn('rebinding cannot replace the selected task', json.dumps(refusal))
        self.bootstrap(retry=True)
        selected = self.select(after_renewal, 'GRAPH-COMPLETION')
        if after_renewal == 'REVALIDATE_HANDOFF':
            self.test.assertEqual(selected['waiting_on'], [])
            self.cli('rebind', *self.owned(), '--expected-graph', selected['graph_sha256'], '--reason', 'Renewed fixture prerequisite')
        self.active = self.cli('handoff-status')['active']
        self.test.assertEqual(self.active['seq'], 1 if after_renewal == 'REVALIDATE_HANDOFF' else 0)
        prepared = self.cli('completion-prepare', *self.owned(), '--task', 'GRAPH-COMPLETION', '--reviewer', 'fixture-completion-reviewer')
        self.test.assertEqual(self.review('completion', prepared)['state'], 'CURRENT_ENGINEERING_COMPLETION')
        if finalize:
            self.release('GRAPH-COMPLETION')
            self.test.assertFalse(self.select('REVIEW_OR_DECOMPOSE', 'GRAPH-DASHBOARD')['completion_authority'])


class IntegrationTests(unittest.TestCase):
    def test_installed_worker_has_no_synthetic_viewer_escape_hatch(self):
        worker = (REPOSITORY_ROOT / 'scripts/masterpiece/graph_check_worker.py').read_text()
        self.assertNotIn('SYNTHETIC_PROTOCOL_FIXTURE', worker)
        self.assertNotIn('SYNTHETIC_VIEWER_REPORT', worker)

    def test_failed_change_repair_and_resume(self):
        fixture = ProtocolFixture(self, REPOSITORY_ROOT)
        fixture.start()
        approved_spec = fixture.spec.read_bytes()
        execution = fixture.apply({'scripts/masterpiece/fixture_value.txt': b'1\n'})
        failed = fixture.cli('execution-check', *fixture.owned(), '--execution-id', execution['id'],
                             '--task', 'GRAPH-PROJECTION', expected=1)
        self.assertEqual(failed['check']['state'], 'FAILED')
        attempt = failed['check']['attempt']
        artifacts = {name: (fixture.evidence / attempt / name).read_bytes()
                     for name in ('result.json', 'output.log')}
        report = json.loads(artifacts['result.json'])
        self.assertEqual(report['failures'], 1)
        self.assertEqual(report['tests_run'], 4)
        selected = fixture.select('REVALIDATE_HANDOFF', 'GRAPH-COMPLETION')
        pending = selected['prerequisite_action']
        self.assertEqual((pending['action'], pending['attempt']), ('INSPECT_AND_REPAIR_CHECK', attempt))
        self.assertFalse(pending['automatic_retry'])
        repair = {'origin_scope': execution['scope'], 'failed_attempt': attempt,
                  'clause': 'INV-VERIFY-052',
                  'diagnosis': 'Implementation value violates unchanged approved value zero; correct implementation, not specification.'}
        corrected = fixture.apply({'scripts/masterpiece/fixture_value.txt': b'0\n'}, repair=repair)
        self.assertEqual(fixture.spec.read_bytes(), approved_spec)
        fixture.verify(corrected)
        with closing(sqlite3.connect(fixture.evidence / 'attempts.sqlite3')) as db:
            self.assertEqual(db.execute('SELECT state,exit_code FROM attempts WHERE id=?', (attempt,)).fetchone(), ('FAILED', 1))
            request = json.loads(db.execute('SELECT request FROM graph_scopes WHERE id=?', (corrected['scope'],)).fetchone()[0])
        self.assertEqual(request['repair']['origin_scope'], execution['scope'])
        self.assertEqual(request['repair']['failed_attempt'], attempt)
        for name, raw in artifacts.items():
            self.assertEqual((fixture.evidence / attempt / name).read_bytes(), raw)
        fixture.finish(after_renewal='RESUME_HANDOFF')

    def test_no_product_or_sweep_escalation(self):
        fixture = ProtocolFixture(self, REPOSITORY_ROOT)
        fixture.native_advice = False  # Owner D5: no Laya/Jev advice is needed to start.
        fixture.start()
        self.assert_authority_refusals(fixture)
        selected = fixture.select('RESUME_HANDOFF', 'GRAPH-COMPLETION')
        self.assertEqual(selected['handoff']['id'], fixture.active['id'])
        self.assertEqual(selected['handoff']['seq'], fixture.active['seq'])
        self.assertFalse(selected['handoff']['completion_authority'])
        execution = fixture.apply({'scripts/masterpiece/fixture_spec.json': canonical({'value': 1, 'authority': 'engineering'}),
                                   'scripts/masterpiece/fixture_value.txt': b'1\n'})
        fixture.verify(execution)
        fixture.finish(finalize=False)
        fixture.select('RELEASE_EVIDENCED_HANDOFF', 'GRAPH-COMPLETION')
        self.assert_authority_refusals(fixture)
        fixture.release('GRAPH-COMPLETION')
        fixture.select('REVIEW_OR_DECOMPOSE', 'GRAPH-DASHBOARD')

    def assert_authority_refusals(self, fixture):
        before = fixture.inventory()
        with closing(sqlite3.connect(fixture.evidence / 'attempts.sqlite3')) as db:
            retained = list(db.iterdump())
        # Real current checks and admitted setup ownership do not grant product,
        # convergence or owner-release authority through the setup interfaces.
        for target in ('D1', 'ZERO', 'REPEAT-1', 'R1'):
            refused = fixture.cli('run', '--task', target, expected=1)
            self.assertIn('no eligible registered local check', json.dumps(refused))
            refused = fixture.cli('completion-prepare', *fixture.owned(), '--task', target,
                                  '--reviewer', 'fixture-completion-reviewer', expected=1)
            self.assertIn('unregistered setup completion target', json.dumps(refused))
        with closing(sqlite3.connect(fixture.evidence / 'attempts.sqlite3')) as db:
            self.assertEqual(list(db.iterdump()), retained, 'refusal changed canonical fixture state')
        self.assertEqual(fixture.inventory(), before)

    def test_missing_and_stale_evidence_refuse(self):
        fixture = ProtocolFixture(self, REPOSITORY_ROOT)
        fixture.start()
        execution = fixture.apply({'scripts/masterpiece/fixture_spec.json': canonical({'value': 1, 'authority': 'engineering'}),
                                   'scripts/masterpiece/fixture_value.txt': b'1\n'})
        fixture.verify(execution)
        fixture.finish()
        with closing(sqlite3.connect(fixture.evidence / 'attempts.sqlite3')) as db:
            attempt = db.execute('SELECT a.id FROM graph_execution_checks c JOIN attempts a ON a.id=c.attempt '
                                 'WHERE c.execution=? AND a.task=?',
                                 (execution['id'], 'GRAPH-PROJECTION')).fetchone()[0]
        report = fixture.evidence / attempt / 'result.json'
        raw = report.read_bytes()
        value = fixture.root / 'scripts/masterpiece/fixture_value.txt'
        original = value.read_bytes()
        inventory = fixture.inventory()
        try:
            # A retained PASS cannot stand in for its missing or altered artifact.
            report.unlink()
            missing = fixture.select('INSPECT_AND_REPAIR_CHECK', 'GRAPH-PROJECTION')
            self.assertEqual(missing['attempt'], attempt)
            self.assertFalse(missing['automatic_retry'])
            report.write_bytes(raw + b'\n')
            altered = fixture.select('INSPECT_AND_REPAIR_CHECK', 'GRAPH-PROJECTION')
            self.assertEqual(altered['attempt'], attempt)
            self.assertFalse(altered['automatic_retry'])
            report.write_bytes(raw)
            # Even restored evidence cannot authorize a different source tree.
            value.write_bytes(b'0\n')
            fixture.select('RUN_REGISTERED_CHECK', 'GRAPH-PROJECTION')
        finally:
            report.write_bytes(raw)
            value.write_bytes(original)
        self.assertEqual(report.read_bytes(), raw)
        self.assertEqual(fixture.inventory(), inventory)
        fixture.select('REVIEW_OR_DECOMPOSE', 'GRAPH-DASHBOARD')

    def test_real_spec_to_successor_path(self):
        fixture = ProtocolFixture(self, REPOSITORY_ROOT)
        fixture.start()
        execution = fixture.apply({'scripts/masterpiece/fixture_spec.json': canonical({'value': 1, 'authority': 'engineering'}),
                                   'scripts/masterpiece/fixture_value.txt': b'1\n'})
        fixture.verify(execution)
        fixture.finish()


class ToolParityTests(unittest.TestCase):
    """The adapters are consumers of the primary graph, never alternate planners."""

    ADAPTERS = (
        'AGENTS.md',
        'CLAUDE.md',
        '.cursor/rules/brightpath-masterpiece.mdc',
    )

    def test_all_adapters_use_primary_graph(self):
        command = 'scripts/masterpiece/engineering_graph.py next'
        for relative in self.ADAPTERS:
            with self.subTest(adapter=relative):
                text = (REPOSITORY_ROOT / relative).read_text()
                self.assertIn('docs/architecture/ENGINEERING_GRAPH.md', text)
                self.assertIn(command, text)
                self.assertIn('evidence-dir', text)
                self.assertIn('subordinate executors', text)
        contract = json.loads((REPOSITORY_ROOT / 'scripts/masterpiece/engineering-graph.json').read_text())
        parity = next(task for task in contract['tasks'] if task['id'] == 'GRAPH-TOOL-PARITY')
        self.assertIn('.github/workflows/code-quality-gates.yml', parity['write_paths'])
        self.assertIn('scripts/masterpiece/test_graph_integration.py', parity['write_paths'])

    def test_adapter_cannot_redefine_completion(self):
        for relative in self.ADAPTERS:
            with self.subTest(adapter=relative):
                text = (REPOSITORY_ROOT / relative).read_text()
                self.assertIn('MASTERPIECE_WORKFLOW.md', text)
                self.assertRegex(text, r'stopping\s+condition\s+in\s+docs/architecture/MASTERPIECE_WORKFLOW\.md')
                self.assertRegex(text, r'(?i)local\s+(?:graph-?check(?:\s+receipts)?|checks?)\s+cannot\s+approve\s+product(?:\s+requirements)?\s+or\s+sweeps')
        from scripts.masterpiece import engineering_graph as graph
        from scripts.masterpiece import graph_completion
        value = graph.build()
        forged = json.loads(json.dumps(value))
        forged['nodes'][0]['status'] = 'COMPLETE'
        with self.assertRaisesRegex(graph.GraphError, 'self-declared completion'):
            graph.validate(forged)
        self.assertFalse({'D1', 'ZERO', 'REPEAT-1', 'REPEAT-2'} & set(graph_completion.HANDLERS))

    def test_cross_tool_handoff_resume(self):
        fixture = ProtocolFixture(self, REPOSITORY_ROOT)
        fixture.start()
        first = fixture.active.copy()
        fixture.cli('release', *fixture.owned(), '--reason', 'Codex transfer to the Claude adapter')
        selected = fixture.cli('next')
        self.assertEqual(selected['action'], 'REVIEW_OR_DECOMPOSE')
        claude = fixture.cli('assign', '--owner', 'claude-code', '--expected-graph', selected['graph_sha256'])['active']
        self.assertEqual(claude['node'], selected['node'])
        self.assertEqual(claude['owner'], 'claude-code')
        fixture.active = claude
        fixture.cli('release', *fixture.owned(), '--reason', 'Claude transfer to the Cursor adapter')
        selected = fixture.cli('next')
        self.assertEqual(selected['action'], 'REVIEW_OR_DECOMPOSE')
        cursor = fixture.cli('assign', '--owner', 'cursor-agent', '--expected-graph', selected['graph_sha256'])['active']
        self.assertEqual(cursor['node'], selected['node'])
        self.assertEqual(cursor['owner'], 'cursor-agent')
        with closing(sqlite3.connect(fixture.evidence / 'attempts.sqlite3')) as db:
            released = db.execute('SELECT kind FROM graph_handoff_events WHERE handoff=? ORDER BY seq',
                                  (first['id'],)).fetchall()
        self.assertEqual(released[-1], ('RELEASED',))

    def test_ci_enforces_common_contract(self):
        workflow = (REPOSITORY_ROOT / '.github/workflows/code-quality-gates.yml').read_text()
        gates = (REPOSITORY_ROOT / 'scripts/ci-local-gates.sh').read_text()
        self.assertRegex(workflow, r'pnpm --filter @brightpath/portal exec playwright install --with-deps chromium')
        self.assertRegex(workflow, r'(?m)^\s*bash scripts/ci-local-gates\.sh\s*$')
        self.assertIn("scripts/masterpiece/test_graph_integration.py", gates)
        self.assertIn("scripts/masterpiece/test_graph_agent_topology.py", gates)
        self.assertIn("graph primary control, execution, handoff and authority adapters", gates)
        self.assertIn("graph_runtime_contract 'graph primary control, execution, handoff and authority adapters'", gates)
        self.assertNotIn("python_test_floor 'graph primary control, execution, handoff and authority adapters'", gates)


class CiGraphContractTests(unittest.TestCase):
    """Recipe protocol fixtures, never installed check or CI acceptance receipts."""

    def checked_in_invocation(self):
        """Label, minimum test count and module paths of the CHECKED-IN recipe call.

        Parsed from the shell file itself, never derived from the worker registry:
        a fixture that rebuilds the inventory from CHECKS cannot notice that the
        gate drifted from it (GE-TOOL-PARITY-004, INV-VERIFY-052). The whole
        command is read, every word after the floor included, so a module placed
        anywhere in it (not only on a continuation line) is seen.
        """
        gates = (REPOSITORY_ROOT / 'scripts/ci-local-gates.sh').read_text()
        starts = [match.start() for match in re.finditer(r"(?m)^[ \t]*graph_runtime_contract[ \t]+'[^'\n]+'", gates)]
        self.assertEqual(len(starts), 1, 'exactly one checked-in graph_runtime_contract invocation is required')
        # The whole shell command: backslash continuations joined, up to its terminating `&&` or
        # the first line without a continuation, where the shell itself ends the command.
        statement = re.split(r'&&|\n', gates[starts[0]:].replace('\\\n', ' '), maxsplit=1)[0]
        match = re.fullmatch(r"\s*graph_runtime_contract\s+'([^'\n]+)'\s+([0-9]+)((?:\s+\S+)+)\s*", statement)
        self.assertIsNotNone(match, 'the invocation is not a label, a floor and module words')
        label, floor, block = match.groups()
        words = block.split()
        self.assertTrue(all(re.fullmatch(r'scripts/masterpiece/[A-Za-z0-9_]+\.py', word) for word in words),
                        'every word after the floor must be a registered module path: ' + repr(words))
        return label, int(floor), words

    def recipe(self, defect=None):
        import contextlib
        import io
        import uuid
        from types import SimpleNamespace
        from scripts.masterpiece import engineering_graph_runtime as runtime
        from scripts.masterpiece.graph_check_worker import collect

        gates = (REPOSITORY_ROOT / 'scripts/ci-local-gates.sh').read_text()
        body = gates.split("<<'PYGRAPH'\n", 1)[1].split('\nPYGRAPH\n', 1)[0]
        label, floor, paths = self.checked_in_invocation()
        reports, checks = {}, []
        for index, task in enumerate(runtime.TASKS, 1):
            attempt = str(uuid.UUID(int=index))
            planned = collect(runtime.TASKS[task]['check'])[1]
            report = {'schema_version': 1, 'check': runtime.TASKS[task]['check'],
                      'attempt': attempt, 'binding': 'synthetic-ci-recipe',
                      'planned': planned, 'successes': planned.copy(), 'tests_run': len(planned),
                      'failures': 0, 'errors': 0, 'skipped': 0, 'expected_failures': 0,
                      'unexpected_successes': 0}
            if task == 'GRAPH-RUNTIME':
                report['viewer_coexistence'] = {
                    'schema_version': 1, 'state': 'PASSED', 'cold_start': True,
                    'restart': True, 'samples': 2, 'observed_during_suite': True,
                    'all_views_observed_during_suite': True, 'current_build_only': True,
                    'explicit_freshness': True, 'errors': [],
                }
                if defect in {'skipped', 'expected_failures', 'unexpected_successes', 'errors'}:
                    report[defect] = 1
                elif defect == 'partial':
                    report['successes'].pop()
                elif defect == 'viewer':
                    report['viewer_coexistence']['all_views_observed_during_suite'] = False
            reports[attempt] = json.dumps(report).encode()
            checks.append({'id': task, 'attempt': attempt,
                           'state': 'STALE' if defect == 'stale' else 'VERIFIED_LOCAL_CHECK'})
        commands = []

        def primary(command, **kwargs):
            commands.append(command)
            self.assertFalse(kwargs.get('shell', False))
            self.assertEqual(Path(command[2]), REPOSITORY_ROOT / 'scripts/masterpiece/engineering_graph.py')
            outcome = {} if command[3] == 'init' else {
                'state': 'INDETERMINATE' if defect == 'indeterminate' else 'PASSED'}
            return SimpleNamespace(returncode=1 if defect == 'exit' else 0,
                                   stdout=json.dumps(outcome))

        original_read = Path.read_bytes
        def report_bytes(path):
            if path.name == 'result.json' and path.parent.name in reports:
                if defect == 'missing':
                    raise FileNotFoundError('synthetic missing receipt')
                return reports[path.parent.name]
            return original_read(path)

        with tempfile.TemporaryDirectory(prefix='brightpath-ci-recipe-fixture-') as temp:
            arguments = ['graph-recipe', label, str(floor), *paths]
            if defect == 'inventory':
                arguments.pop()
            with patch.dict(os.environ, {'RUNNER_TEMP': str(Path(temp).resolve())}), \
                    patch.object(sys, 'argv', arguments), \
                    patch.object(subprocess, 'run', side_effect=primary), \
                    patch.object(runtime, 'observe', return_value={
                        'binding': 'synthetic-ci-recipe', 'checks': checks}), \
                    patch.object(Path, 'read_bytes', report_bytes), \
                    contextlib.redirect_stdout(io.StringIO()):
                exec(compile(body, 'graph-ci-recipe', 'exec'), {})
        return commands

    def test_checked_in_gate_invocation_lists_exactly_the_registered_worker_modules(self):
        # GE-TOOL-PARITY-004, INV-VERIFY-052: the recipe's own guard refuses unless the
        # modules it is called with equal the fixed worker's registry, so a drifted
        # checked-in list fails every CI run.
        from scripts.masterpiece.graph_check_worker import CHECKS
        _, _, paths = self.checked_in_invocation()
        declared = [path.removesuffix('.py').replace('/', '.') for path in paths]
        registered = [module for modules in CHECKS.values() for module in modules]
        self.assertEqual(len(declared), len(set(declared)), 'duplicate module in the checked-in invocation')
        self.assertEqual(sorted(set(registered) - set(declared)), [], 'registered but missing from the gate')
        self.assertEqual(sorted(set(declared) - set(registered)), [], 'listed in the gate but not registered')
        self.assertEqual(sorted(declared), sorted(registered))

    def test_checked_in_gate_floor_equals_the_registered_planned_count(self):
        # GE-TOOL-PARITY-004, INV-VERIFY-052: the floor is the registered planned count when it
        # was last set. A floor above the suite would make the gate refuse a complete passing
        # run, and one below it would let deleted tests pass unnoticed. Raise it with new tests
        # and lower it only by a deliberate edit of scripts/ci-local-gates.sh.
        from scripts.masterpiece import engineering_graph_runtime as runtime
        from scripts.masterpiece.graph_check_worker import collect
        _, floor, _ = self.checked_in_invocation()
        planned = sum(len(collect(spec['check'])[1]) for spec in runtime.TASKS.values())
        self.assertGreater(floor, 0)
        self.assertEqual(floor, planned, 'set the checked-in floor to the registered planned test count')

    def test_recipe_uses_primary_fixed_checks_and_requires_current_receipts(self):
        commands = self.recipe()
        self.assertEqual([command[3:command.index('--evidence-dir')] for command in commands],
                         [['init'], ['run', '--task', 'GRAPH-PROJECTION'],
                          ['run', '--task', 'GRAPH-RUNTIME']])
        self.assertEqual(len({command[-1] for command in commands}), 1)

    def test_recipe_rejects_skips_partial_viewer_stale_and_missing_evidence(self):
        for defect in ('skipped', 'expected_failures', 'unexpected_successes', 'errors',
                       'partial', 'viewer', 'stale', 'indeterminate', 'exit', 'missing', 'inventory'):
            with self.subTest(defect=defect):
                with self.assertRaises((SystemExit, FileNotFoundError)):
                    self.recipe(defect)


def fresh_probe(directory):
    code = '''import fcntl,os,sys
fd=os.open(sys.argv[1],os.O_RDWR)
try:
    fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
except BlockingIOError:
    print('HELD');sys.exit(11)
print('FREE')
'''
    result = subprocess.run([sys.executable, '-I', '-B', '-c', code,
                             str(directory / 'execution.lock')],
                            close_fds=True, capture_output=True, timeout=5)
    assert result.returncode in (0, 11), result.stderr
    return result.stdout.decode().strip()


def prove_integration_lease_ancestry(test):
    # Import the actual enclosing runtime only when the test executes.
    sys.path.insert(0, str(REPOSITORY_ROOT))
    from scripts.masterpiece import engineering_graph_runtime as runtime
    retained = Path(tempfile.mkdtemp(prefix='brightpath-integration-lease-fault-')).resolve()
    outer = retained / 'outer'
    outer.mkdir(mode=0o700)
    fifo, ready, released = [retained / name for name in ('release.fifo', 'ready.json', 'released.json')]
    os.mkfifo(fifo, 0o600)
    release_fd = os.open(fifo, os.O_RDWR | os.O_NONBLOCK)
    facts = {'candidate_sha256': digest(Path(__file__).read_bytes()), 'private_tcb': True,
             'retained': str(retained), 'proof': False}
    print('RETAINED_LEASE_FAULT ' + str(retained), flush=True)
    previous = runtime.INHERITED_LEASES
    fixture, thread, owned = None, None, []
    outcome = []
    error = None
    try:
        with runtime.lease(outer, create=True) as outer_fd:
            stat = os.fstat(outer_fd)
            facts['outer'] = {'fd': outer_fd, 'dev': stat.st_dev, 'ino': stat.st_ino}
            runtime.INHERITED_LEASES = (*previous, outer_fd)
            fixture = ProtocolFixture(test, REPOSITORY_ROOT)
            test.assertEqual(fixture.ancestor_leases, (*previous, outer_fd))
            facts['fixture'] = str(fixture.base)
            runtime.INHERITED_LEASES = previous
            checker = fixture.root / 'scripts/masterpiece/fixture_checks.py'
            injected = '''
    def test_block_for_lease_proof(self):
        import os, select, time
        from scripts.masterpiece import engineering_graph_runtime as r
        descriptors = [{'fd': fd, 'dev': os.fstat(fd).st_dev, 'ino': os.fstat(fd).st_ino}
                       for fd in r.INHERITED_LEASES]
        descriptor = os.open(FIFO, os.O_RDONLY | os.O_NONBLOCK)
        READY.write_text(json.dumps({'pid': os.getpid(), 'group': os.getpgrp(),
                                     'sid': os.getsid(0), 'descriptors': descriptors}))
        try:
            self.assertTrue(select.select([descriptor], [], [], 25)[0], 'cooperative release timed out')
            self.assertEqual(os.read(descriptor, 1), b'x')
        finally:
            os.close(descriptor)
            RELEASED.write_text(json.dumps({'pid': os.getpid(), 'released': True}))
'''
            checker.write_text(checker.read_text() + injected +
                               '\nFIFO = ' + repr(str(fifo)) + '\nREADY = Path(' + repr(str(ready)) + ')' +
                               '\nRELEASED = Path(' + repr(str(released)) + ')\n')
            fixture.cli('init')
            real_popen = subprocess.Popen
            def observe(argv, *args, **kwargs):
                process = real_popen(argv, *args, **kwargs)
                if (threading.current_thread() is thread and 'run' in argv
                        and 'GRAPH-PROJECTION' in argv):
                    owned.append(process)
                return process
            def invoke():
                try:
                    fixture.cli('run', '--task', 'GRAPH-PROJECTION')
                    outcome.append('UNEXPECTED_SUCCESS')
                except BaseException as exception:
                    outcome.append(type(exception).__name__ + ': ' + str(exception))
            thread = threading.Thread(target=invoke, daemon=True)
            with patch.object(subprocess, 'Popen', observe):
                thread.start()
                deadline = time.monotonic() + 15
                while not ready.exists() and thread.is_alive() and time.monotonic() < deadline:
                    time.sleep(0.02)
                assert ready.exists(), 'nested worker never reached READY: ' + repr(outcome)
                facts['worker'] = json.loads(ready.read_text())
                assert len(owned) == 1, 'must retain exactly one real owned coordinator Popen'
            # Exiting real lease closes only this parent descriptor: no LOCK_UN.
        assert owned[0].poll() is None, 'coordinator unexpectedly exited before owned kill'
        facts['coordinator'] = owned[0].pid
        owned[0].kill()
        owned[0].wait(timeout=5)
        thread.join(timeout=5)
        assert not thread.is_alive(), 'candidate command did not terminate'
        facts['coordinator_exit'] = owned[0].returncode
        facts['command_outcome'] = outcome
        facts['outer_while_worker_lives'] = fresh_probe(outer)
        with closing(sqlite3.connect(fixture.evidence / 'attempts.sqlite3')) as db:
            row = db.execute('SELECT id,state,exit_code,process_group FROM attempts').fetchone()
        facts['attempt_before_release'] = row
        facts['worker_group_observed_alive'] = runtime.group_alive(row[3])
        assert facts['outer_while_worker_lives'] == 'HELD', 'OUTER_LEASE_RELEASED_WHILE_NESTED_WORKER_LIVES'
        assert any((fd['dev'], fd['ino']) == (stat.st_dev, stat.st_ino)
                   for fd in facts['worker']['descriptors']), 'worker lacks exact outer lock descriptor'
        for inherited in previous:
            identity = os.fstat(inherited)
            test.assertTrue(any((entry['dev'], entry['ino']) == (identity.st_dev, identity.st_ino)
                                for entry in facts['worker']['descriptors']))
        assert facts['worker']['pid'] == facts['worker']['group'] == facts['worker']['sid']
        assert facts['worker']['pid'] != facts['coordinator']
        assert facts['worker_group_observed_alive']
        assert row[1] != 'PASSED' and row[2] is None
        assert outcome and outcome[0].startswith('AssertionError:')
        os.write(release_fd, b'x')
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            if released.exists() and fresh_probe(outer) == 'FREE' and not runtime.group_alive(row[3]):
                break
            time.sleep(0.05)
        else:
            raise AssertionError('nested worker did not cooperatively become quiescent')
        facts['outer_after_quiescence'] = fresh_probe(outer)
        report = json.loads((fixture.evidence / row[0] / 'result.json').read_text())
        facts['late_report_tests_run'] = report['tests_run']
        assert report['tests_run'] == 5 and len(report['successes']) == 5
        with closing(sqlite3.connect(fixture.evidence / 'attempts.sqlite3')) as db:
            after = db.execute('SELECT id,state,exit_code,process_group FROM attempts').fetchone()
        facts['attempt_after_late_report'] = after
        assert after == row and after[1] != 'PASSED', 'late orphan report promoted original attempt'
        facts['proof'] = True
    except BaseException as exception:
        error = exception
        facts['failure'] = type(exception).__name__ + ': ' + str(exception)
    finally:
        runtime.INHERITED_LEASES = previous
        os.write(release_fd, b'x')
        os.close(release_fd)
        # Only directly created, still-owned Popen objects are signalled.
        for process in owned:
            if process.poll() is None:
                process.kill()
            process.wait(timeout=5)
        if thread is not None:
            thread.join(timeout=5)
        deadline = time.monotonic() + 28
        while ready.exists() and time.monotonic() < deadline:
            worker = json.loads(ready.read_text())
            if not runtime.group_alive(worker['group']):
                break
            time.sleep(0.05)
        facts['cleanup_worker_group_alive'] = (runtime.group_alive(json.loads(ready.read_text())['group'])
                                               if ready.exists() else None)
        facts['test_sha256'] = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
        (retained / 'proof.json').write_text(json.dumps(facts, sort_keys=True, indent=2) + '\n')
        print(json.dumps(facts, sort_keys=True), flush=True)
    test.assertEqual(runtime.INHERITED_LEASES, previous)
    test.assertIsNot(facts['cleanup_worker_group_alive'], True)
    if error is not None:
        raise error


class LeaseAncestryTests(unittest.TestCase):
    def test_copied_cli_death_retains_all_ancestor_leases(self):
        prove_integration_lease_ancestry(self)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument('--fixture-root', type=Path,
                        help='Explicit repository source for private pre-install rehearsal only')
    options, remaining = parser.parse_known_args()
    if options.fixture_root is not None:
        REPOSITORY_ROOT = options.fixture_root.resolve(strict=True)
    unittest.main(argv=[sys.argv[0], *remaining], verbosity=2)
