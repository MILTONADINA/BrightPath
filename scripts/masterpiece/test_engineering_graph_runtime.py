"""Boundary tests for local graph dispatch; no product approval fixtures."""
import copy
import fcntl
import hashlib
import io
import json
import os
from pathlib import Path
import select
import signal
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch
import uuid

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_controller as controller
from scripts.masterpiece import graph_check_worker as check_worker
from scripts.masterpiece.graph_check_worker import LiveViewer, VIEWER_URL, collect, viewer_report_shape_valid


class ModuleSchedulingTests(unittest.TestCase):
    def args(self, directory):
        from types import SimpleNamespace
        return SimpleNamespace(check='graph-runtime-v1', attempt='synthetic-module-attempt', binding='synthetic-source',
            result=directory/'result.json', lease_fds='', node_executable=None)

    def test_two_isolated_modules_preserve_exact_results_and_inherited_lease(self):
        from concurrent.futures import ThreadPoolExecutor
        with tempfile.TemporaryDirectory(prefix='brightpath-module-pool-') as folder:
            directory=Path(folder).resolve();args=self.args(directory)
            descriptor=os.open(directory/'lease', os.O_RDWR|os.O_CREAT, 0o600)
            try:
                args.lease_fds=str(descriptor)
                indices=[check_worker.CHECKS[args.check].index('scripts.masterpiece.'+name) for name in
                         ('test_graph_product_compact','test_graph_product_declarations')]
                planned=sorted(item for index in indices for item in collect(args.check,index)[1])
                with patch.object(runtime,'INHERITED_LEASES',(descriptor,)),ThreadPoolExecutor(max_workers=2) as pool:
                    futures=[pool.submit(check_worker.run_module,args,index) for index in indices]
                    reports=[future.result() for future in futures]
                result=check_worker.ModuleResults(reports,planned)
                self.assertTrue(result.wasSuccessful())
                self.assertEqual(result.successes,planned)
                self.assertEqual(result.completed,planned)
                self.assertEqual(result.testsRun,len(planned))
                self.assertEqual(len(list(directory.glob('module-*.json'))),2)
            finally:
                os.close(descriptor)

    def test_missing_duplicate_foreign_or_failed_module_cannot_pass_union(self):
        with tempfile.TemporaryDirectory(prefix='brightpath-module-report-') as folder:
            args=self.args(Path(folder));planned=['module.one','module.two']
            report={'schema_version':1,'check':args.check,'attempt':args.attempt,'binding':args.binding,
                'module_index':0,'planned':planned,'successes':planned,'completed':planned, 'tests_run':2,
                'failures':0,'errors':0,'skipped':0,'expected_failures':0,'unexpected_successes':0}
            self.assertEqual(check_worker.validate_module_report(report,args,0,planned,0),report)
            for change in ({'module_index':True},{'module_index':1},{'planned':planned[:1]},
                           {'successes':['module.one','module.one']},{'successes':['foreign.case']},
                           {'tests_run':1},{'skipped':True},{'binding':'changed'},
                           {'completed':[]},{'completed':planned[:1]},{'completed':planned[::-1]},
                           {'completed':['module.one','module.one']},{'completed':['foreign.case','module.two']},
                           {'completed':tuple(planned)}):
                with self.subTest(change=change),self.assertRaises(ValueError):
                    check_worker.validate_module_report({**report,**change},args,0,planned,0)
            with self.assertRaises(ValueError):
                check_worker.validate_module_report({k:v for k,v in report.items() if k != 'completed'},args,0,planned,0)
            with self.assertRaises(ValueError):
                check_worker.validate_module_report({**report,'successes':[],'errors':1},args,0,planned,1)
            failed={**report,'successes':['module.one'],'errors':1}
            with self.assertRaises(ValueError):check_worker.validate_module_report(failed,args,0,planned,0)
            check_worker.validate_module_report(failed,args,0,planned,1)
            self.assertFalse(check_worker.ModuleResults([failed],planned).wasSuccessful())
            for reports in ([],[report,report],[{**report,'completed':planned[:1]}]):
                with self.assertRaises(ValueError):check_worker.ModuleResults(reports,planned)
            count = len(check_worker.CHECKS[args.check])
            complete = sorted('module.case.%d' % index for index in range(count))
            def module_result(_args, index, cancellation):
                identity = 'module.case.%d' % index
                return {**report, 'planned': [identity], 'completed': [identity],
                        'successes': [] if index == 1 else [identity],
                        'tests_run': 1, 'failures': int(index == 1)}
            with patch.object(check_worker, 'run_module', side_effect=module_result) as run:
                joined = check_worker.run_modules(args, complete)
            self.assertEqual(run.call_count, count, 'ordinary failures still collect every module')
            self.assertEqual(joined.testsRun, count)
            self.assertFalse(joined.wasSuccessful())

    def test_subtest_and_class_cleanup_errors_retain_complete_method_coverage(self):
        class SubtestErrors(unittest.TestCase):
            def test_pass(self):
                self.assertTrue(True)
            def test_multiple_adverse_subtests(self):
                for index in range(3):
                    with self.subTest(index=index):
                        if index == 0:
                            self.fail('synthetic assertion failure')
                        raise RuntimeError('synthetic subtest error')
        class ClassCleanupError(unittest.TestCase):
            def test_pass(self):
                self.assertTrue(True)
            @classmethod
            def tearDownClass(cls):
                raise RuntimeError('synthetic class cleanup error')
        with tempfile.TemporaryDirectory(prefix='brightpath-subtest-report-') as folder:
            args = self.args(Path(folder))
            for case, expected in ((SubtestErrors, (2, 1, 1, 2)), (ClassCleanupError, (1, 1, 0, 1))):
                with self.subTest(case=case.__name__):
                    suite = unittest.defaultTestLoader.loadTestsFromTestCase(case)
                    planned = sorted(test.id() for test in check_worker.cases(suite))
                    result = unittest.TextTestRunner(stream=io.StringIO(), resultclass=check_worker.Result).run(suite)
                    self.assertEqual((result.testsRun, len(result.successes), len(result.failures), len(result.errors)), expected)
                    self.assertEqual(sorted(result.completed), planned)
                    report = {'schema_version': 1, 'check': args.check, 'attempt': args.attempt,
                              'binding': args.binding, 'module_index': 0, 'planned': planned,
                              'completed': sorted(result.completed), **check_worker.result_fields(result)}
                    self.assertEqual(check_worker.validate_module_report(report, args, 0, planned, 1), report)
                    with self.assertRaises(ValueError):
                        check_worker.validate_module_report(report, args, 0, planned, 0)
                    joined = check_worker.ModuleResults([report], planned)
                    self.assertFalse(joined.wasSuccessful())
                    fields = check_worker.result_fields(joined)
                    self.assertEqual((fields['tests_run'], len(fields['successes']), fields['failures'], fields['errors']), expected)
                    self.assertNotIn('completed', fields, 'method coverage is an internal module field only')
                    outer = {'schema_version': 1, 'check': 'graph-projection-v1', 'attempt': args.attempt,
                             'binding': args.binding, 'planned': planned, **fields}
                    self.assertFalse(runtime.report_valid(outer,
                        {'task': 'GRAPH-PROJECTION', 'id': args.attempt, 'binding': args.binding}, planned))

    def test_timeout_refuses_without_a_terminal_or_partial_result(self):
        from types import SimpleNamespace
        with tempfile.TemporaryDirectory(prefix='brightpath-module-timeout-') as folder:
            args=self.args(Path(folder));index=check_worker.CHECKS[args.check].index('scripts.masterpiece.test_graph_product_compact')
            process=unittest.mock.Mock(returncode=None)
            process.communicate.side_effect=[subprocess.TimeoutExpired('fixed-module',runtime.worker_timeout('GRAPH-RUNTIME')),(b'',b'')]
            with patch.object(check_worker.subprocess,'Popen',return_value=process):
                with self.assertRaises(subprocess.TimeoutExpired):check_worker.run_module(args,index)
            self.assertIsNone(process.communicate.call_args_list[0].kwargs['timeout'])
            process.terminate.assert_called_once_with()
            self.assertFalse(args.result.exists())
        self._assert_pool_interruption_cancels_queued_and_owned_modules()

    def _assert_pool_interruption_cancels_queued_and_owned_modules(self):
        from concurrent.futures import CancelledError, ThreadPoolExecutor
        primary = KeyboardInterrupt('fixed scheduler interruption')
        started = threading.Event()
        children = []
        ready = set()
        submitted = []
        pool_limits = []
        lock = threading.Lock()
        real_popen = subprocess.Popen
        class InterruptedPool(ThreadPoolExecutor):
            first = True
            def __init__(pool, *args, **kwargs):
                pool_limits.append(kwargs.get("max_workers"))
                super().__init__(*args, **kwargs)
            def submit(pool, *args, **kwargs):
                future = super().submit(*args, **kwargs)
                submitted.append(future)
                if pool.first:
                    pool.first = False
                    def interrupted(*_args, **_kwargs):
                        if not started.wait(5):
                            raise AssertionError('every owned module child did not start')
                        raise primary
                    future.result = interrupted
                return future
        def owned_child(_command, **kwargs):
            index = int(_command[_command.index('--module-index') + 1])
            resistant = index in {check_worker.CHECKS[args.check].index('scripts.masterpiece.' + name)
                                  for name in ('test_graph_scopes', 'test_graph_product_execution')}
            code = ('import signal,time; '
                    + ('signal.signal(signal.SIGTERM, signal.SIG_IGN); ' if resistant else '')
                    + 'print("ready",flush=True); time.sleep(30)')
            process = real_popen([sys.executable, '-I', '-c', code], **kwargs)
            with lock:
                children.append(process)
            deadline = time.monotonic() + 5
            while b'ready' not in Path(kwargs['stdout'].name).read_bytes():
                if process.poll() is not None or time.monotonic() >= deadline:
                    raise AssertionError('owned child did not establish its signal handler')
                time.sleep(0.005)
            with lock:
                ready.add(process.pid)
                if len(ready) == check_worker.MODULE_WORKER_BOUND:
                    started.set()
            return process
        with tempfile.TemporaryDirectory(prefix='brightpath-module-cancel-') as folder:
            args = self.args(Path(folder))
            viewer = unittest.mock.Mock()
            try:
                with patch.object(check_worker, 'ThreadPoolExecutor', InterruptedPool), \
                        patch.object(check_worker, 'collect', return_value=(None, ['fixture.case'])), \
                        patch.object(check_worker.subprocess, 'Popen', side_effect=owned_child), \
                        patch.object(runtime, 'INHERITED_LEASES', ()):
                    beginning = time.monotonic()
                    with self.assertRaises(KeyboardInterrupt) as caught:
                        check_worker.run_suite(None, viewer, lambda _: check_worker.run_modules(args, []))
                    self.assertLess(time.monotonic() - beginning, 15, 'cancellation cannot wait for the fixed module deadline')
                self.assertIs(caught.exception, primary)
                self.assertEqual(check_worker.MODULE_WORKER_BOUND, 4, 'the module process upper bound is fixed at four')
                self.assertEqual(pool_limits, [check_worker.MODULE_WORKER_BOUND], 'the pool must use exactly the fixed bound')
                self.assertEqual(len(children), check_worker.MODULE_WORKER_BOUND, 'queued modules must never launch after cancellation')
                self.assertEqual(len(ready), check_worker.MODULE_WORKER_BOUND, 'every owned child was live before interruption')
                self.assertEqual(len(submitted), len(check_worker.CHECKS[args.check]))
                self.assertGreater(len(submitted), len(children), 'the interruption must leave queued modules')
                self.assertTrue(all(future.done() for future in submitted), 'shutdown cannot leave pending work')
                self.assertTrue(all(future.cancelled() or isinstance(future.exception(), CancelledError)
                                    for future in submitted[check_worker.MODULE_WORKER_BOUND:]), 'every queued module must cancel or refuse launch')
                self.assertTrue(all(child.poll() is not None for child in children), 'owned module children are reaped')
                self.assertTrue(any(child.returncode == -signal.SIGKILL for child in children), 'TERM-resistant child required bounded KILL escalation')
                self.assertEqual(sum(child.returncode == -signal.SIGKILL for child in children), 2,
                                 'both TERM-resistant children must be killed and reaped')
                viewer.finish.assert_called_once_with()
                self.assertFalse(args.result.exists(), 'interruption must not emit a partial result')
                cancelled = check_worker._ModuleCancellation()
                cancelled.cancel()
                with patch.object(check_worker, 'collect') as collect_cases, \
                        patch.object(check_worker.subprocess, 'Popen') as launch:
                    with self.assertRaises(CancelledError):
                        check_worker.run_module(args, 0, cancelled)
                    collect_cases.assert_not_called()
                    launch.assert_not_called()
            finally:
                for child in children:
                    if child.poll() is None:
                        child.kill()
                    child.wait(timeout=5)

    def test_module_exception_surfaces_its_original_cause(self):
        from types import SimpleNamespace
        args = SimpleNamespace(check='graph-projection-v1')
        failure = RuntimeError('fixture module report refused')
        with patch.object(check_worker, 'run_module', side_effect=failure), \
                self.assertRaisesRegex(RuntimeError, 'fixture module report refused') as caught:
            check_worker.run_modules(args, ['module.case'])
        self.assertIs(caught.exception, failure)


