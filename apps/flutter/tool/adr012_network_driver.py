"""ADR-012 host readiness: bounded phases, local D5, redacted D7 audit.

No provider/device result is implied by the unit protocol fixtures. D5 consumes
an extracted LOCAL SYNTHETIC session on stdin, never credentials from a file or
the environment. D7 consumes redacted, attended proxy/device observations; it
does not install a CA, change trust settings, or manufacture those observations.
"""

import argparse
import ipaddress
import json
import math
import os
import re
import socket
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path

FLUTTER = "flutter"
HERE = Path(__file__).resolve().parents[1]
KILL_MARKER = "ADR012-DEVICE d2-rotate-kill provider rotated; SIGKILL before persist"
# Required local staging origin for the phase build defines. No default host:
# a hard-coded one went stale when a staging stack was retired.
STAGING_ORIGIN_ENV = "BP_STAGING_ORIGIN"
# A local origin name: DNS labels only. Percent-escapes, `;`, `_` and the like
# resolve to loopback on macOS but may decode to another host downstream.
LOCAL_NAME_SHAPE = re.compile(r"[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*")


class StagingOriginMissing(Exception):
    pass


@dataclass(frozen=True)
class ChildResult:
    pid: int
    exit_code: int
    timed_out: bool


def positive_seconds(value):
    seconds = float(value)
    if not math.isfinite(seconds) or seconds <= 0:
        raise ValueError("timeout must be finite and positive")
    return seconds


def run_bounded(command, log, timeout=900, grace=5):
    """Only signal the exact child PID created here; always wait/reap it."""
    positive_seconds(timeout)
    positive_seconds(grace)
    environment = dict(os.environ, FLUTTER_SUPPRESS_ANALYTICS="true")
    with Path(log).open("w") as output:
        child = subprocess.Popen(
            command, stdout=output, stderr=subprocess.STDOUT, cwd=HERE, env=environment
        )
        print(f"ADR012-HOST started_pid={child.pid}", flush=True)
        try:
            return ChildResult(child.pid, child.wait(timeout=timeout), False)
        except subprocess.TimeoutExpired:
            child.terminate()
            try:
                child.wait(timeout=grace)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()
            print("ADR012-HOST deadline_exceeded=true exit=124", flush=True)
            return ChildResult(child.pid, 124, True)
        except BaseException:
            child.terminate()
            try:
                child.wait(timeout=grace)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()
            raise


def phase_succeeded(phase, code, log):
    if phase == "d2-rotate-kill":
        return (
            code not in (0, 124)
            and KILL_MARKER in log
            and "process survived the self-kill" not in log
        )
    return code == 0 and "All tests passed!" in log


def origin(url):
    parsed = urllib.parse.urlsplit(url)
    if (
        parsed.scheme not in ("http", "https")
        or not parsed.hostname
        or parsed.username is not None
        or parsed.password is not None
    ):
        raise ValueError("invalid HTTP origin")
    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    return parsed.scheme, parsed.hostname.lower(), port


def plain_origin_text(url):
    """Refuse text the URL parser would silently repair or drop.

    urlsplit removes tab/CR/LF and ignores an empty `?`/`#`, so a validated
    parse can differ from the raw string; nothing raw is ever returned.
    """
    if (
        not isinstance(url, str)
        or not url.isascii()
        or any(ch.isspace() or not ch.isprintable() for ch in url)
        or any(ch in url for ch in "?#\\")
    ):
        raise ValueError("origin has whitespace, control or reserved characters")


