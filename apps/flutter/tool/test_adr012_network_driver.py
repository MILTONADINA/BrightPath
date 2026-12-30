"""Runner guard proofs, not provider or physical-device evidence."""

import contextlib
import http.server
import importlib.util
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

# Resolve the driver from this file, not the working directory, so the suite
# runs the same from the repository root, apps/flutter or tool/.
TOOL_DIR = Path(__file__).resolve().parent
if str(TOOL_DIR) not in sys.path:
    sys.path.insert(0, str(TOOL_DIR))

import adr012_network_driver as driver

FLUTTER_ROOT = Path(__file__).resolve().parents[1]
# A fixed staging host in a runner or its usage comment goes stale when that
# stack is retired (staging A, 2026-12-17); the origin must come from
# BP_STAGING_ORIGIN. Written so this file's own source does not match.
FIXED_STAGING_HOST = re.compile(
    r"bp-staging[A-Za-z0-9-]*\.localhost|https?://[A-Za-z0-9.-]*staging[A-Za-z0-9.-]*"
)


def fixed_staging_hosts(*roots):
    hits = []
    for root in roots:
        for path in sorted(Path(root).rglob("*")):
            if not path.is_file():
                continue
            try:
                text = path.read_text()
            except (UnicodeDecodeError, OSError):
                continue
            for number, line in enumerate(text.splitlines(), 1):
                if FIXED_STAGING_HOST.search(line):
                    hits.append(f"{path}:{number}")
    return hits