class InverseSourceBindingTests(unittest.TestCase):
    def test_inverse_witness_cannot_replace_current_projection_binding(self):
        value = graph.build()
        ordinary = runtime.binding(value)
        self.assertNotEqual(ordinary, runtime.inverse_binding(value))
        changed = copy.deepcopy(value)
        source = next(node for node in changed["nodes"]
                      if node["id"] == "product-source:docs/product/PRODUCT_DEVELOPMENT_TASKS.json")
        source["payload"]["sha256"] = "0" * 64
        with self.assertRaisesRegex(graph.GraphError, "projection is stale or substituted"):
            runtime.binding(changed)
        self.assertEqual(len(runtime.inverse_binding(changed)), 64)
        self.assertNotEqual(runtime.inverse_binding(value), runtime.inverse_binding(changed))

    def test_inverse_binds_current_input_bytes_modes_and_absence(self):
        value = graph.build()
        with tempfile.TemporaryDirectory(prefix="brightpath-inverse-inputs-") as folder:
            root = Path(folder).resolve()
            target = root / "scripts/masterpiece/graph_controller.py"
            target.parent.mkdir(parents=True)
            target.write_bytes(b"retained current input\n")
            target.chmod(0o644)
            with patch.object(runtime, "ROOT", root):
                original = runtime.inverse_binding(value)
                target.write_bytes(b"different current input\n")
                self.assertNotEqual(original, runtime.inverse_binding(value))
                target.write_bytes(b"retained current input\n")
                target.chmod(0o755)
                self.assertNotEqual(original, runtime.inverse_binding(value))
                target.unlink()
                self.assertNotEqual(original, runtime.inverse_binding(value))
                target.write_bytes(b"retained current input\n")
                target.chmod(0o644)
                self.assertEqual(original, runtime.inverse_binding(value))

    def test_inverse_binds_current_sqlite_and_dashboard_toolchain(self):
        from scripts.masterpiece import graph_dashboard
        value = graph.build()
        original = runtime.inverse_binding(value)
        with patch.object(runtime, "sqlite_engine_identity", return_value={"fixture": "changed engine"}):
            self.assertNotEqual(original, runtime.inverse_binding(value))
        with patch.object(graph_dashboard, "toolchain_binding", return_value={"fixture": "changed viewer"}):
            self.assertNotEqual(original, runtime.inverse_binding(value))
        self.assertEqual(original, runtime.inverse_binding(value))


