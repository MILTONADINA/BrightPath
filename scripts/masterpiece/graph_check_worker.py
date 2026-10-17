"""Fixed unittest worker for local graph evidence; no caller-supplied commands."""
from __future__ import annotations

import argparse
from concurrent.futures import CancelledError, ThreadPoolExecutor
import http.client
import json
import os
from pathlib import Path
import queue
import re
import subprocess
import sys
import threading
import time
import unittest
from urllib.parse import urlsplit

# Direct invocation gets only this repository as its application import root.
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

CHECKS = {
    "graph-projection-v1": ["scripts.masterpiece.test_engineering_graph"],
    "graph-runtime-v1": ["scripts.masterpiece.test_engineering_graph_runtime", "scripts.masterpiece.test_graph_authorities",
                         "scripts.masterpiece.test_graph_controller", "scripts.masterpiece.test_graph_handoffs",
                         "scripts.masterpiece.test_graph_bootstrap", "scripts.masterpiece.test_graph_workspace",
                         "scripts.masterpiece.test_graph_admission", "scripts.masterpiece.test_graph_scopes",
                         "scripts.masterpiece.test_graph_feature_semantics", "scripts.masterpiece.test_graph_reservations",
                         "scripts.masterpiece.test_graph_completion", "scripts.masterpiece.test_graph_dashboard",
                         "scripts.masterpiece.test_graph_execution", "scripts.masterpiece.test_graph_integration",
                         "scripts.masterpiece.test_graph_product_tasks", "scripts.masterpiece.test_graph_product_declarations",
                         "scripts.masterpiece.test_graph_product_execution", "scripts.masterpiece.test_graph_blueprint_capture", "scripts.masterpiece.test_graph_blueprint_initial",
                         "scripts.masterpiece.test_graph_product_compact", "scripts.masterpiece.test_graph_product_generated", "scripts.masterpiece.test_graph_generated",
                         "scripts.masterpiece.test_graph_agent_topology",
                         "scripts.masterpiece.test_graph_agent_execution",
                         "scripts.masterpiece.test_graph_ge_bridge",
                         "scripts.masterpiece.test_graph_git_publication",
                         "scripts.masterpiece.test_control_plane",
                         "scripts.masterpiece.test_detector_contract"],
}

VIEWER_REPORT_FIELDS = {
    "schema_version", "state", "cold_start", "restart", "samples",
    "observed_during_suite", "all_views_observed_during_suite",
    "current_build_only", "explicit_freshness", "errors",
}
VIEWER_URL = re.compile(r"^BrightPath read-only local graph: (http://127\.0\.0\.1:(\d+))$")
VIEWER_VIEWS = ("activity", "overview", "graph", "authority")
VIEWER_HTTP_TIMEOUT_SECONDS = 5
VIEWER_SAMPLE_SECONDS = 5
VIEWER_SHUTDOWN_HEARTBEAT = "BrightPath read-only local graph shutdown: active"
VIEWER_STOP_IDLE_SECONDS = 10
VIEWER_STOP_POLL_SECONDS = 0.25


def viewer_report_shape_valid(value):
    return (
        isinstance(value, dict)
        and set(value) == VIEWER_REPORT_FIELDS
        and type(value["schema_version"]) is int
        and value["schema_version"] == 1
        and value["state"] in {"PASSED", "FAILED"}
        and all(type(value[key]) is bool for key in (
            "cold_start", "restart", "observed_during_suite",
            "all_views_observed_during_suite", "current_build_only", "explicit_freshness",
        ))
        and type(value["samples"]) is int
        and value["samples"] >= 0
        and isinstance(value["errors"], list)
        and all(isinstance(item, str) and item for item in value["errors"])
    )


def viewer_report_valid(value):
    return (
        viewer_report_shape_valid(value)
        and value["state"] == "PASSED"
        and all(value[key] is True for key in (
            "cold_start", "restart", "observed_during_suite",
            "all_views_observed_during_suite", "current_build_only", "explicit_freshness",
        ))
        and value["samples"] >= 2
        and value["errors"] == []
    )