class DriverTests(unittest.TestCase):
    def test_bounded_child_is_reaped_even_when_term_is_ignored(self):
        with tempfile.TemporaryDirectory() as directory:
            log = Path(directory) / "child.log"
            result = driver.run_bounded(
                [
                    sys.executable,
                    "-c",
                    (
                        "import signal,time; "
                        "signal.signal(signal.SIGTERM,signal.SIG_IGN); "
                        "print('ready',flush=True); time.sleep(3)"
                    ),
                ],
                log,
                timeout=0.5,
                grace=0.1,
            )
            self.assertTrue(result.timed_out)
            self.assertEqual(result.exit_code, 124)
            with self.assertRaises(ProcessLookupError):
                os.kill(result.pid, 0)
            self.assertIn("ready", log.read_text())

    def test_d2_requires_kill_window_and_not_a_timeout_or_unrelated_failure(self):
        marker = "ADR012-DEVICE d2-rotate-kill provider rotated; SIGKILL before persist"
        self.assertTrue(driver.phase_succeeded("d2-rotate-kill", 79, marker))
        self.assertFalse(driver.phase_succeeded("d2-rotate-kill", 124, marker))
        self.assertFalse(driver.phase_succeeded("d2-rotate-kill", 1, "compile failed"))
        self.assertFalse(driver.phase_succeeded("d2-rotate-kill", 0, marker))
        self.assertFalse(
            driver.phase_succeeded(
                "d2-rotate-kill",
                1,
                marker + "\nprocess survived the self-kill",
            )
        )
        self.assertFalse(driver.phase_succeeded("d1-login", 0, ""))
        self.assertTrue(driver.phase_succeeded("d1-login", 0, "All tests passed!"))

    def test_phase_cli_uses_pinned_sdk_concurrency_and_propagates_failure(self):
        with tempfile.TemporaryDirectory() as directory:
            log = Path(directory) / "phase.log"
            log.write_text("All tests passed!")
            with patch.object(
                sys,
                "argv",
                [
                    "driver",
                    "phase",
                    "fixture-serial",
                    "d4",
                    str(log),
                    "BP_ADR012_SDK=35",
                ],
            ):
                with (
                    patch.dict(os.environ, {"BP_STAGING_ORIGIN": "http://127.0.0.1:1234/"}),
                    patch.object(
                        driver, "run_bounded", return_value=driver.ChildResult(1, 0, False)
                    ) as run,
                ):
                    self.assertEqual(driver.main(), 0)
                    command = run.call_args.args[0]
                    self.assertIn("--dart-define=SUPABASE_URL=http://127.0.0.1:1234", command)
                    self.assertIn(
                        "--dart-define=API_BASE_URL=http://127.0.0.1:1234/api/v1", command
                    )
                    self.assertEqual(
                        command[0],
                        "flutter",
                    )
                    self.assertIn("--concurrency=2", command)
                    self.assertIn("--dart-define=BP_ADR012_SDK=35", command)
                with (
                    patch.dict(os.environ, {"BP_STAGING_ORIGIN": "http://127.0.0.1:1234"}),
                    patch.object(
                        driver, "run_bounded", return_value=driver.ChildResult(1, 124, True)
                    ),
                ):
                    self.assertEqual(driver.main(), 124)

    def test_phase_requires_a_local_staging_origin_and_names_no_default(self):
        argv = ["driver", "phase", "fixture-serial", "d4", "unused.log"]
        environment = {k: v for k, v in os.environ.items() if k != "BP_STAGING_ORIGIN"}
        for value, code in [(None, 2), ("", 2), ("https://example.com", 1)]:
            if value is not None:
                environment["BP_STAGING_ORIGIN"] = value
            with (
                self.subTest(value=value),
                patch.object(sys, "argv", argv),
                patch.dict(os.environ, environment, clear=True),
                patch.object(driver, "run_bounded") as run,
                contextlib.redirect_stderr(io.StringIO()) as error,
            ):
                self.assertEqual(driver.main(), code)
                run.assert_not_called()
                if code == 2:
                    self.assertIn("BP_STAGING_ORIGIN is not set", error.getvalue())

    def test_shell_runners_refuse_to_start_without_staging_origin(self):
        for script in ("adr012_ios_sim_tier.sh", "adr012_device_tier.sh"):
            with self.subTest(script=script), tempfile.TemporaryDirectory() as directory:
                # Stubs first on PATH: if the refusal were missing, the runner
                # must not reach a real flutter, simulator or device.
                stubs = Path(directory) / "bin"
                stubs.mkdir()
                for name in ("flutter", "xcrun", "adb", "python3"):
                    stub = stubs / name
                    stub.write_text("#!/bin/sh\nexit 1\n")
                    stub.chmod(0o700)
                environment = {
                    k: v for k, v in os.environ.items() if k != "BP_STAGING_ORIGIN"
                }
                environment["PATH"] = str(stubs) + os.pathsep + os.environ["PATH"]
                evidence = Path(directory) / "ev"
                result = subprocess.run(
                    ["bash", str(Path(__file__).parent / script), "fixture-device", str(evidence), "all"],
                    env=environment,
                    capture_output=True,
                    text=True,
                    timeout=30,
                )
                self.assertEqual(result.returncode, 2)
                self.assertIn("BP_STAGING_ORIGIN is not set", result.stderr)
                self.assertFalse(evidence.exists())

    def run_runner_with_recording_stubs(self, script, origin, directory):
        """Run a runner with flutter/xcrun/adb stubs first on PATH; each stub
        records its call. python3 stays real: it is the origin validator."""
        root = Path(directory)
        stubs = root / "bin"
        stubs.mkdir()
        calls = root / "calls.log"
        for name in ("flutter", "xcrun", "adb"):
            stub = stubs / name
            stub.write_text(f'#!/bin/sh\necho "{name} $*" >> "{calls}"\nexit 0\n')
            stub.chmod(0o700)
        environment = dict(os.environ, BP_STAGING_ORIGIN=origin)
        environment["PATH"] = str(stubs) + os.pathsep + os.environ["PATH"]
        evidence = root / "ev"
        result = subprocess.run(
            ["bash", str(Path(__file__).parent / script), "fixture-device", str(evidence), "phase:fixture"],
            env=environment,
            capture_output=True,
            text=True,
            timeout=60,
        )
        recorded = calls.read_text() if calls.exists() else ""
        return result, evidence, recorded

    def test_shell_runners_refuse_a_hostile_origin_before_any_side_effect(self):
        for script in ("adr012_ios_sim_tier.sh", "adr012_device_tier.sh"):
            for hostile in (
                "https://evil.example",
                "http://localhost.evil.example:8080",
                "http://localhost:8080?",
                "http://local\nhost:8080",
                "http://localhost:8080/api",
            ):
                with (
                    self.subTest(script=script, origin=hostile),
                    tempfile.TemporaryDirectory() as directory,
                ):
                    result, evidence, recorded = self.run_runner_with_recording_stubs(
                        script, hostile, directory
                    )
                    self.assertEqual(result.returncode, 2, result.stderr)
                    self.assertIn("BP_STAGING_ORIGIN refused", result.stderr)
                    self.assertEqual(recorded, "")
                    self.assertFalse(evidence.exists())

    def test_shell_runners_pass_only_the_normalized_origin_to_flutter(self):
        for script in ("adr012_ios_sim_tier.sh", "adr012_device_tier.sh"):
            with self.subTest(script=script), tempfile.TemporaryDirectory() as directory:
                _result, _evidence, recorded = self.run_runner_with_recording_stubs(
                    script, "HTTP://127.0.0.1:1234/", directory
                )
                flutter = [line for line in recorded.splitlines() if line.startswith("flutter ")]
                self.assertEqual(len(flutter), 1, recorded)
                self.assertIn("--dart-define=SUPABASE_URL=http://127.0.0.1:1234 ", flutter[0])
                self.assertIn("--dart-define=API_BASE_URL=http://127.0.0.1:1234/api/v1", flutter[0])
                self.assertNotIn("HTTP://", flutter[0])

    def test_suite_imports_the_driver_from_any_working_directory(self):
        # The gate may run this file from the repository root; an import that
        # needs cwd=tool/ would fail there with ModuleNotFoundError.
        repo_root = FLUTTER_ROOT.parents[1]
        relative = Path(__file__).resolve().relative_to(repo_root)
        result = subprocess.run(
            [sys.executable, "-m", "unittest", str(relative), "-k", "test_d2_requires"],
            cwd=repo_root,
            env={k: v for k, v in os.environ.items() if k != "PYTHONPATH"},
            capture_output=True,
            text=True,
            timeout=60,
        )
        self.assertEqual(result.returncode, 0, result.stderr[-400:])
        self.assertIn("Ran 1 test", result.stderr)

    def test_no_fixed_staging_host_in_native_tools_or_integration_tests(self):
        roots = (FLUTTER_ROOT / "tool", FLUTTER_ROOT / "integration_test")
        self.assertEqual(fixed_staging_hosts(*roots), [])
        with tempfile.TemporaryDirectory() as directory:
            planted = Path(directory) / "runner.sh"
            for bad in (
                "--dart-define=SUPABASE_URL=https://bp-" + "staging.localhost:18443",
                "API_BASE_URL=https://bp-" + "staging-b.localhost:19443/api/v1",
                "origin = 'http://my-" + "staging.example:8443'",
            ):
                with self.subTest(bad=bad):
                    planted.write_text("#!/bin/sh\n" + bad + "\n")
                    self.assertEqual(fixed_staging_hosts(directory), [f"{planted}:2"])
            planted.write_text('SUPABASE_URL="$BP_STAGING_ORIGIN" https://<staging-host>:<port>\n')
            self.assertEqual(fixed_staging_hosts(directory), [])

    def test_local_only_exact_origin_and_no_ambient_proxy(self):
        for bad in [
            "https://example.com",
            "http://127.0.0.1.evil.test",
            "http://user@localhost",
            "http://localhost/path",
            "http://localhost?token=value",
            "http://localhost#fragment",
        ]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                driver.local_origin(bad)
        self.assertEqual(
            driver.local_origin("http://127.0.0.1:1234"), "http://127.0.0.1:1234"
        )
        with (
            patch.object(
                driver.socket,
                "getaddrinfo",
                return_value=[(2, 1, 6, "", ("127.0.0.1", 80))],
            ),
            self.assertRaises(ValueError),
        ):
            driver.local_origin("http://not-local.example")
        with (
            patch.dict(os.environ, {"http_proxy": "http://127.0.0.1:1"}),
            auth_fixture() as (origin, state),
        ):
            driver.d5_revoke(origin, synthetic_session())
            self.assertEqual(len(state["requests"]), 2)

    def test_staging_origin_hostile_table_is_refused_or_normalized(self):
        # The verifier's 27 cases (verdict 2026-12-18). DNS is faked to answer
        # loopback for every name, so each refusal comes from a non-DNS guard.
        refused = [
            "http://localhost.evil.example:8080",
            "http://127.0.0.1@evil.example",
            "http://user:pw@localhost:8080",
            "http://localhost.:8080",
            "http://evil.localhost.:8080",
            "http://LocalHost.Evil.Example",
            "http://evil.example#@localhost",
            "http://evil.example\\@localhost",
            "http://evil.example\\.localhost:8080",
            "http://localhost:8080/api",
            "http://0x7f000001",
            "http://127.1",
            "ftp://localhost",
            "//localhost:8080",
            "http://localhost:99999",
            "http://localhost%2e.evil.example",
            "javascript://localhost",
            "http://evil.example/.localhost",
            # Shapes the URL parser would silently repair (S2): never returned.
            "http://local\nhost:8080",
            "http://localhost:8080?",
            "http://localhost:8080#",
            "http://localhost:8080 ",
            " http://localhost:8080",
            "http://local\thost:8080",
            "http://localhost:8080\x00",
            # Name shapes macOS resolves to loopback but a client may decode.
            "http://x%2f.localhost",
            "http://a;b.localhost",
            "http://a_b.localhost",
            "http://-x.localhost",
        ]
        normalized = {
            "http://[::1]:8443": "http://[::1]:8443",
            "HTTPS://LOCALHOST:8443": "https://localhost:8443",
            "http://[::ffff:127.0.0.1]": "http://[::ffff:127.0.0.1]",
            "http://127.0.0.2": "http://127.0.0.2",
            "https://bp-" "staging.localhost:18443": "https://bp-" "staging.localhost:18443",
            "http://127.0.0.1:1234/": "http://127.0.0.1:1234",
        }
        with patch.object(driver.socket, "getaddrinfo", side_effect=loopback_dns):
            with self.assertRaises(driver.StagingOriginMissing):
                driver.staging_origin({})
            with self.assertRaises(driver.StagingOriginMissing):
                driver.staging_origin({"BP_STAGING_ORIGIN": ""})
            for bad in refused:
                with self.subTest(bad=bad), self.assertRaises(ValueError):
                    driver.staging_origin({"BP_STAGING_ORIGIN": bad})
            for good, expected in normalized.items():
                with self.subTest(good=good):
                    self.assertEqual(
                        driver.staging_origin({"BP_STAGING_ORIGIN": good}), expected
                    )

    def test_local_name_check_alone_refuses_a_loopback_resolving_foreign_name(self):
        # Kills `== "localhost"` -> `startswith("localhost")` (V2a): DNS says
        # loopback, so only the name check can refuse.
        with patch.object(driver.socket, "getaddrinfo", side_effect=loopback_dns):
            for bad in ("http://localhost.evil.example", "http://localhostevil.example"):
                with self.subTest(bad=bad), self.assertRaises(ValueError):
                    driver.local_origin(bad)
            self.assertEqual(driver.local_origin("http://x.localhost"), "http://x.localhost")

    def test_local_name_must_resolve_exclusively_to_loopback(self):
        # Kills dropping the loopback-resolution refusal (V2d).
        public = [(2, 1, 6, "", ("203.0.113.7", 80))]
        mixed = [(2, 1, 6, "", ("127.0.0.1", 80))] + public
        for answer in (public, mixed, []):
            with (
                self.subTest(answer=answer),
                patch.object(driver.socket, "getaddrinfo", return_value=answer),
                self.assertRaises(ValueError),
            ):
                driver.local_origin("http://x.localhost:8080")

    def test_d5_revoke_then_exactly_one_failed_refresh_without_token_output(self):
        with (
            auth_fixture() as (origin, state),
            contextlib.redirect_stdout(io.StringIO()) as output,
        ):
            driver.d5_revoke(origin, synthetic_session())
        self.assertEqual(
            [r[0] for r in state["requests"]],
            ["/auth/v1/logout?scope=global", "/auth/v1/token?grant_type=refresh_token"],
        )
        self.assertEqual(state["requests"][1][1]["refresh_token"], "fixture-refresh")
        self.assertNotIn("fixture-refresh", output.getvalue())
        self.assertNotIn("fixture-access", output.getvalue())
        self.assertIn("refresh_attempts=1 rejected=true", output.getvalue())

    def test_d5_refuses_success_ambiguous_rejection_and_failed_revoke(self):
        for revoke, refresh, body in [
            (500, 400, {"code": "refresh_token_not_found"}),
            (204, 200, {"refresh_token": "still-valid"}),
            (204, 200, {"code": "refresh_token_not_found"}),
            (204, 503, {}),
            (204, 400, {"code": "other"}),
        ]:
            with (
                self.subTest(revoke=revoke, refresh=refresh),
                auth_fixture(revoke, refresh, body) as (origin, state),
            ):
                with self.assertRaises(ValueError):
                    driver.d5_revoke(origin, synthetic_session())
                self.assertEqual(len(state["requests"]), 1 if revoke != 204 else 2)

    def test_redirect_is_not_followed_with_credentials(self):
        with auth_fixture(302) as (origin, state):
            with self.assertRaises(ValueError):
                driver.d5_revoke(origin, synthetic_session())
            self.assertEqual(len(state["requests"]), 1)

    def test_shell_network_mode_reaches_local_fixture_without_adb(self):
        with auth_fixture() as (origin, state):
            result = subprocess.run(
                [
                    "bash",
                    str(Path(__file__).parent / "adr012_device_tier.sh"),
                    "d5-revoke",
                    "--auth-origin",
                    origin,
                ],
                check=False,
                input=json.dumps(synthetic_session()),
                text=True,
                capture_output=True,
                timeout=15,
            )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(len(state["requests"]), 2)
        self.assertIn("refresh_attempts=1 rejected=true", result.stdout)
        self.assertNotIn("fixture-refresh", result.stdout + result.stderr)

    def test_shell_records_driver_failure_and_exits_nonzero(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for name, text in [
                ("adb", "#!/bin/sh\nexit 0\n"),
                (
                    "python3",
                    # The origin check runs the real interpreter; the phase fails.
                    '#!/bin/sh\nif [ "$2" = validate-origin ]; then exec '
                    + sys.executable
                    + ' "$@"; fi\n'
                    + "printf 'driver failed\\n'\nexit 17\n",
                ),
            ]:
                script = root / name
                script.write_text(text)
                script.chmod(0o700)
            result = subprocess.run(
                [
                    "bash",
                    str(Path(__file__).parent / "adr012_device_tier.sh"),
                    "fixture-serial",
                    str(root / "evidence"),
                    "phase:fixture",
                ],
                check=False,
                env={
                    **os.environ,
                    "PATH": str(root) + os.pathsep + os.environ["PATH"],
                    "BP_STAGING_ORIGIN": "http://127.0.0.1:1234",
                },
                text=True,
                capture_output=True,
                timeout=15,
            )
            self.assertEqual(result.returncode, 1)
            self.assertIn("FAILED phases: fixture(rc=17)", result.stdout)

    def test_proxy_origin_checks_scheme_port_host_and_body_credentials(self):
        origins = ["https://bp-auth.localhost:19443", "https://bp-api.localhost:19443"]
        self.assertEqual(
            driver.check_proxy_origins(
                [
                    {"url": origins[0] + "/auth/v1/token", "credential_present": True},
                    {"url": origins[1] + "/api/v1/sync", "credential_present": True},
                ],
                origins,
            ),
            2,
        )
        for url in [
            "http://bp-auth.localhost:19443/auth/v1/token",
            "https://bp-auth.localhost/auth/v1/token",
            "https://bp-auth.localhost.evil.test:19443/auth/v1/token",
            "https://bp-api.localhost:19444/api/v1/sync",
        ]:
            with self.subTest(url=url), self.assertRaises(ValueError):
                driver.check_proxy_origins(
                    [{"url": url, "credential_present": True}], origins
                )
        with self.assertRaises(ValueError):
            driver.check_proxy_origins([], origins)

    def test_d7_requires_platform_outcome_both_origins_and_retained_session(self):
        origins = ["https://auth.localhost:19443", "https://api.localhost:19443"]
        flows = [
            {"url": origin + "/probe", "credential_present": True, "status": 200}
            for origin in origins
        ]
        with self.assertRaises(ValueError):
            driver.d7_audit("android", flows, origins, True)
        with contextlib.redirect_stdout(io.StringIO()) as output:
            driver.d7_audit("ios", flows, origins, True)
        self.assertIn("ios_interception_residual=true", output.getvalue())
        failed = [dict(flow, status=None, tls_error=True) for flow in flows]
        driver.d7_audit("android", failed, origins, True)
        with self.assertRaises(ValueError):
            driver.d7_audit("ios", failed, origins, True)
        for records, retained in [(failed[:1], True), (failed, False), ([], True)]:
            with self.assertRaises(ValueError):
                driver.d7_audit("android", records, origins, retained)

    def test_device_runner_uses_bounded_pinned_driver_and_fails_closed(self):
        source = (Path(__file__).parent / "adr012_device_tier.sh").read_text()
        self.assertIn('adr012_network_driver.py" phase', source)
        self.assertIn("phase_rc=$?", source)
        self.assertNotIn("if phase d2-rotate-kill; then", source)
        self.assertIn("d5-revoke)", source)
        self.assertIn("d7-audit)", source)


@contextlib.contextmanager
def auth_fixture(revoke=204, refresh=400, body=None):
    """A protocol fixture; deliberately not described as GoTrue/provider proof."""
    state = {"requests": []}

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            state["requests"].append((self.path, {}))
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"{}")

        def do_POST(self):
            data = json.loads(
                self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}"
            )
            state["requests"].append((self.path, data))
            status = refresh if self.path.startswith("/auth/v1/token") else revoke
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            if status == 302:
                self.send_header("Location", "/unexpected-redirect")
            self.end_headers()
            if status != 204:
                self.wfile.write(
                    json.dumps(body or {"code": "refresh_token_not_found"}).encode()
                )

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}", state
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