def local_origin(url):
    """The normalized loopback origin `scheme://host[:port]`, rebuilt from
    the parsed parts (never the raw input)."""
    plain_origin_text(url)
    parsed = urllib.parse.urlsplit(url)
    scheme, host, _port = origin(url)
    if parsed.path not in ("", "/") or parsed.query or parsed.fragment:
        raise ValueError("expected an origin without path/query/fragment")
    local_name = host == "localhost" or host.endswith(".localhost")
    try:
        local_ip = ipaddress.ip_address(host).is_loopback
    except ValueError:
        local_ip = False
    if not local_name and not local_ip:
        raise ValueError("only loopback/local .localhost origins are admitted")
    if not local_ip and not LOCAL_NAME_SHAPE.fullmatch(host):
        raise ValueError("a local origin name is letters, digits, '-' and '.' only")
    addresses = socket.getaddrinfo(host, _port, type=socket.SOCK_STREAM)
    if not addresses or not all(
        ipaddress.ip_address(a[4][0]).is_loopback for a in addresses
    ):
        raise ValueError("local origin did not resolve exclusively to loopback")
    netloc = f"[{host}]" if ":" in host else host
    if parsed.port is not None:
        netloc += f":{parsed.port}"
    return f"{scheme}://{netloc}"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def exchange(url, headers, body):
    # Ignore ambient HTTP(S)_PROXY and never forward a credential on redirects.
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    request = urllib.request.Request(
        url,
        data=json.dumps(body).encode(),
        method="POST",
        headers={**headers, "Content-Type": "application/json"},
    )
    try:
        response = client.open(request, timeout=10)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        status = response.code
        raw = response.read(1024 * 1024 + 1)
    if 300 <= status < 400:
        raise ValueError("credential redirect refused")
    if len(raw) > 1024 * 1024:
        raise ValueError("oversized Auth response")
    try:
        return status, json.loads(raw) if raw else {}
    except (ValueError, UnicodeDecodeError):
        raise ValueError("invalid Auth response") from None


def d5_revoke(auth_origin, session):
    base = local_origin(auth_origin)
    for key in ("access_token", "refresh_token", "anon_key"):
        if not isinstance(session.get(key), str) or not session[key]:
            raise ValueError("local synthetic session fields required")
    headers = {
        "apikey": session["anon_key"],
        "Authorization": "Bearer " + session["access_token"],
    }
    status, _ = exchange(base + "/auth/v1/logout?scope=global", headers, {})
    if status != 204:
        raise ValueError("local Auth revoke was not acknowledged (expected 204)")
    status, body = exchange(
        base + "/auth/v1/token?grant_type=refresh_token",
        {"apikey": session["anon_key"]},
        {"refresh_token": session["refresh_token"]},
    )
    if (
        status != 400
        or not isinstance(body, dict)
        or body.get("code")
        not in ("refresh_token_not_found", "refresh_token_already_used")
    ):
        raise ValueError("revoked token was not explicitly rejected by local Auth")
    print("ADR012-D5 revoke_status=204 refresh_attempts=1 rejected=true")


def check_proxy_origins(flows, origins):
    allowed = {origin(value) for value in origins}
    if not flows:
        raise ValueError("empty proxy capture is not evidence")
    credential_flows = 0
    for flow in flows:
        target = origin(flow["url"])
        if type(flow.get("credential_present")) is not bool:
            raise ValueError("redacted credential-presence observation required")
        if flow["credential_present"]:
            credential_flows += 1
            if target not in allowed:
                raise ValueError(
                    "credential observed outside exact Auth/backend origins"
                )
    return credential_flows


def d7_audit(platform, flows, origins, session_retained):
    if platform not in ("android", "ios") or len(origins) != 2:
        raise ValueError("Android/iOS and both declared origins required")
    for value in origins:
        local_origin(value)
        if origin(value)[0] != "https":
            raise ValueError("D7 requires HTTPS origins")
    check_proxy_origins(flows, origins)
    if session_retained is not True:
        raise ValueError("TLS failure must retain the device session")
    expected = {origin(value) for value in origins}
    observed = {origin(flow["url"]) for flow in flows}
    if not expected.issubset(observed):
        raise ValueError("proxy capture must cover both Auth and NestJS origins")
    if platform == "android":
        for flow in flows:
            if flow.get("status") is not None or flow.get("tls_error") is not True:
                raise ValueError(
                    "Android request reached the intercepting proxy beyond TLS"
                )
    elif not all(
        any(
            origin(flow["url"]) == target
            and isinstance(flow.get("status"), int)
            and 200 <= flow["status"] < 300
            for flow in flows
        )
        for target in expected
    ):
        raise ValueError(
            "iOS full-trust interception was not observed for both origins"
        )
    print(
        f"ADR012-D7 capture_checked=true platform={platform} "
        f"ios_interception_residual={str(platform == 'ios').lower()}"
    )