def _viewer_error(error):
    return f"{type(error).__name__}: {str(error)[:300]}"


class LiveViewer:
    """Fixed local viewer witness for the full registered runtime battery only."""

    def __init__(self, node, evidence_dir):
        self.node = Path(node).resolve(strict=True)
        self.python = Path(sys.executable).resolve(strict=True)
        if not self.python.is_file() or not os.access(self.python, os.X_OK):
            raise ValueError("graph runtime Python executable is not an executable file")
        self.evidence_dir = Path(evidence_dir).resolve(strict=True)
        self.process = None
        self.reader = None
        self.lines = queue.Queue()
        self.url = None
        self.renderer_input = None
        self.stop_event = threading.Event()
        self.monitor = None
        self.cold_start = False
        self.restart = False
        self.samples = 0
        self.observed_during_suite = False
        self.all_views_observed_during_suite = False
        self.observed_views_during_suite = set()
        self.current_build_only = True
        self.explicit_freshness = True
        self.errors = []
        self.suite_started = False

    def _command(self, port):
        return [str(self.node), str(ROOT / "scripts/masterpiece/dashboard/server.mjs"),
                "--evidence-dir", str(self.evidence_dir), "--port", str(port),
                "--python-executable", str(self.python)]

    def _read_lines(self, stream):
        for line in iter(stream.readline, ""):
            self.lines.put(line.rstrip("\n"))

    def _request(self, path, *, renderer=None):
        parsed = urlsplit(self.url)
        if parsed.scheme != "http" or parsed.hostname != "127.0.0.1" or parsed.port is None:
            raise ValueError("viewer did not publish a fixed loopback URL")
        connection = http.client.HTTPConnection(parsed.hostname, parsed.port, timeout=VIEWER_HTTP_TIMEOUT_SECONDS)
        try:
            headers = {"X-Brightpath-Renderer": renderer} if renderer else {}
            connection.request("GET", path, headers=headers)
            response = connection.getresponse()
            raw = response.read(8 * 1024 * 1024 + 1)
            if response.status != 200 or len(raw) > 8 * 1024 * 1024:
                raise ValueError("viewer HTTP observation was unavailable or oversized")
            return json.loads(raw)
        finally:
            connection.close()

    def _start(self, port):
        if self.process is not None:
            raise RuntimeError("viewer restart overlapped an existing process")
        environment = {
            "PATH": "/usr/bin:/bin:/usr/sbin:/sbin",
            "PYTHONDONTWRITEBYTECODE": "1",
            "LANG": "en_US.UTF-8",
            "BRIGHTPATH_DASHBOARD_ENCLOSED": "1",
        }
        command = self._command(port)
        self.lines = queue.Queue()
        self.process = subprocess.Popen(command, cwd=ROOT, env=environment, text=True,
                                        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        self.reader = threading.Thread(target=self._read_lines, args=(self.process.stdout,), daemon=True)
        self.reader.start()
        while True:  # Readiness, actual child exit, or explicit cancellation ends this wait.
            if self.process.poll() is not None:
                raise RuntimeError("fixed local viewer exited before becoming ready")
            try:
                line = self.lines.get(timeout=0.25)
            except queue.Empty:
                continue
            match = VIEWER_URL.fullmatch(line)
            if match:
                self.url = match.group(1)
                health = self._request("/healthz")
                if health != {"read_only": True, "status": "listening"}:
                    raise RuntimeError("fixed local viewer health response was invalid")
                return int(match.group(2))

    def _stop(self):
        process, self.process = self.process, None
        if process is None:
            return
        if process.poll() is None:
            process.terminate()
            last_heartbeat = time.monotonic()
            while process.poll() is None:
                try:
                    line = self.lines.get(timeout=VIEWER_STOP_POLL_SECONDS)
                except queue.Empty:
                    pass
                else:
                    if line == VIEWER_SHUTDOWN_HEARTBEAT:
                        last_heartbeat = time.monotonic()
                now = time.monotonic()
                # Heartbeats prove only that the event loop still responds,
                # not that cleanup has progressed. Preserve completion-driven
                # waiting while they arrive; escalate after heartbeat silence.
                if now - last_heartbeat >= VIEWER_STOP_IDLE_SECONDS:
                    if process.poll() is None:
                        process.kill()
                        process.wait(timeout=5)
                        self.errors.append("viewer required forced termination")
                    break
        if process.returncode != 0:
            self.errors.append("viewer exited nonzero during controlled restart/stop")
        if self.reader is not None:
            self.reader.join(timeout=2)
            self.reader = None

    def _sample(self):
        try:
            had_identity = self.renderer_input is not None
            payload = self._request("/api/state", renderer=self.renderer_input)
            if payload.get("read_only") is not True or not isinstance(payload.get("renderer"), dict):
                raise ValueError("viewer state did not preserve the read-only renderer envelope")
            renderer = payload["renderer"]
            input_id = renderer.get("input_sha256")
            if not isinstance(input_id, str) or re.fullmatch(r"[a-f0-9]{64}", input_id) is None:
                raise ValueError("viewer state omitted its renderer input identity")
            if self.renderer_input is None:
                self.renderer_input = input_id
            elif self.renderer_input != input_id:
                raise ValueError("viewer restart changed the loaded renderer identity")
            if renderer.get("server_state") != "CURRENT_BUILD":
                self.current_build_only = False
                raise ValueError("viewer reported a noncurrent server build")
            if had_identity and renderer.get("state") != "CURRENT_BUILD":
                self.current_build_only = False
                raise ValueError("viewer rejected its matching loaded renderer identity")
            views = payload.get("views")
            if not isinstance(views, dict) or set(views) != set(VIEWER_VIEWS):
                raise ValueError("viewer state omitted a fixed observation lane")
            for name in VIEWER_VIEWS:
                slot = views[name]
                if not isinstance(slot, dict) or slot.get("state") not in {"starting", "observed", "stale", "unavailable"}:
                    self.explicit_freshness = False
                    raise ValueError(f"viewer {name} freshness state was malformed")
                state, value, error = slot["state"], slot.get("value"), slot.get("error")
                if state == "unavailable" or error is not None:
                    self.explicit_freshness = False
                    detail = str(error)[:300] if isinstance(error, str) and error else "no observer error was supplied"
                    raise ValueError(f"viewer {name} observation became unavailable: {detail}")
                if state == "observed" and not isinstance(value, dict):
                    self.explicit_freshness = False
                    raise ValueError(f"viewer {name} labeled missing data observed")
                if state == "stale" and (not isinstance(value, dict) or not isinstance(value.get("observed_at"), str)):
                    self.explicit_freshness = False
                    raise ValueError(f"viewer {name} labeled unbounded data stale")
                if self.suite_started and state == "observed":
                    self.observed_views_during_suite.add(name)
            self.samples += 1
            if self.suite_started:
                self.observed_during_suite = True
                self.all_views_observed_during_suite = set(VIEWER_VIEWS) <= self.observed_views_during_suite
        except Exception as error:
            if not self.stop_event.is_set():
                self.errors.append(_viewer_error(error))

    def _monitor(self):
        while not self.stop_event.wait(VIEWER_SAMPLE_SECONDS):
            self._sample()

    def start(self):
        try:
            first_port = self._start(0)
            self.cold_start = True
            self._stop()
            self._start(first_port)
            self.restart = True
            self._sample()
            self.monitor = threading.Thread(target=self._monitor, daemon=True)
            self.monitor.start()
        except Exception as error:
            self.errors.append(_viewer_error(error))
            self._stop()

    def mark_suite_started(self):
        self.suite_started = True
        self._sample()

    def finish(self):
        if self.url is not None:
            self._sample()
        self.stop_event.set()
        if self.monitor is not None:
            self.monitor.join(timeout=VIEWER_HTTP_TIMEOUT_SECONDS + 1)
        self._stop()
        report = {
            "schema_version": 1,
            "state": "FAILED",
            "cold_start": self.cold_start,
            "restart": self.restart,
            "samples": self.samples,
            "observed_during_suite": self.observed_during_suite,
            "all_views_observed_during_suite": self.all_views_observed_during_suite,
            "current_build_only": self.current_build_only,
            "explicit_freshness": self.explicit_freshness,
            "errors": self.errors,
        }
        if viewer_report_valid({**report, "state": "PASSED"}):
            report["state"] = "PASSED"
        return report


def cases(suite):
    for item in suite:
        if isinstance(item, unittest.TestSuite):
            yield from cases(item)
        else:
            yield item


def collect(check, module_index=None):
    if check not in CHECKS:
        raise ValueError("unregistered graph check")
    modules = CHECKS[check]
    if module_index is not None:
        if check != "graph-runtime-v1" or type(module_index) is not int or not 0 <= module_index < len(modules):
            raise ValueError("unregistered fixed runtime module")
        modules = [modules[module_index]]
    loader = unittest.TestLoader()
    suite = loader.loadTestsFromNames(modules)
    if loader.errors:
        raise ValueError("test discovery failed")
    identities = [test.id() for test in cases(suite)]
    if not identities or len(identities) != len(set(identities)):
        raise ValueError("empty or duplicated test discovery")
    return suite, sorted(identities)


class Result(unittest.TextTestResult):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.successes = []

    def startTest(self, test):
        self.case_started = time.monotonic()
        super().startTest(test)

    def stopTest(self, test):
        elapsed = round(time.monotonic() - self.case_started, 6)
        super().stopTest(test)
        self.stream.writeln('GRAPH_CASE_TIMING ' + json.dumps({'test': test.id(), 'elapsed_seconds': elapsed}, sort_keys=True))

    def addSuccess(self, test):
        super().addSuccess(test)
        self.successes.append(test.id())


# Fixed four-process scheduling only; tests inside each module remain sequential.
# The enclosing admitted session owns all children and inherited lease FDs.
MODULE_PRIORITY = ("test_graph_scopes", "test_graph_execution", "test_graph_product_execution",
                   "test_graph_integration", "test_graph_completion", "test_graph_generated",
                   "test_graph_dashboard", "test_graph_blueprint_capture", "test_graph_blueprint_initial")
# Preserve the reviewed four-process ceiling for the registered runtime battery.
# Completion-driven waits do not enlarge concurrent execution authority.
MODULE_WORKER_BOUND = 4
MODULE_COUNTERS = ("tests_run", "failures", "errors", "skipped", "expected_failures", "unexpected_successes")


def result_fields(result):
    return {"successes": sorted(result.successes), "tests_run": result.testsRun,
            "failures": len(result.failures), "errors": len(result.errors),
            "skipped": len(result.skipped), "expected_failures": len(result.expectedFailures),
            "unexpected_successes": len(result.unexpectedSuccesses)}


def validate_module_report(value, args, index, planned, code):
    fields = {"schema_version", "check", "attempt", "binding", "module_index", "planned", "successes", *MODULE_COUNTERS}
    if (not isinstance(value, dict) or set(value) != fields or type(value['schema_version']) is not int
            or value['schema_version'] != 1 or value['check'] != args.check or value['attempt'] != args.attempt
            or value['binding'] != args.binding or type(value['module_index']) is not int or value['module_index'] != index
            or value['planned'] != planned or not isinstance(value['successes'], list)
            or any(not isinstance(item, str) for item in value['successes'])
            or value['successes'] != sorted(set(value['successes'])) or not set(value['successes']) <= set(planned)
            or any(type(value[key]) is not int or value[key] < 0 for key in MODULE_COUNTERS)
            or value['tests_run'] != len(planned)
            or len(value['successes']) + sum(value[key] for key in MODULE_COUNTERS[1:]) != len(planned)):
        raise ValueError('missing, altered or incomplete fixed module result')
    passed = value['successes'] == planned and all(value[key] == 0 for key in MODULE_COUNTERS[1:])
    if code != (0 if passed else 1):
        raise ValueError('fixed module exit differs from complete result')
    return value


class ModuleResults:
    def __init__(self, reports, planned):
        self.successes = sorted(item for report in reports for item in report['successes'])
        self.testsRun = sum(report['tests_run'] for report in reports)
        for attribute, key in (("failures", "failures"), ("errors", "errors"), ("skipped", "skipped"),
                               ("expectedFailures", "expected_failures"), ("unexpectedSuccesses", "unexpected_successes")):
            setattr(self, attribute, [None] * sum(report[key] for report in reports))
        if sorted(item for report in reports for item in report['planned']) != planned or len(self.successes) != len(set(self.successes)):
            raise ValueError('fixed module union omitted or duplicated registered tests')

    def wasSuccessful(self):
        return not (self.failures or self.errors or self.unexpectedSuccesses)


class _ModuleCancellation:
    """One scheduler invocation; synchronize cancellation with owned child launch."""
    def __init__(self):
        self.cancelled = threading.Event()
        self.lock = threading.Lock()
        self.processes = set()

    def check(self):
        if self.cancelled.is_set():
            raise CancelledError('fixed module scheduling cancelled')

    def start(self, *args, **kwargs):
        with self.lock:
            self.check()
            process = subprocess.Popen(*args, **kwargs)
            self.processes.add(process)
            return process

    def finished(self, process):
        with self.lock:
            self.processes.discard(process)

    def cancel(self):
        with self.lock:
            self.cancelled.set()
            processes = tuple(self.processes)
        for process in processes:
            try:
                if process.poll() is None:
                    process.terminate()
            except OSError:
                pass
        # communicate() waits for completion in another thread. Cancellation
        # must itself escalate and reap children within the cleanup grace.
        deadline = time.monotonic() + 5
        for process in processes:
            try:
                if process.poll() is None:
                    try:
                        process.wait(timeout=max(0, deadline - time.monotonic()))
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.wait(timeout=5)
            except (OSError, subprocess.TimeoutExpired):
                # Preserve the primary interruption. The outer coordinator still
                # owns the complete session fence if OS cleanup cannot finish.
                pass


def run_module(args, index, cancellation=None):
    if cancellation is not None:
        cancellation.check()
    from scripts.masterpiece import engineering_graph_runtime as runtime
    _, planned = collect(args.check, index)
    target = args.result.parent / ('module-%02d.json' % index)
    log_path = args.result.parent / ('module-%02d.log' % index)
    command = [sys.executable, '-I', '-B', str(Path(__file__).resolve()), args.check,
               '--result', str(target), '--attempt', args.attempt, '--binding', args.binding,
               '--lease-fds', args.lease_fds, '--module-index', str(index)]
    if args.node_executable is not None:
        command += ['--node-executable', str(args.node_executable)]
    print('GRAPH_MODULE_START ' + CHECKS[args.check][index], flush=True)
    with log_path.open('xb') as log:
        start = subprocess.Popen if cancellation is None else cancellation.start
        process = start(command, cwd=ROOT, env=dict(os.environ), stdin=subprocess.PIPE,
            stdout=log, stderr=subprocess.STDOUT, pass_fds=runtime.INHERITED_LEASES, start_new_session=False)
        try:
            process.communicate((args.attempt + ':' + str(index) + '\n').encode(), timeout=runtime.worker_timeout('GRAPH-RUNTIME'))
        finally:
            # The outer admitted coordinator owns the whole session. Never
            # signal that group from an internal module or a retained PID.
            try:
                if process.returncode is None:
                    process.terminate()
                    try:
                        process.communicate(timeout=5)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.communicate(timeout=5)
            finally:
                if cancellation is not None:
                    cancellation.finished(process)
    if log_path.stat().st_size > 16 * 1024 * 1024 or target.stat().st_size > 2 * 1024 * 1024:
        raise ValueError('fixed module output exceeds retained bound')
    print(log_path.read_text(), end='', flush=True)
    value = json.loads(target.read_bytes())
    return validate_module_report(value, args, index, planned, process.returncode)


def run_modules(args, planned):
    """Run all test modules with optional fail-fast on first failure.

    When ``fail_fast`` is enabled, the first module that exits non-zero
    triggers a coordinated cancellation of all remaining modules.  The
    first_failure is written to ``<result_dir>/first_failure.json``.

    Returns ModuleResults as before; callers detect fail-fast by checking
    for the presence of the first_failure.json file.
    """
    fail_fast = getattr(args, 'fail_fast', False)
    priorities = {name: index for index, name in enumerate(MODULE_PRIORITY)}
    indices = sorted(range(len(CHECKS[args.check])), key=lambda index: (
        priorities.get(CHECKS[args.check][index].rsplit('.', 1)[-1], len(priorities)), index))
    cancellation = _ModuleCancellation()
    pool = ThreadPoolExecutor(max_workers=MODULE_WORKER_BOUND)
    futures = []
    # Thread-safe first-failure detector: append-only list + event.
    first_failure_record = []
    first_failure_found = threading.Event()
    try:
        # Ordinary failed module reports are still joined across the full registry.
        for index in indices:
            futures.append(pool.submit(run_module, args, index, cancellation))
        for future in futures:
            idx = futures.index(future)
            name = CHECKS[args.check][idx] if idx < len(CHECKS[args.check]) else f'module-{idx}'
            try:
                report = future.result()
            except BaseException:
                if not first_failure_found.is_set():
                    first_failure_found.set()
                    first_failure_record.append((name, None, 0, 1))
                    if fail_fast:
                        cancellation.cancel()
                continue
            if first_failure_found.is_set():
                continue
            is_failure = (report['tests_run'] > 0
                          and (report.get('failures', 0)
                               + report.get('errors', 0)
                               + report.get('unexpected_successes', 0)) > 0)
            if is_failure and not first_failure_found.is_set():
                first_failure_found.set()
                first_failure_record.append((name, 1, report['failures'], report['errors']))
                if fail_fast:
                    cancellation.cancel()
                    # Cancel remaining futures
                    for remaining in futures[idx + 1:]:
                        remaining.cancel()
    except BaseException:
        cancellation.cancel()
        for future in futures:
            future.cancel()
        pool.shutdown(wait=True, cancel_futures=True)
        raise
    else:
        pool.shutdown(wait=True)
    # Write first_failure.json if detected (for the top-level report to read).
    if first_failure_record and args.result.parent is not None:
        ff_path = args.result.parent / 'first_failure.json'
        if not ff_path.exists():
            with ff_path.open('w') as f:
                json.dump({
                    'module': first_failure_record[0][0],
                    'exit_code': first_failure_record[0][1],
                    'failures': first_failure_record[0][2],
                    'errors': first_failure_record[0][3],
                }, f, sort_keys=True)
    return ModuleResults([r for f in futures if f.done() for r in ([f.result()] if f.exception() is None and f.result() is not None else []) if r is not None], planned)


def run_suite(suite, viewer, runner=None):
    """Always finalize the owned viewer, without replacing a primary failure."""
    failure = None
    viewer_report = None
    try:
        if viewer is not None:
            viewer.start()
            viewer.mark_suite_started()
        result = runner(suite) if runner else unittest.TextTestRunner(verbosity=2, resultclass=Result).run(suite)
    except BaseException as error:
        failure = error
        raise
    finally:
        if viewer is not None:
            try:
                viewer_report = viewer.finish()
            except BaseException as cleanup_error:
                if failure is None:
                    raise
                try:
                    print('GRAPH_VIEWER_CLEANUP_ERROR ' + _viewer_error(cleanup_error),
                          file=sys.stderr, flush=True)
                except BaseException:
                    # Diagnostics are best effort while a primary failure is
                    # already propagating; a closed pipe cannot replace it.
                    pass
    return result, viewer_report


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("check", choices=sorted(CHECKS))
    parser.add_argument("--result", required=True, type=Path)
    parser.add_argument("--attempt", required=True)
    parser.add_argument("--binding", required=True)
    parser.add_argument("--lease-fds", required=True)
    parser.add_argument("--node-executable", type=Path)
    parser.add_argument("--evidence-dir", type=Path)
    parser.add_argument("--module-index", type=int)
    parser.add_argument("--fail-fast", action="store_true", default=False,
                        help="Cancel remaining modules on first failure (surface-only)")
    args = parser.parse_args(argv)
    # No tests/children before the parent durably records this session's group.
    permit = args.attempt + (":" + str(args.module_index) if args.module_index is not None else "") + "\n"
    if sys.stdin.readline() != permit:
        raise ValueError("worker launch was not durably admitted")
    if args.module_index is None and os.getpid() != os.getpgrp():
        raise ValueError("worker must own its process group")
    from scripts.masterpiece import engineering_graph_runtime as runtime
    runtime.ADMITTED_NODE = str(args.node_executable) if args.node_executable else None
    if runtime.ADMITTED_NODE:
        from scripts.masterpiece.graph_dashboard import node_executable
        # Fresh graph CLI subprocesses inherit this one explicit tool input,
        # not application environment or a broadened executable search path.
        os.environ['BRIGHTPATH_GRAPH_NODE_EXECUTABLE'] = node_executable()
    runtime.INHERITED_LEASES = tuple(int(value) for value in args.lease_fds.split(","))
    for descriptor in runtime.INHERITED_LEASES:
        os.fstat(descriptor)
    suite, planned = collect(args.check, args.module_index)
    viewer = None
    if args.check == "graph-runtime-v1" and args.module_index is None:
        if args.evidence_dir is None or args.node_executable is None:
            raise ValueError("full runtime verification requires fixed viewer evidence and Node inputs")
        viewer = LiveViewer(args.node_executable, runtime.safe_directory(args.evidence_dir))
    runner = (lambda ignored: run_modules(args, planned)) if viewer is not None else None
    result, viewer_report = run_suite(suite, viewer, runner)
    if viewer_report is not None:
        print("GRAPH_VIEWER_COEXISTENCE " + json.dumps(viewer_report, sort_keys=True), flush=True)
    # Read first_failure.json written by run_modules when --fail-fast is set.
    first_failure = None
    ff_path = args.result.parent / 'first_failure.json'
    if ff_path.exists():
        try:
            first_failure = json.loads(ff_path.read_bytes())
        except (json.JSONDecodeError, ValueError):
            first_failure = {"module": "unknown", "error": "corrupt first_failure.json"}
    report = {"schema_version": 1, "check": args.check, "attempt": args.attempt,
              "binding": args.binding, "planned": planned,
              **result_fields(result)}
    if first_failure is not None:
        report['first_failure'] = first_failure
    if args.module_index is not None:
        report['module_index'] = args.module_index
    if viewer_report is not None:
        report["viewer_coexistence"] = viewer_report
    # Exclusive creation: an existing result cannot be silently overwritten.
    with args.result.open("x", encoding="utf-8") as output:
        json.dump(report, output, sort_keys=True)
    return 0 if (result.wasSuccessful() and report["successes"] == planned
                 and (viewer_report is None or viewer_report_valid(viewer_report))) else 1


if __name__ == "__main__":
    raise SystemExit(main())