def loopback_dns(host, port, *args, **kwargs):
    return [(2, 1, 6, "", ("127.0.0.1", port or 80))]


def synthetic_session():
    return {
        "access_token": "fixture-access",
        "refresh_token": "fixture-refresh",
        "anon_key": "fixture-public-key",
    }


if __name__ == "__main__":
    # Each mutant executes the real driver source with ONE deciding guard
    # removed in an isolated imported copy. unittest must fail (exit 1);
    # tracked driver files stay intact.
    if len(sys.argv) == 3 and sys.argv[1] == "--mutate":
        mutants = {
            "deadline": ("child.wait(timeout=timeout)", "child.wait()"),
            "kill-marker": ("and KILL_MARKER in log", ""),
            "kill-timeout": ("code not in (0, 124)", "code != 0"),
            "kill-survived": ('and "process survived the self-kill" not in log', ""),
            "local-origin": ("if not local_name and not local_ip:", "if False:"),
            "redirect": (
                "        return None\n",
                "        return super().redirect_request(req, fp, code, msg, headers, newurl)\n",
            ),
            "revoke": ("if status != 204:", "if False:"),
            "refresh": ("status != 400", "False"),
            "proxy-origin": ("if target not in allowed:", "if False:"),
            "retained-session": ("if session_retained is not True:", "if False:"),
            "both-origins": ("if not expected.issubset(observed):", "if False:"),
            "staging-origin": ("if not value:", "if False:"),
            "local-name": ('host == "localhost" or', 'host.startswith("localhost") or'),
            "loopback-resolution": (
                '        raise ValueError("local origin did not resolve exclusively to loopback")',
                "        pass",
            ),
            "name-shape": (
                "    if not local_ip and not LOCAL_NAME_SHAPE.fullmatch(host):",
                "    if False:",
            ),
            "plain-text": (
                "    plain_origin_text(url)\n    parsed",
                "    parsed",
            ),
            "android-tls": (
                'if flow.get("status") is not None or flow.get("tls_error") is not True:',
                "if False:",
            ),
            "ios-interception": (
                "elif not all(",
                "elif False and not all(",
            ),
        }
        name = sys.argv[2]
        old, new = mutants[name]
        source = Path(driver.__file__).read_text()
        if source.count(old) != 1:
            raise RuntimeError("mutant must have one exact source target")
        with tempfile.TemporaryDirectory() as directory:
            mutant_path = Path(directory) / "adr012_network_driver.py"
            mutant_path.write_text(source.replace(old, new))
            spec = importlib.util.spec_from_file_location(driver.__name__, mutant_path)
            if spec is None or spec.loader is None:
                raise RuntimeError("mutant module could not be loaded")
            mutated = importlib.util.module_from_spec(spec)
            sys.modules[driver.__name__] = mutated
            spec.loader.exec_module(mutated)
            mutated.__dict__["HERE"] = driver.HERE
            driver = mutated
            print(f"MUTATION guard={name} removed=true", flush=True)
            unittest.main(argv=[sys.argv[0]], verbosity=2)
    unittest.main(verbosity=2)