def staging_origin(environ=None):
    """The required local staging origin, normalized by local_origin. No
    trimming: a value with whitespace or a control character is refused."""
    value = (os.environ if environ is None else environ).get(STAGING_ORIGIN_ENV, "")
    if not value:
        raise StagingOriginMissing()
    return local_origin(value)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    phase = commands.add_parser("phase")
    phase.add_argument("serial")
    phase.add_argument("name")
    phase.add_argument("log", type=Path)
    phase.add_argument("--timeout", type=positive_seconds, default=900)
    phase.add_argument("defines", nargs="*")
    revoke = commands.add_parser("d5-revoke")
    revoke.add_argument("--auth-origin", required=True)
    audit = commands.add_parser("d7-audit")
    audit.add_argument("--auth-origin", required=True)
    audit.add_argument("--backend-origin", required=True)
    audit.add_argument("--platform", choices=("android", "ios"), required=True)
    commands.add_parser(
        "validate-origin",
        help=f"print the normalized {STAGING_ORIGIN_ENV}, or refuse with exit 2",
    )
    args = parser.parse_args()
    if args.command == "validate-origin":
        # The one origin decision for every runner: they call this before any
        # side effect and use only the printed, normalized origin.
        try:
            print(staging_origin())
            return 0
        except StagingOriginMissing:
            reason = "is not set"
        except (ValueError, OSError):
            reason = "is not a loopback/.localhost origin (scheme://host[:port])"
        print(f"ADR012-HOST refused: {STAGING_ORIGIN_ENV} {reason}", file=sys.stderr)
        return 2
    try:
        if args.command == "phase":
            base = staging_origin()
            command = [
                FLUTTER,
                "test",
                "integration_test/adr012_device_custody_test.dart",
                "--concurrency=2",
                "-d",
                args.serial,
                "--no-uninstall",
                "--dart-define=BP_ADR012_PHASE=" + args.name,
                "--dart-define=SUPABASE_URL=" + base,
                "--dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key",
                "--dart-define=API_BASE_URL=" + base + "/api/v1",
            ]
            command += ["--dart-define=" + define for define in args.defines]
            result = run_bounded(command, args.log, args.timeout)
            text = args.log.read_text(errors="replace")
            accepted = phase_succeeded(args.name, result.exit_code, text)
            print(
                f"ADR012-HOST phase={args.name} driver_rc={result.exit_code} "
                f"accepted={str(accepted).lower()}"
            )
            return 0 if accepted else (124 if result.timed_out else 1)
        if args.command == "d5-revoke":
            d5_revoke(args.auth_origin, json.load(sys.stdin))
        else:
            capture = json.load(sys.stdin)
            d7_audit(
                args.platform,
                capture["flows"],
                [args.auth_origin, args.backend_origin],
                capture["session_retained"],
            )
        return 0
    except StagingOriginMissing:
        print(
            f"ADR012-HOST refused: {STAGING_ORIGIN_ENV} is not set; export the "
            "local staging origin (scheme://host:port). There is no default host.",
            file=sys.stderr,
        )
        return 2
    except (ValueError, OSError, KeyError, TypeError):
        # Provider bodies and input credentials must never reach a log/traceback.
        print(
            "ADR012-HOST refused: invalid, unavailable, or nonconforming evidence/input",
            file=sys.stderr,
        )
        return 1


if __name__ == "__main__":
    sys.exit(main())
