#!/usr/bin/env python3
"""Loopback proof of the prepared staging smoke workflow's request steps.

It extracts the `run:` scripts of the three request steps of
staging-smoke.yml.proposed, drops the https-only curl flags (the emulators speak
plain http on 127.0.0.1), and runs them with bash against two emulated servers,
the portal and the backend, in 2 passing and 10 failing scenarios. Each failing
scenario must fail at the INTENDED step with the INTENDED message. Nothing leaves
the machine: no network but loopback, no secret but fabricated strings.

    python3 -B docs/ops/pending-bound-edits/staging-smoke-loopback-proof.py

What it does not prove: behavior against Vercel (rewrites, protection, cookies
through a proxy), cross-tenant isolation, or latency. The first step (the target
guard) has its own proof, scripts/ops/staging-smoke-guard.test.mjs.
Needs bash, curl and python3; on macOS bash 3.2 works because the bypass secret
is always set here (an empty array is "unbound" under `set -u` in bash < 4.4).
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
WORKFLOW = os.path.join(HERE, "staging-smoke.yml.proposed")
COMMIT = "c" * 40
BYPASS = "fabricated-bypass-secret"
CANARY_EMAIL = "canary@example.invalid"
CANARY_PASSWORD = "fabricated-canary-password"
CSRF = "fabricated-csrf-value"
SESSION = "fabricated-session-value"


def step_script(text, name):
    lines = text.split("\n")
    at = next(i for i, line in enumerate(lines) if "- name: " + name in line)
    run_at = next(i for i in range(at, len(lines)) if re.match(r"^\s+run: \|\s*$", lines[i]))
    indent = len(lines[run_at]) - len(lines[run_at].lstrip())
    out = []
    for line in lines[run_at + 1:]:
        if line.strip() and len(line) - len(line.lstrip()) <= indent:
            break
        out.append(line[indent + 2:])
    script = "\n".join(out)
    # the emulators speak plain http on loopback
    return script.replace(" --proto '=https' --tlsv1.2", "").replace(" --tlsv1.2", "")


def make_servers(cfg):
    state = {"revoked": False}

    class Portal(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def reply(self, status, body=b"", ctype="application/json", headers=()):
            self.send_response(status)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            for k, v in headers:
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            if self.path == "/":
                return self.reply(200, b'<!doctype html><div id="root"></div>', "text/html")
            if self.path == "/manifest.json":
                return self.reply(200, json.dumps({"name": "BrightPath - School Management System", "short_name": "BrightPath"}).encode())
            if self.path == "/api/v1/health":
                if cfg.get("spa_fallback"):
                    return self.reply(200, b'<!doctype html><div id="root"></div>', "text/html")
                return self.reply(200, b'{"status":"ok"}')
            if self.path == "/api/v1/queues/status":
                if cfg.get("open_route"):
                    return self.reply(200, b'{"queues":[]}')
                return self.reply(503, b'{"code":"RELEASE_AUTHORITY_UNAVAILABLE"}')
            if self.path == "/api/v1/auth/web-session/current":
                if "__Host-bp_session=" + SESSION in (self.headers.get("Cookie") or "") and (not state["revoked"] or cfg.get("revoked_still_works")):
                    return self.reply(200, b'{"authenticated":true}')
                return self.reply(401, b'{"authenticated":false}')
            return self.reply(404, b"{}")

        def do_POST(self):
            length = int(self.headers.get("Content-Length") or 0)
            body = self.rfile.read(length)
            ceremony_ok = self.headers.get("Origin") == cfg["portal_origin"] and self.headers.get("Sec-Fetch-Site") == "same-origin"
            if self.path == "/api/v1/auth/web-session/login":
                creds = json.loads(body or b"{}")
                if not ceremony_ok or creds.get("email") != CANARY_EMAIL or creds.get("password") != CANARY_PASSWORD:
                    return self.reply(403, b'{"code":"DENIED"}')
                attrs = "Path=/; HttpOnly; SameSite=Lax"
                if not cfg.get("cookie_without_secure"):
                    attrs += "; Secure"
                if cfg.get("cookie_with_domain"):
                    attrs += "; Domain=example.invalid"
                cache = "public, max-age=60" if cfg.get("cacheable_login") else "no-store"
                state["revoked"] = False
                return self.reply(200, json.dumps({"csrfToken": CSRF}).encode(), headers=[("Set-Cookie", "__Host-bp_session=%s; %s" % (SESSION, attrs)), ("Cache-Control", cache)])
            if self.path == "/api/v1/auth/web-session/logout":
                if not ceremony_ok or self.headers.get("X-BP-CSRF") != CSRF:
                    return self.reply(403, b'{"code":"DENIED"}')
                if cfg.get("logout_fails"):
                    return self.reply(500, b"{}")
                state["revoked"] = True
                return self.reply(204)
            return self.reply(404, b"{}")

    class Backend(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            def reply(status, payload):
                body = json.dumps(payload).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            if self.path == "/api/v1/health/detailed":
                contained = cfg["phase"] == "contained"
                checks = {
                    "artifact": {"status": "up"},
                    "database": {"status": "down" if cfg.get("database_down") else "up"},
                    "releaseAuthority": {"status": "up" if cfg.get("authority_up_when_contained") or not contained else "down"},
                }
                return reply(503 if contained and not cfg.get("authority_up_when_contained") else 200,
                             {"status": "degraded" if contained else "ok", "version": "d" * 40 if cfg.get("wrong_commit") else COMMIT, "provider": "vercel", "checks": checks})
            if self.path == "/api/v1/queues/status":
                if cfg.get("open_route"):
                    return reply(200, {"queues": []})
                return reply(503, {"code": "RELEASE_AUTHORITY_UNAVAILABLE"})
            return reply(404, {})

    return Portal, Backend


def run_scenario(name, phase, cfg, expect_step, expect_text):
    cfg = dict(cfg, phase=phase)
    portal_cls, backend_cls = make_servers(cfg)
    portal = ThreadingHTTPServer(("127.0.0.1", 0), portal_cls)
    backend = ThreadingHTTPServer(("127.0.0.1", 0), backend_cls)
    cfg["portal_origin"] = "http://127.0.0.1:%d" % portal.server_port
    for server in (portal, backend):
        threading.Thread(target=server.serve_forever, daemon=True).start()
    text = open(WORKFLOW, encoding="utf-8").read()
    steps = [
        ("Portal shell, manifest and same-origin API hop", True),
        ("Backend readiness and release-guard state", True),
        ("BFF cookie contract", phase == "activated"),
    ]
    failed_at, output = None, ""
    with tempfile.TemporaryDirectory(prefix="bp-smoke-loopback-") as cwd:
        env = {
            "PATH": os.environ["PATH"],
            "PORTAL": cfg["portal_origin"],
            "BACKEND": "http://127.0.0.1:%d" % backend.server_port,
            "PHASE": phase,
            "EXPECTED_COMMIT": COMMIT,
            "PROTECTION_BYPASS": BYPASS,
            "CANARY_EMAIL": CANARY_EMAIL,
            "CANARY_PASSWORD": CANARY_PASSWORD,
        }
        for step, enabled in steps:
            if not enabled:
                continue
            result = subprocess.run(["bash", "-c", step_script(text, step)], cwd=cwd, env=env, capture_output=True, text=True, timeout=120)
            if result.returncode != 0:
                failed_at, output = step, result.stdout + result.stderr
                break
    portal.shutdown()
    backend.shutdown()
    portal.server_close()
    backend.server_close()
    leaked = [s for s in (BYPASS, CANARY_PASSWORD, SESSION, CSRF) if s in output]
    ok = (failed_at is None and expect_step is None) or (failed_at is not None and failed_at.startswith(expect_step or "\0") and expect_text in output)
    ok = ok and not leaked
    print(json.dumps({"scenario": name, "phase": phase, "failed_at": failed_at, "expected": expect_step, "ok": ok, "secret_in_output": bool(leaked)}))
    if not ok:
        print(output[-800:], file=sys.stderr)
    return ok


SCENARIOS = [
    ("contained, healthy", "contained", {}, None, ""),
    ("activated, healthy", "activated", {}, None, ""),
    ("SPA fallback answers /api", "contained", {"spa_fallback": True}, "Portal shell", "The /api hop returned something that is not JSON"),
    ("backend reports another commit", "contained", {"wrong_commit": True}, "Backend readiness", "is not the expected commit"),
    ("database down", "contained", {"database_down": True}, "Backend readiness", "checks.database is not up"),
    ("release authority up while contained", "contained", {"authority_up_when_contained": True}, "Backend readiness", "contained phase expects HTTP 503"),
    ("a product route is open", "contained", {"open_route": True}, "Backend readiness", "expected the registered 503"),
    ("cookie without Secure", "activated", {"cookie_without_secure": True}, "BFF cookie contract", "Cookie lacks Secure"),
    ("cookie with Domain", "activated", {"cookie_with_domain": True}, "BFF cookie contract", "Cookie must not set Domain"),
    ("cacheable login response", "activated", {"cacheable_login": True}, "BFF cookie contract", "Login response is cacheable"),
    ("logout fails", "activated", {"logout_fails": True}, "BFF cookie contract", "Logout returned HTTP 500"),
    ("revoked session still authenticates", "activated", {"revoked_still_works": True}, "BFF cookie contract", "A revoked session still authenticates"),
]


def main():
    results = [run_scenario(*scenario) for scenario in SCENARIOS]
    print(json.dumps({"scenarios": len(results), "as_intended": sum(results), "failures_to_investigate": len(results) - sum(results)}))
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