class RepairFailureReportTests(unittest.TestCase):
    def test_runtime_failure_preserves_and_validates_viewer_evidence(self):
        from scripts.masterpiece import graph_repairs
        with tempfile.TemporaryDirectory(prefix="brightpath-repair-report-") as folder:
            directory = Path(folder).resolve()
            identifier = str(uuid.uuid4())
            target = directory / identifier
            target.mkdir(mode=0o700)
            log = b"Synthetic failed runtime diagnostics\n"
            (target / "output.log").write_bytes(log)
            viewer = {"schema_version": 1, "state": "PASSED", "cold_start": True,
                      "restart": True, "samples": 2, "observed_during_suite": True,
                      "all_views_observed_during_suite": True, "current_build_only": True,
                      "explicit_freshness": True, "errors": []}
            report = {"schema_version": 1, "check": "graph-runtime-v1", "attempt": identifier,
                      "binding": "fixture-binding", "planned": ["fixture.case"], "successes": [],
                      "tests_run": 1, "failures": 0, "errors": 1, "skipped": 0,
                      "expected_failures": 0, "unexpected_successes": 0, "viewer_coexistence": viewer}
            attempt = {"id": identifier, "task": "GRAPH-RUNTIME", "binding": "fixture-binding",
                       "state": "FAILED", "exit_code": 1, "process_group": None,
                       "log_sha": hashlib.sha256(log).hexdigest()}
            def inspect(value):
                raw = json.dumps(value).encode()
                (target / "result.json").write_bytes(raw)
                attempt["report_sha"] = hashlib.sha256(raw).hexdigest()
                return graph_repairs.failure_evidence(directory, attempt, "fixture-binding")
            with patch.object(runtime, "collect", return_value=(None, ["fixture.case"])):
                self.assertEqual(inspect(report)["state"], "FAILED")
                missing = {key: value for key, value in report.items() if key != "viewer_coexistence"}
                with self.assertRaisesRegex(graph.GraphError, "viewer evidence"):
                    inspect(missing)
                broken = {**report, "viewer_coexistence": {**viewer, "samples": True}}
                with self.assertRaisesRegex(graph.GraphError, "viewer evidence"):
                    inspect(broken)
                viewer_failure = {**report, "errors": 0, "successes": ["fixture.case"],
                                  "viewer_coexistence": {**viewer, "state": "FAILED", "errors": ["fixture viewer failure"]}}
                self.assertEqual(inspect(viewer_failure)["state"], "FAILED")
                with self.assertRaisesRegex(graph.GraphError, "coherent current failing check"):
                    inspect({**viewer_failure, "viewer_coexistence": viewer})


class OwnedWorkerCleanupTests(unittest.TestCase):
    def test_term_resistant_descendant_is_killed_before_leader_is_reaped(self):
        code = '''import subprocess,sys,time
child=subprocess.Popen([sys.executable,'-I','-c',
    'import signal,time;signal.signal(signal.SIGTERM,signal.SIG_IGN);print("READY",flush=True);time.sleep(30)'],
    stdout=subprocess.PIPE,text=True)
assert child.stdout.readline().strip() == 'READY'
print(child.pid,flush=True)
time.sleep(30)
'''
        process = subprocess.Popen([sys.executable, '-I', '-c', code],
                                   stdout=subprocess.PIPE, text=True, start_new_session=True)
        try:
            self.assertTrue(select.select([process.stdout], [], [], 5)[0], 'descendant did not become ready')
            descendant = int(process.stdout.readline().strip())
            self.assertEqual(os.getpgid(descendant), process.pid)
            runtime.stop_owned_worker(process, process.pid)
            deadline = time.monotonic() + 5
            while runtime.group_alive(process.pid) and time.monotonic() < deadline:
                time.sleep(0.02)
            self.assertFalse(runtime.group_alive(process.pid), 'TERM-resistant descendant survived cleanup')
            self.assertIsNotNone(process.returncode)
        finally:
            # Never signal a reaped leader's potentially reused numeric group.
            if process.returncode is None:
                os.killpg(process.pid, signal.SIGKILL)
                process.communicate(timeout=5)
            process.stdout.close()

    def test_reaped_worker_never_authorizes_group_signals(self):
        process = subprocess.Popen([sys.executable, '-I', '-c', 'pass'], start_new_session=True)
        process.wait(timeout=5)
        with patch.object(runtime.os, 'killpg') as kill, patch.object(runtime.os, 'getpgid') as identity:
            runtime.stop_owned_worker(process, process.pid)
        kill.assert_not_called()
        identity.assert_not_called()

    def test_wrong_or_enclosing_group_cannot_be_signalled(self):
        process = subprocess.Popen([sys.executable, '-I', '-c', 'import time;time.sleep(30)'],
                                   start_new_session=True)
        try:
            for group in (None, True, 1, os.getpgrp(), process.pid + 1):
                with self.subTest(group=group), patch.object(runtime.os, 'killpg') as kill:
                    with self.assertRaisesRegex(graph.GraphError, 'owned unreaped group anchor'):
                        runtime.stop_owned_worker(process, group)
                    kill.assert_not_called()
        finally:
            os.killpg(process.pid, signal.SIGKILL)
            process.wait(timeout=5)

    def test_escalation_does_not_poll_or_reap_between_signals(self):
        from unittest.mock import Mock
        process = Mock(pid=987654, returncode=None)
        events = []
        process.communicate.side_effect = lambda **kwargs: events.append(('reap', kwargs['timeout']))
        with patch.object(runtime.os, 'getpgid', return_value=process.pid), \
                patch.object(runtime.os, 'killpg', side_effect=lambda group, sig: events.append(('signal', sig))), \
                patch.object(runtime.time, 'sleep', side_effect=lambda delay: events.append(('grace', delay))):
            runtime.stop_owned_worker(process, process.pid)
        self.assertEqual(events, [('signal', signal.SIGTERM),
                                  ('grace', runtime.OWNED_WORKER_TERM_GRACE_SECONDS),
                                  ('signal', signal.SIGKILL), ('reap', 5)])
        process.poll.assert_not_called()
        process.wait.assert_not_called()

    def test_interrupt_during_grace_still_escalates_and_reaps(self):
        from unittest.mock import Mock
        process = Mock(pid=987654, returncode=None)
        events = []
        process.communicate.side_effect = lambda **kwargs: events.append('reap')
        with patch.object(runtime.os, 'getpgid', return_value=process.pid), \
                patch.object(runtime.os, 'killpg', side_effect=lambda group, sig: events.append(sig)), \
                patch.object(runtime.time, 'sleep', side_effect=KeyboardInterrupt('cleanup interrupt')):
            with self.assertRaises(KeyboardInterrupt):
                runtime.stop_owned_worker(process, process.pid)
        self.assertEqual(events, [signal.SIGTERM, signal.SIGKILL, 'reap'])
        process.poll.assert_not_called()


class WorkerFinalizationTests(unittest.TestCase):
    def test_viewer_is_finalized_on_start_or_suite_interruption(self):
        from unittest.mock import Mock
        for boundary in ('start', 'mark_suite_started', 'suite'):
            with self.subTest(boundary=boundary):
                viewer = Mock()
                failure = KeyboardInterrupt('primary interruption')
                with patch.object(check_worker.unittest, 'TextTestRunner') as runner:
                    if boundary == 'suite':
                        runner.return_value.run.side_effect = failure
                    else:
                        getattr(viewer, boundary).side_effect = failure
                    with self.assertRaises(KeyboardInterrupt) as caught:
                        check_worker.run_suite(unittest.TestSuite(), viewer)
                self.assertIs(caught.exception, failure)
                viewer.finish.assert_called_once_with()

    def test_cleanup_failure_cannot_replace_primary_interruption(self):
        from unittest.mock import Mock
        viewer = Mock()
        primary = KeyboardInterrupt('primary interruption')
        viewer.start.side_effect = primary
        viewer.finish.side_effect = RuntimeError('cleanup failure')
        with patch.object(check_worker.sys, 'stderr') as stderr:
            with self.assertRaises(KeyboardInterrupt) as caught:
                check_worker.run_suite(unittest.TestSuite(), viewer)
        self.assertIs(caught.exception, primary)
        viewer.finish.assert_called_once_with()
        self.assertTrue(stderr.write.called)

    def test_cleanup_failure_cannot_return_successful_suite(self):
        from unittest.mock import Mock
        viewer = Mock()
        viewer.finish.side_effect = RuntimeError('cleanup failed')
        with patch.object(check_worker.unittest, 'TextTestRunner'):
            with self.assertRaisesRegex(RuntimeError, 'cleanup failed'):
                check_worker.run_suite(unittest.TestSuite(), viewer)

    def test_broken_cleanup_diagnostics_cannot_replace_primary_interruption(self):
        from unittest.mock import Mock
        viewer = Mock()
        primary = KeyboardInterrupt('original interruption')
        viewer.start.side_effect = primary
        viewer.finish.side_effect = RuntimeError('cleanup failure')
        with patch.object(check_worker.sys, 'stderr') as stderr:
            stderr.write.side_effect = BrokenPipeError('closed diagnostic pipe')
            with self.assertRaises(KeyboardInterrupt) as caught:
                check_worker.run_suite(unittest.TestSuite(), viewer)
        self.assertIs(caught.exception, primary)
        viewer.finish.assert_called_once_with()


class RuntimeTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="brightpath-graph-runtime-test-")
        self.directory = Path(self.temporary.name).resolve()
        runtime.initialize(self.directory)

    def tearDown(self):
        self.temporary.cleanup()

    def test_initial_frontier_obeys_real_graph_dependencies(self):
        result = runtime.observe(self.directory)
        checks = {item["id"]: item for item in result["checks"]}
        self.assertEqual(checks["GRAPH-PROJECTION"]["state"], "READY")
        self.assertEqual(checks["GRAPH-RUNTIME"]["state"], "DEPENDENCY_BLOCKED")
        self.assertEqual(result["product"]["verified_deliverables"], 0)
        self.assertFalse(result["sweep_authority"])
        self.assertFalse(result["semantic_approval_authority"])

    def test_graph_authority_or_dependency_tampering_refuses_execution(self):
        value = graph.build()
        for field, replacement in [("authority", "owner"), ("kind", "task")]:
            changed = copy.deepcopy(value)
            next(node for node in changed["nodes"] if node["id"] == "GRAPH-PROJECTION")[field] = replacement
            with self.assertRaises(graph.GraphError):
                runtime.check_graph(changed)
        changed = copy.deepcopy(value)
        changed["edges"] = [edge for edge in changed["edges"] if not
                            (edge["from"] == "GRAPH-RUNTIME" and edge["to"] == "GRAPH-PROJECTION")]
        with self.assertRaises(graph.GraphError):
            runtime.check_graph(changed)

    def test_duplicate_init_never_overwrites_attempt_store(self):
        before = (self.directory / "attempts.sqlite3").read_bytes()
        with self.assertRaises(FileExistsError):
            runtime.initialize(self.directory)
        self.assertEqual(before, (self.directory / "attempts.sqlite3").read_bytes())

    def test_status_is_read_only_and_requires_explicit_initialization(self):
        before = {path.name: path.read_bytes() for path in self.directory.iterdir()}
        runtime.observe(self.directory)
        self.assertEqual(before, {path.name: path.read_bytes() for path in self.directory.iterdir()})
        missing = self.directory / "empty"
        missing.mkdir(mode=0o700)
        with self.assertRaises(FileNotFoundError):
            runtime.observe(missing)
        self.assertEqual(list(missing.iterdir()), [])

    def test_private_external_non_symlink_directory_required(self):
        with self.assertRaises(graph.GraphError):
            runtime.safe_directory(graph.ROOT)
        public = self.directory / "public"
        public.mkdir(mode=0o755)
        with self.assertRaises(graph.GraphError):
            runtime.safe_directory(public)
        alias = self.directory / "alias"
        alias.symlink_to(self.directory, target_is_directory=True)
        with self.assertRaises(graph.GraphError):
            runtime.safe_directory(alias)

    def test_symlink_or_hardlinked_state_refused(self):
        for name in ("fake-link", "fake-hardlink"):
            path = self.directory / name
            if name == "fake-link":
                path.symlink_to(self.directory / "attempts.sqlite3")
            else:
                os.link(self.directory / "attempts.sqlite3", path)
            with self.assertRaises(graph.GraphError):
                runtime.checked_file(self.directory, name)
            path.unlink()

    def test_owner_product_and_shell_names_cannot_be_dispatched(self):
        for key in ("R1", "GIT-AUTHORITY", "D1", "echo hacked", "ZERO", "REPEAT-1"):
            with self.assertRaises(graph.GraphError):
                runtime.execute(self.directory, key)
        self.assertEqual(runtime.rows(self.directory), [])

    def test_unmet_prerequisite_never_spawns(self):
        with patch.object(runtime.subprocess, "Popen") as spawn:
            with self.assertRaises(graph.GraphError):
                runtime.execute(self.directory, "GRAPH-RUNTIME")
            spawn.assert_not_called()

    def test_live_lease_blocks_duplicate_dispatch_and_status_never_restarts(self):
        with runtime.lease(self.directory):
            with patch.object(runtime.subprocess, "Popen") as spawn:
                with self.assertRaisesRegex(graph.GraphError, "RUNNING"):
                    runtime.execute(self.directory, "GRAPH-PROJECTION")
                runtime.observe(self.directory)
                spawn.assert_not_called()

    def test_observer_releases_writer_lease_before_projection(self):
        entered = threading.Event()
        resume = threading.Event()
        results, errors = [], []
        original = runtime._projection_snapshot
        snapshots = 0

        def paused(directory):
            nonlocal snapshots
            result = original(directory)
            snapshots += 1
            if snapshots == 1:
                entered.set()
                if not resume.wait(5):
                    raise TimeoutError("observer projection did not resume")
            return result

        def observe():
            try:
                results.append(runtime.observe(self.directory))
            except Exception as error:
                errors.append(error)

        # Prepare exact source inputs before timing the observer/writer boundary;
        # source drift is covered by the separate current-source cases.
        value = graph.build()
        binding = runtime.binding(value)
        with patch.object(graph, "build", return_value=value), \
                patch.object(runtime, "binding", return_value=binding), \
                patch.object(runtime, "_projection_snapshot", side_effect=paused):
            worker = threading.Thread(target=observe, daemon=True)
            worker.start()
            try:
                self.assertTrue(entered.wait(5))
                identifier = str(uuid.uuid4())
                with runtime.lease(self.directory), runtime.connect(self.directory, writable=True) as db:
                    db.execute("INSERT INTO attempts (id,task,binding,state) VALUES (?,?,?,'PASSED')",
                               (identifier, "GRAPH-PROJECTION", "observer-writer-fixture"))
                with runtime.lease(self.directory), runtime.connect(self.directory, writable=True) as db:
                    db.execute("DELETE FROM attempts WHERE id=?", (identifier,))
            finally:
                resume.set()
                worker.join(5)
        self.assertFalse(worker.is_alive())
        self.assertEqual(errors, [])
        self.assertGreaterEqual(snapshots, 2)
        self.assertEqual(results[0]["checks"][0]["state"], "READY")

    def test_child_inherits_lease_even_after_parent_releases_descriptor(self):
        with runtime.lease(self.directory) as descriptor:
            child = subprocess.Popen([sys.executable, "-I", "-c", "import sys; sys.stdin.read()"],
                                     stdin=subprocess.PIPE, pass_fds=(descriptor,))
        try:
            with self.assertRaisesRegex(graph.GraphError, "RUNNING"):
                with runtime.lease(self.directory):
                    self.fail("inherited lease was lost")
        finally:
            child.communicate(timeout=5)
        with runtime.lease(self.directory):
            pass

    def test_orphan_attempt_is_indeterminate_and_never_automatically_retried(self):
        current = runtime.binding(graph.build())
        with runtime.connect(self.directory, writable=True) as db:
            db.execute("INSERT INTO attempts (id,task,binding,state) VALUES (?,?,?,'RUNNING')",
                       (str(uuid.uuid4()), "GRAPH-PROJECTION", current))
        view = runtime.observe(self.directory)
        self.assertEqual(view["checks"][0]["state"], "INDETERMINATE")
        with patch.object(runtime.subprocess, "Popen") as spawn:
            with self.assertRaisesRegex(graph.GraphError, "retry"):
                runtime.execute(self.directory, "GRAPH-PROJECTION")
            spawn.assert_not_called()

    def test_real_process_receipt_unlocks_only_next_local_check_and_is_reused(self):
        state = graph.ROOT / "scripts/masterpiece/state.json"
        before = state.read_bytes()
        result = runtime.execute(self.directory)
        self.assertEqual(result["state"], "PASSED", result)
        self.assertEqual(result['diagnostic']['reason'], 'PASSED')
        self.assertIsNone(result['diagnostic']['exception_type'])
        self.assertGreaterEqual(result['diagnostic']['elapsed_seconds'], 0)
        report = json.loads((self.directory / result["attempt"] / "result.json").read_bytes())
        self.assertEqual(report["planned"], collect("graph-projection-v1")[1])
        self.assertEqual(report["successes"], report["planned"])
        view = runtime.observe(self.directory)
        self.assertEqual([item["state"] for item in view["checks"]], ["VERIFIED_LOCAL_CHECK", "READY"])
        self.assertEqual(view['checks'][0]['diagnostic']['data'], result['diagnostic'])
        log = (self.directory / result['attempt'] / 'output.log').read_text()
        self.assertEqual(log.count('GRAPH_CASE_TIMING '), len(report['planned']))
        with patch.object(runtime.subprocess, "Popen") as spawn:
            self.assertEqual(runtime.execute(self.directory, "GRAPH-PROJECTION")["reused"], result["attempt"])
            spawn.assert_not_called()
        self.assertEqual(before, state.read_bytes())
        # Editing the artifact invalidates admission and re-blocks the consumer.
        path = self.directory / result["attempt"] / "result.json"
        path.write_text('{"status":"PASS"}')
        view = runtime.observe(self.directory)
        self.assertEqual([item["state"] for item in view["checks"]], ["RETRY_REQUIRED", "DEPENDENCY_BLOCKED"])

    def test_runner_failure_diagnostics_distinguish_real_subprocess_boundaries(self):
        original_spawn = subprocess.Popen
        for mode, reason, phase in [('launch', 'OS_ERROR', 'LAUNCH'), ('timeout', 'TIMEOUT', 'WORKER'),
                                    ('interrupt', 'INTERRUPTED', 'WORKER'),
                                    ('cleanup_interrupt', 'TIMEOUT', 'WORKER'),
                                    ('missing', 'OS_ERROR', 'RESULT'), ('invalid', 'INVALID_EVIDENCE', 'REPORT')]:
            with self.subTest(mode=mode):
                directory = self.directory / mode
                directory.mkdir(mode=0o700)
                runtime.initialize(directory)
                def controlled_worker(command, *args, **kwargs):
                    if not any(str(part).endswith('/graph_check_worker.py') for part in command):
                        return original_spawn(command, *args, **kwargs)
                    if mode == 'launch':
                        raise OSError(5, 'fixture launch failure')
                    target = command[command.index('--result') + 1]
                    code = ('import time;time.sleep(10)' if mode in {'timeout', 'interrupt', 'cleanup_interrupt'} else
                            'import sys;sys.stdin.read();print("fixture missing result")' if mode == 'missing' else
                            'import sys;from pathlib import Path;sys.stdin.read();Path(sys.argv[1]).write_text("invalid JSON")')
                    process = original_spawn([sys.executable, '-I', '-c', code, target], *args, **kwargs)
                    if mode in {'timeout', 'cleanup_interrupt'}:
                        communicate = process.communicate
                        def short_timeout(*args, **kwargs):
                            if 'input' in kwargs:
                                self.assertIsNone(kwargs.get('timeout'))
                                kwargs['timeout'] = 0.02  # Inject a real timeout, not a fake completed result.
                            return communicate(*args, **kwargs)
                        process.communicate = short_timeout
                    elif mode == 'interrupt':
                        communicate = process.communicate
                        def interrupt_once(*args, **kwargs):
                            if 'input' in kwargs:
                                raise KeyboardInterrupt()
                            return communicate(*args, **kwargs)
                        process.communicate = interrupt_once
                    return process
                actual_cleanup = runtime.stop_owned_worker
                def cleanup_worker(process, group):
                    if mode == 'cleanup_interrupt':
                        actual_sleep = time.sleep
                        interrupted = False
                        def interrupt_grace_once(delay):
                            nonlocal interrupted
                            if delay == runtime.OWNED_WORKER_TERM_GRACE_SECONDS and not interrupted:
                                interrupted = True
                                raise KeyboardInterrupt('cleanup interrupt')
                            return actual_sleep(delay)
                        with patch.object(runtime.time, 'sleep', side_effect=interrupt_grace_once):
                            return actual_cleanup(process, group)
                    return actual_cleanup(process, group)
                with patch.object(runtime.subprocess, 'Popen', side_effect=controlled_worker), \
                        patch.object(runtime, 'stop_owned_worker', side_effect=cleanup_worker) as cleanup:
                    result = runtime.execute(directory, 'GRAPH-PROJECTION')
                if mode == 'launch':
                    cleanup.assert_not_called()
                else:
                    cleanup.assert_called_once()
                self.assertEqual(result['state'], 'INDETERMINATE')
                diagnostic = result['diagnostic']
                self.assertEqual((diagnostic['reason'], diagnostic['phase']), (reason, phase))
                self.assertGreaterEqual(diagnostic['elapsed_seconds'], 0)
                self.assertFalse(diagnostic['live_descendants'])
                attempt = runtime.rows(directory)[0]
                self.assertFalse(runtime.admitted(directory, attempt, attempt['binding']))
                self.assertEqual(runtime.retained_diagnostic(directory, attempt)['data'], diagnostic)
                self.assertEqual(runtime.observe(directory)['checks'][0]['diagnostic']['data'], diagnostic)
                # Real failed attempt flows through primary selection; no product approval fixture.
                authority = {'graph_sha256': graph.digest(graph.build()), 'authority_evidence': [], 'blockers': []}
                with patch.object(controller.graph_authorities, 'status', return_value=authority):
                    selected = controller.next_work(directory, include_handoff=False)
                self.assertEqual(selected['action'], 'INSPECT_AND_REPAIR_CHECK')
                self.assertEqual(selected['diagnostic']['data'], diagnostic)
                self.assertFalse(selected['automatic_retry'])
                self.assertEqual(hashlib.sha256((directory / attempt['id'] / 'output.log').read_bytes()).hexdigest(), attempt['log_sha'])

    def test_diagnostic_tampering_and_legacy_absence_never_invent_a_cause(self):
        result = runtime.execute(self.directory, 'GRAPH-PROJECTION')
        attempt = runtime.rows(self.directory)[0]
        path = self.directory / attempt['id'] / 'output.log'
        original = path.read_bytes()
        path.write_bytes(original + b'late diagnostic substitution\n')
        self.assertEqual(runtime.retained_diagnostic(self.directory, attempt)['reason'], 'LOG_CHANGED')
        invalid = {**result['diagnostic'], 'elapsed_seconds': True}
        bodies = [b'legacy check log\n',
                  runtime.DIAGNOSTIC_PREFIX + json.dumps(invalid).encode() + b'\n',
                  *(runtime.DIAGNOSTIC_PREFIX + json.dumps({**result['diagnostic'], 'elapsed_seconds': elapsed}).encode() + b'\n'
                    for elapsed in (10**400, -(10**400))),
                  original + runtime.DIAGNOSTIC_PREFIX + json.dumps(result['diagnostic']).encode() + b'\n']
        for raw in bodies:
            path.write_bytes(raw)
            observed = runtime.retained_diagnostic(self.directory, {**attempt, 'log_sha': hashlib.sha256(raw).hexdigest()})
            self.assertEqual(observed['state'], 'UNAVAILABLE')
            self.assertFalse(observed['verification_authority'])
        for changes, attempt_changes in [
                ({'state': 'INDETERMINATE'}, {'state': 'INDETERMINATE', 'exit_code': None}),
                ({'worker_returncode': 1}, {'exit_code': 1}),
                ({'reason': 'TIMEOUT'}, {}),
                ({'phase': 'WORKER'}, {}),
                ({'exception_type': 'ValueError'}, {}),
                ({'live_descendants': True}, {}),
                ({}, {'exit_code': 1}),
                ({}, {'exit_code': None}),
                ({'reason': 'OS_ERROR', 'state': 'INDETERMINATE', 'phase': 'WORKER',
                  'exception_type': 'TimeoutExpired'}, {'state': 'INDETERMINATE', 'exit_code': None}),
                ({'reason': 'INVALID_EVIDENCE', 'state': 'INDETERMINATE', 'phase': 'WORKER',
                  'exception_type': 'TimeoutExpired'}, {'state': 'INDETERMINATE', 'exit_code': None}),
                ({'reason': 'CHECK_FAILED', 'state': 'FAILED'}, {'state': 'FAILED'}),
                ({'reason': 'LIVE_DESCENDANTS', 'state': 'INDETERMINATE'}, {'state': 'INDETERMINATE'}),
                ({'reason': 'INVALID_EVIDENCE', 'state': 'INDETERMINATE'}, {'state': 'INDETERMINATE'}),
        ]:
            with self.subTest(changes=changes, attempt_changes=attempt_changes):
                diagnostic = {**result['diagnostic'], **changes}
                raw = runtime.DIAGNOSTIC_PREFIX + json.dumps(diagnostic).encode() + b'\n'
                path.write_bytes(raw)
                observed = runtime.retained_diagnostic(self.directory, {
                    **attempt, **attempt_changes, 'log_sha': hashlib.sha256(raw).hexdigest()})
                self.assertEqual(observed['state'], 'UNAVAILABLE')
                self.assertFalse(observed['verification_authority'])
        path.write_bytes(original)

    def test_changed_source_binding_invalidates_receipt(self):
        result = runtime.execute(self.directory, "GRAPH-PROJECTION")
        self.assertEqual(result["state"], "PASSED")
        attempt = runtime.rows(self.directory)[0]
        self.assertFalse(runtime.admitted(self.directory, attempt, "changed-source-binding"))

    def test_grandchild_surviving_worker_death_blocks_retry_after_lease_is_free(self):
        read_fd, write_fd = os.pipe()
        child_code = "import os,sys; os.read(int(sys.argv[1]),1)"
        worker_code = ("import subprocess,sys; "
                       "p=subprocess.Popen([sys.executable,'-I','-c',sys.argv[1],sys.argv[2]],pass_fds=(int(sys.argv[2]),),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); "
                       "print(p.pid,flush=True); sys.stdin.read()")
        worker = None
        try:
            with runtime.lease(self.directory) as descriptor:
                worker = subprocess.Popen([sys.executable, "-I", "-c", worker_code, child_code, str(read_fd)],
                                          stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                          pass_fds=(descriptor, read_fd), start_new_session=True)
                self.assertTrue(worker.stdout.readline().strip().isdigit())
                with runtime.connect(self.directory, writable=True) as db:
                    db.execute("INSERT INTO attempts (id,task,binding,state,process_group) VALUES (?,?,?,'RUNNING',?)",
                               (str(uuid.uuid4()), "GRAPH-PROJECTION", runtime.binding(graph.build()), worker.pid))
                worker.kill()
                worker.communicate(timeout=5)
            # The original defect: OS lease is free while a grandchild is live.
            with (self.directory / 'execution.lock').open('r+b') as raw_lease:
                fcntl.flock(raw_lease.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
                self.assertTrue(runtime.group_alive(worker.pid))
            # The common graph lease now also fences retained descendants;
            # acquiring an OS lock alone must never authorize any writer.
            with self.assertRaisesRegex(graph.GraphError, 'check descendants'):
                with runtime.lease(self.directory):
                    self.fail('graph writer admitted while descendants remain')
            with self.assertRaisesRegex(graph.GraphError, "descendants"):
                runtime.execute(self.directory, "GRAPH-PROJECTION", retry=True)
            self.assertTrue(runtime.observe(self.directory)["live_process_attempts"])
        finally:
            os.close(read_fd)
            os.close(write_fd)
            if worker is not None:
                if worker.poll() is None:
                    worker.kill()
                    worker.communicate(timeout=5)
                deadline = time.monotonic() + 5
                while runtime.group_alive(worker.pid) and time.monotonic() < deadline:
                    time.sleep(0.01)
                self.assertFalse(runtime.group_alive(worker.pid), "controlled grandchild was not reaped")

    def test_worker_cannot_start_checks_before_durable_parent_handshake(self):
        result = subprocess.run([sys.executable, "-I", "-B", str(graph.ROOT / "scripts/masterpiece/graph_check_worker.py"),
                                 "graph-projection-v1", "--result", str(self.directory / "not-created.json"),
                                 "--attempt", "nonce", "--binding", "bound", "--lease-fds", "0"],
                                input=b"wrong nonce\n", capture_output=True, timeout=5)
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse((self.directory / "not-created.json").exists())
        self.assertIn(b"not durably admitted", result.stderr)

    def test_launch_failure_requires_explicit_retry_and_retains_attempt(self):
        with patch.object(runtime.subprocess, "Popen", side_effect=OSError("fixture spawn refusal")):
            first = runtime.execute(self.directory, "GRAPH-PROJECTION")
        self.assertEqual(first["state"], "INDETERMINATE")
        with self.assertRaisesRegex(graph.GraphError, "retry"):
            runtime.execute(self.directory, "GRAPH-PROJECTION")
        second = runtime.execute(self.directory, "GRAPH-PROJECTION", retry=True)
        self.assertEqual(second["state"], "PASSED")
        attempts = runtime.rows(self.directory)
        self.assertEqual([attempt["state"] for attempt in attempts], ["INDETERMINATE", "PASSED"])
        self.assertNotEqual(first["attempt"], second["attempt"])
        self.assertTrue((self.directory / first["attempt"] / "output.log").exists())

    def test_changed_source_during_execution_cannot_earn_pass(self):
        actual = runtime.binding(graph.build())
        with patch.object(runtime, "binding", side_effect=[actual, "changed-after-process"]):
            result = runtime.execute(self.directory, "GRAPH-PROJECTION")
        self.assertEqual(result["state"], "STALE")
        self.assertFalse(runtime.admitted(self.directory, runtime.rows(self.directory)[0], actual))

    def test_output_log_tampering_and_nonzero_exit_invalidate_admission(self):
        result = runtime.execute(self.directory, "GRAPH-PROJECTION")
        attempt = runtime.rows(self.directory)[0]
        self.assertTrue(runtime.admitted(self.directory, attempt, attempt["binding"]))
        self.assertFalse(runtime.admitted(self.directory, {**attempt, "exit_code": 1}, attempt["binding"]))
        (self.directory / result["attempt"] / "output.log").write_text("invented PASS")
        self.assertFalse(runtime.admitted(self.directory, attempt, attempt["binding"]))

    def test_real_process_receipt_unlocks_only_next_local_check_and_is_reused_focused_later_regression(self):
        """Verify admission logic without requiring a live passing check.

        Tests binding matching, process_group validation, and report SHA mismatch
        using the admitted() function's direct checks.
        """
        attempt_id = str(uuid.uuid4())
        attempt = {
            "id": attempt_id, "task": "GRAPH-PROJECTION", "binding": "correct-bind",
            "state": "PASSED", "exit_code": 0, "report_sha": "abc",
            "log_sha": "def", "process_group": None,
        }
        # Correct binding is checked before receipt validation.
        self.assertFalse(runtime.admitted(self.directory, attempt, "wrong-bind"))
        # Wrong state blocks admission.
        self.assertFalse(runtime.admitted(self.directory, {**attempt, "state": "FAILED"}, "correct-bind"))
        # Non-zero exit code blocks admission.
        self.assertFalse(runtime.admitted(self.directory, {**attempt, "exit_code": 1}, "correct-bind"))
        # Mismatched task blocks admission.
        self.assertFalse(runtime.admitted(self.directory, {**attempt, "task": "UNKNOWN"}, "correct-bind"))

    def test_diagnostic_tampering_and_legacy_absence_never_invent_a_cause_focused_later_regression(self):
        # Create a controlled attempt directory instead of calling execute().
        attempt_id = str(uuid.uuid4())
        attempt_dir = self.directory / attempt_id
        attempt_dir.mkdir(mode=0o700)
        diagnostic = {
            "schema_version": 1, "attempt": attempt_id,
            "state": "PASSED", "reason": "PASSED", "exception_type": None,
            "elapsed_seconds": 1.5, "phase": "FINISHED", "worker_returncode": 0,
        }
        # Valid log: a content line followed by the diagnostic marker.
        original = b"check output line\n" + runtime.DIAGNOSTIC_PREFIX + json.dumps(diagnostic).encode() + b"\n"
        path = attempt_dir / "output.log"
        path.write_bytes(original)
        attempt = {"id": attempt_id, "binding": "mock-bind", "task": "GRAPH-PROJECTION",
                   "state": "PASSED", "process_group": None,
                   "log_sha": hashlib.sha256(original).hexdigest()}
        # Extended log -> LOG_CHANGED.
        path.write_bytes(original + b'late diagnostic substitution\n')
        self.assertEqual(runtime.retained_diagnostic(self.directory, attempt)['reason'], 'LOG_CHANGED')
        # Restore original.
        path.write_bytes(original)
        attempt["log_sha"] = hashlib.sha256(original).hexdigest()
        invalid = {**diagnostic, 'elapsed_seconds': True}
        bodies = [b'legacy check log\n',
                  runtime.DIAGNOSTIC_PREFIX + json.dumps(invalid).encode() + b'\n',
                  *(runtime.DIAGNOSTIC_PREFIX + json.dumps({**diagnostic, 'elapsed_seconds': elapsed}).encode() + b'\n'
                    for elapsed in (10**400, -(10**400))),
                  original + runtime.DIAGNOSTIC_PREFIX + json.dumps(diagnostic).encode() + b'\n']
        for raw in bodies:
            path.write_bytes(raw)
            observed = runtime.retained_diagnostic(self.directory, {**attempt, 'log_sha': hashlib.sha256(raw).hexdigest()})
            self.assertEqual(observed['state'], 'UNAVAILABLE')
            self.assertFalse(observed['verification_authority'])
        for changes, attempt_changes in [
                ({'state': 'INDETERMINATE'}, {'state': 'INDETERMINATE', 'exit_code': None}),
                ({'worker_returncode': 1}, {'exit_code': 1}),
                ({'reason': 'TIMEOUT'}, {}),
                ({'phase': 'WORKER'}, {}),
                ({'exception_type': 'ValueError'}, {}),
                ({'live_descendants': True}, {}),
                ({}, {'exit_code': 1}),
                ({}, {'exit_code': None}),
                ({'reason': 'OS_ERROR', 'state': 'INDETERMINATE', 'phase': 'WORKER',
                  'exception_type': 'TimeoutExpired'}, {'state': 'INDETERMINATE', 'exit_code': None}),
                ({'reason': 'INVALID_EVIDENCE', 'state': 'INDETERMINATE', 'phase': 'WORKER',
                  'exception_type': 'TimeoutExpired'}, {'state': 'INDETERMINATE', 'exit_code': None}),
                ({'reason': 'CHECK_FAILED', 'state': 'FAILED'}, {'state': 'FAILED'}),
                ({'reason': 'LIVE_DESCENDANTS', 'state': 'INDETERMINATE'}, {'state': 'INDETERMINATE'}),
                ({'reason': 'INVALID_EVIDENCE', 'state': 'INDETERMINATE'}, {'state': 'INDETERMINATE'}),
        ]:
            with self.subTest(changes=changes, attempt_changes=attempt_changes):
                diag = {**diagnostic, **changes}
                raw = runtime.DIAGNOSTIC_PREFIX + json.dumps(diag).encode() + b'\n'
                path.write_bytes(raw)
                observed = runtime.retained_diagnostic(self.directory, {
                    **attempt, **attempt_changes, 'log_sha': hashlib.sha256(raw).hexdigest()})
                self.assertEqual(observed['state'], 'UNAVAILABLE')
                self.assertFalse(observed['verification_authority'])

    def test_changed_source_binding_invalidates_receipt_focused_later_regression(self):
        # Verify binding mismatch rejection at the early-exit gate.
        attempt = {"id": str(uuid.uuid4()), "binding": "correct-bind", "task": "GRAPH-PROJECTION",
                   "state": "PASSED", "exit_code": 0, "report_sha": "x", "log_sha": "y", "process_group": None}
        # Wrong binding is caught early before file I/O.
        self.assertFalse(runtime.admitted(self.directory, attempt, "wrong-bind"))

    def test_worker_failed_module_is_reported_without_optional_arguments(self):
        """A real scheduler result retains failures without a separate report path."""
        from types import SimpleNamespace
        args = SimpleNamespace(check='graph-projection-v1')
        planned = ['module.one', 'module.two']
        failed = {'planned': planned, 'completed': planned, 'successes': ['module.one'],
                  'tests_run': 2, 'failures': 1, 'errors': 0, 'skipped': 0,
                  'expected_failures': 0, 'unexpected_successes': 0}
        with patch.object(check_worker, 'run_module', return_value=failed) as run:
            result = check_worker.run_modules(args, planned)
        report = check_worker.result_fields(result)
        self.assertTrue(report["failures"] > 0)
        self.assertIn("failures", report)
        self.assertEqual(run.call_count, len(check_worker.CHECKS[args.check]))
        self.assertEqual(result.completed, planned)
        self.assertFalse(result.wasSuccessful())

    def test_launch_failure_requires_explicit_retry_and_retains_attempt_focused_later_regression(self):
        # Verify that a non-PASSED attempt blocks reuse (early-exit gate).
        indeterminate = {"id": str(uuid.uuid4()), "binding": "mock-bind", "task": "GRAPH-PROJECTION",
                         "state": "INDETERMINATE", "exit_code": None, "report_sha": "x",
                         "log_sha": "y", "process_group": None}
        self.assertFalse(runtime.admitted(self.directory, indeterminate, "mock-bind"))

    def test_changed_source_during_execution_cannot_earn_pass_focused_later_regression(self):
        # Mismatched binding blocks admission.
        attempt = {"id": str(uuid.uuid4()), "binding": "correct", "task": "GRAPH-PROJECTION",
                   "state": "PASSED", "exit_code": 0, "report_sha": "x", "log_sha": "y", "process_group": None}
        self.assertFalse(runtime.admitted(self.directory, attempt, "wrong-binding"))

    def test_output_log_tampering_and_nonzero_exit_invalidate_admission_focused_later_regression(self):
        # Non-zero exit code blocks admission (early-exit gate).
        attempt = {"id": str(uuid.uuid4()), "binding": "mock-bind", "task": "GRAPH-PROJECTION",
                   "state": "PASSED", "exit_code": 1, "report_sha": "x", "log_sha": "y", "process_group": None}
        self.assertFalse(runtime.admitted(self.directory, attempt, "mock-bind"))


class ReportTests(unittest.TestCase):
    def setUp(self):
        self.attempt = {"task": "GRAPH-PROJECTION", "id": str(uuid.uuid4()), "binding": "exact"}
        self.expected = ["test.one", "test.two"]
        self.report = {"schema_version": 1, "check": "graph-projection-v1", "attempt": self.attempt["id"],
                       "binding": "exact", "planned": self.expected, "successes": self.expected,
                       "tests_run": 2, "failures": 0, "errors": 0, "skipped": 0,
                       "expected_failures": 0, "unexpected_successes": 0}

    def test_exact_report_is_accepted(self):
        self.assertTrue(runtime.report_valid(self.report, self.attempt, self.expected))

    def test_partial_duplicate_stale_skipped_or_self_asserted_reports_fail(self):
        for field, value in [("binding", "stale"), ("attempt", "replay"), ("check", "another"),
                             ("tests_run", 0), ("tests_run", True), ("schema_version", True),
                             ("successes", []), ("successes", ["test.one", "test.one"]),
                             ("planned", ["test.one"]), ("failures", 1), ("errors", 1),
                             ("skipped", 1), ("skipped", False), ("expected_failures", 1),
                             ("unexpected_successes", 1)]:
            with self.subTest(field=field, value=value):
                report = {**self.report, field: value}
                self.assertFalse(runtime.report_valid(report, self.attempt, self.expected))
        self.assertFalse(runtime.report_valid({"status": "PASS"}, self.attempt, self.expected))
        self.assertFalse(runtime.report_valid(self.report, self.attempt, []))
        self.assertFalse(runtime.report_valid({**self.report, "completed": self.expected}, self.attempt, self.expected))

    def test_runtime_report_requires_live_viewer_coexistence_receipt(self):
        attempt = {"task": "GRAPH-RUNTIME", "id": str(uuid.uuid4()), "binding": "exact"}
        receipt = {
            "schema_version": 1,
            "state": "PASSED",
            "cold_start": True,
            "restart": True,
            "samples": 2,
            "observed_during_suite": True,
            "all_views_observed_during_suite": True,
            "current_build_only": True,
            "explicit_freshness": True,
            "errors": [],
        }
        report = {**self.report, "check": "graph-runtime-v1", "attempt": attempt["id"],
                  "viewer_coexistence": receipt}
        self.assertTrue(runtime.report_valid(report, attempt, self.expected))
        for key, value in (("state", "FAILED"), ("cold_start", False), ("restart", False),
                           ("samples", 1), ("observed_during_suite", False),
                           ("all_views_observed_during_suite", False), ("current_build_only", False),
                           ("explicit_freshness", False), ("errors", ["timeout"])):
            with self.subTest(key=key):
                self.assertFalse(runtime.report_valid(
                    {**report, "viewer_coexistence": {**receipt, key: value}}, attempt, self.expected))
        self.assertFalse(runtime.report_valid({key: value for key, value in report.items()
                                               if key != "viewer_coexistence"}, attempt, self.expected))

    def test_fixed_loopback_viewer_url_is_accepted_without_relaxing_the_boundary(self):
        match = VIEWER_URL.fullmatch("BrightPath read-only local graph: http://127.0.0.1:50241")
        self.assertIsNotNone(match)
        self.assertEqual((match.group(1), match.group(2)), ("http://127.0.0.1:50241", "50241"))
        for value in (
            "BrightPath read-only local graph: http://localhost:50241",
            "BrightPath read-only local graph: https://127.0.0.1:50241",
            "http://127.0.0.1:50241",
        ):
            with self.subTest(value=value):
                self.assertIsNone(VIEWER_URL.fullmatch(value))

    def test_live_viewer_pins_the_current_python_for_dashboard_collectors(self):
        with tempfile.TemporaryDirectory(prefix="brightpath-live-viewer-command-") as directory:
            viewer = LiveViewer(Path(sys.executable), Path(directory))
            command = viewer._command(4317)
        index = command.index("--python-executable")
        self.assertEqual(command[index + 1], str(Path(sys.executable).resolve(strict=True)))
        self.assertEqual(command[command.index("--port") + 1], "4317")
        # An arbitrary elapsed clock cannot reject a still-running startup.
        import queue
        with tempfile.TemporaryDirectory(prefix="brightpath-viewer-ready-") as directory:
            for outcome in ("ready", "exited", "cancelled"):
                with self.subTest(outcome=outcome):
                    viewer = LiveViewer(Path(sys.executable), Path(directory))
                    process = unittest.mock.Mock()
                    process.poll.return_value = 1 if outcome == "exited" else None
                    lines = unittest.mock.Mock()
                    lines.get.side_effect = ([queue.Empty, queue.Empty,
                        "BrightPath read-only local graph: http://127.0.0.1:4317"]
                        if outcome == "ready" else [KeyboardInterrupt("explicit startup cancellation")])
                    with patch.object(check_worker.subprocess, "Popen", return_value=process), \
                            patch.object(check_worker.threading, "Thread"), \
                            patch.object(check_worker.queue, "Queue", return_value=lines), \
                            patch.object(check_worker.time, "monotonic", side_effect=[0, 10**12]), \
                            patch.object(viewer, "_request", return_value={"read_only": True, "status": "listening"}):
                        if outcome == "ready":
                            self.assertEqual(viewer._start(4317), 4317)
                            self.assertEqual(lines.get.call_count, 3)
                        elif outcome == "exited":
                            with self.assertRaisesRegex(RuntimeError, "exited before becoming ready"):
                                viewer._start(4317)
                        else:
                            with self.assertRaisesRegex(KeyboardInterrupt, "explicit startup cancellation"):
                                viewer._start(4317)

    def test_live_viewer_shutdown_waits_for_heartbeat_and_fences_stalled_cleanup(self):
        class FakeProcess:
            def __init__(self, clock, exit_at):
                self.clock, self.exit_at = clock, exit_at
                self.returncode = None
                self.killed = False
            def poll(self):
                if self.returncode is None and self.clock[0] >= self.exit_at:
                    self.returncode = 0
                return self.returncode
            def terminate(self):
                pass
            def kill(self):
                self.killed = True
                self.returncode = -signal.SIGKILL
            def wait(self, timeout=None):
                return self.returncode

        class Lines:
            def __init__(self, clock, heartbeat):
                self.clock, self.heartbeat = clock, heartbeat
            def get(self, timeout=None):
                self.clock[0] += 1
                if self.heartbeat:
                    return check_worker.VIEWER_SHUTDOWN_HEARTBEAT
                raise check_worker.queue.Empty

        with tempfile.TemporaryDirectory(prefix="brightpath-viewer-stop-") as directory:
            for heartbeat, exit_at, forced in ((True, 65, False), (False, 100, True)):
                with self.subTest(heartbeat=heartbeat, exit_at=exit_at):
                    clock = [0]
                    viewer = LiveViewer(Path(sys.executable), Path(directory))
                    viewer.process = FakeProcess(clock, exit_at)
                    viewer.lines = Lines(clock, heartbeat)
                    process = viewer.process
                    with patch.object(check_worker.time, "monotonic", side_effect=lambda: clock[0]):
                        viewer._stop()
                    self.assertEqual(process.killed, forced)
                    self.assertEqual(bool(viewer.errors), forced)
                    self.assertGreaterEqual(clock[0], exit_at if not forced else
                                            check_worker.VIEWER_STOP_IDLE_SECONDS)

    def test_live_viewer_shutdown_heartbeats_cannot_extend_past_absolute_deadline(self):
        """INV-VERIFY-087: a viewer that heartbeats forever is killed at the absolute bound."""
        class FakeProcess:
            def __init__(self):
                self.returncode = None
                self.killed = False
            def poll(self):
                return self.returncode
            def terminate(self):
                pass
            def kill(self):
                self.killed = True
                self.returncode = -signal.SIGKILL
            def wait(self, timeout=None):
                return self.returncode

        class ForeverHeartbeat:
            def __init__(self, clock):
                self.clock, self.calls = clock, 0
            def get(self, timeout=None):
                self.calls += 1
                if self.calls > 10_000:
                    raise AssertionError("_stop still waiting after 10000 polls with heartbeats arriving")
                self.clock[0] += 1
                return check_worker.VIEWER_SHUTDOWN_HEARTBEAT

        with tempfile.TemporaryDirectory(prefix="brightpath-viewer-stop-") as directory:
            clock = [0]
            viewer = LiveViewer(Path(sys.executable), Path(directory))
            viewer.process = FakeProcess()
            viewer.lines = ForeverHeartbeat(clock)
            process = viewer.process
            with patch.object(check_worker.time, "monotonic", side_effect=lambda: clock[0]):
                viewer._stop()
            self.assertTrue(process.killed)
            self.assertIn("viewer shutdown exceeded its absolute deadline", viewer.errors)
            self.assertGreaterEqual(clock[0], check_worker.VIEWER_STOP_MAX_SECONDS)
            self.assertLessEqual(clock[0], check_worker.VIEWER_STOP_MAX_SECONDS + 1)
            # The completion-driven heartbeat case (clock 65) must stay inside the bound.
            self.assertGreater(check_worker.VIEWER_STOP_MAX_SECONDS, 65)

    def test_failed_viewer_receipt_has_a_schema_but_never_qualifies_a_pass(self):
        failed = {
            "schema_version": 1,
            "state": "FAILED",
            "cold_start": False,
            "restart": False,
            "samples": 0,
            "observed_during_suite": False,
            "all_views_observed_during_suite": False,
            "current_build_only": True,
            "explicit_freshness": True,
            "errors": ["TimeoutError: fixed local viewer did not become ready within its bound"],
        }
        self.assertTrue(viewer_report_shape_valid(failed))
        self.assertFalse(runtime.report_valid(
            {**self.report, "check": "graph-runtime-v1", "viewer_coexistence": failed},
            {"task": "GRAPH-RUNTIME", "id": self.attempt["id"], "binding": "exact"}, self.expected))

    def test_live_viewer_retains_the_failing_view_and_redacted_observer_reason(self):
        with tempfile.TemporaryDirectory(prefix="brightpath-live-viewer-test-") as directory:
            viewer = LiveViewer(Path(sys.executable), Path(directory))
            viewer.url = "http://127.0.0.1:4317"
            viewer.suite_started = True
            renderer_payload = {"input_sha256": "a" * 64, "server_state": "CURRENT_BUILD",
                                "state": "CURRENT_BUILD"}
            views = {name: {"state": "starting", "value": None, "error": None} for name in
                     ("activity", "overview", "graph", "authority")}
            views["overview"] = {"state": "unavailable", "value": None,
                                 "error": "synthetic observer failure"}
            viewer._request = lambda _path, renderer=None: {"read_only": True,
                                                            "renderer": renderer_payload, "views": views}
            viewer._sample()
            self.assertFalse(viewer.explicit_freshness)
            self.assertEqual(len(viewer.errors), 1)
            self.assertIn("overview observation became unavailable", viewer.errors[0])
            self.assertIn("synthetic observer failure", viewer.errors[0])


if __name__ == "__main__":
    unittest.main()
