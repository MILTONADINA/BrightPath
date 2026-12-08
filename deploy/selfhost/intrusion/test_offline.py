#!/usr/bin/env python3
"""T16 offline proof: actual projections/filters plus an explicitly modelled window.

Stdlib only. Does NOT exercise fail2ban's daemon, date detector or action execution.
"""
import configparser
import datetime as dt
import ipaddress
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

from normalize import MAX_LINE, normalize

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
JAILS = ("brightpath-login", "brightpath-scanner", "brightpath-authz")
EVENTS = ("login_failure", "scanner_path", "api_forbidden")


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def config(path):
    parser = configparser.RawConfigParser()
    with path.open() as stream:
        parser.read_file(stream)
    return parser


def patterns():
    return {
        jail: re.compile(config(HERE / "filter.d" / f"{jail}.conf").get("Definition", "failregex").replace("<HOST>", r"(?P<host>[0-9a-fA-F:.]+)"))
        for jail in JAILS
    }


def matches(line, expressions):
    if line is None:
        return []
    # Emulate only timestamp removal; native fail2ban date parsing remains NOT RUN.
    payload = re.sub(r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", "", line)
    result = []
    for jail, expression in expressions.items():
        match = expression.fullmatch(payload)
        if match:
            ipaddress.ip_address(match["host"])
            result.append(jail)
    return result


def window_model(jail, times, source, settings, expressions, ignore=()):
    """Model maxretry/findtime/bantime; not a substitute for a real daemon test."""
    event = EVENTS[JAILS.index(jail)]
    samples, alerts, quiet_until = [], [], None
    networks = [ipaddress.ip_network(value) for value in settings.get(jail, "ignoreip").split()] + list(ignore)
    for second in times:
        timestamp = dt.datetime.fromtimestamp(second, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        line = f"{timestamp} bp_intrusion event={event} source={source}"
        if jail not in matches(line, expressions) or any(ipaddress.ip_address(source) in net for net in networks):
            continue
        if quiet_until is not None and second < quiet_until:
            continue
        samples = [t for t in samples if second - t <= settings.getint(jail, "findtime")]
        samples.append(second)
        if len(samples) >= settings.getint(jail, "maxretry"):
            alerts.append(second)
            quiet_until = second + settings.getint(jail, "bantime")
            samples = []
    return alerts


def main():
    settings = config(HERE / "jail.d/brightpath.conf")
    check(settings.sections() == list(JAILS), "unexpected jail inventory")
    check(settings.defaults() == {}, "must not change other host jails through DEFAULT")
    for section in JAILS:
        check(not settings.getboolean(section, "enabled"), f"{section} must stay OFF")
    for jail in JAILS:
        check(settings.get(jail, "action") == f"brightpath-observe[name={jail}]", "must not inherit a blocking action")
        check(settings.get(jail, "logtimezone") == "UTC", "must not use the host timezone")
        check(settings.get(jail, "usedns") == "no", "DNS attribution must be disabled")
        check(settings.get(jail, "backend") == "polling", "must consume the projection file")
    action = config(HERE / "action.d/brightpath-observe.conf")
    for key in ("actionstart", "actionstop", "actioncheck"):
        check(action.get("Definition", key) == "", f"{key} must be inert")
    for key, priority, event in (("actionban", "warning", "threshold_exceeded"), ("actionunban", "notice", "observation_window_closed")):
        check(action.get("Definition", key) == f'/usr/bin/logger -p authpriv.{priority} -t brightpath-intrusion -- "event={event} jail=<name> source=<ip> enforcement=none"', "action must only log fixed fields")
    print("PASS safety: all 3 jails OFF; action only logs enforcement=none")

    expressions = patterns()
    cases = json.loads((HERE / "fixtures.json").read_text())
    check(len(cases) >= 37, "fixture corpus shrank")
    positives = negatives = 0
    for case in cases:
        line = case["log"] if isinstance(case["log"], str) else json.dumps(case["log"])
        peers = [ipaddress.ip_network(value) for value in case["trusted_peers"]]
        projected = normalize(line, case["mode"], peers)
        event = case["expected_event"]
        if event:
            positives += 1
            check(projected == f"2026-12-07T12:00:00Z bp_intrusion event={event} source={case['expected_source']}", f"{case['case']}: wrong projection")
        else:
            negatives += 1
            check(projected is None, f"{case['case']}: false positive")
        expected = [JAILS[EVENTS.index(event)]] if event in EVENTS else []
        actual = matches(projected, expressions)
        check(actual == expected, f"{case['case']}: expected {expected}, got {actual}")
        print(f"CASE {case['case']}: projection={event or 'none'} jails={','.join(actual) or 'none'}")
    check(normalize("x" * (MAX_LINE + 1)) is None, "oversized input accepted")
    print(f"PASS fixtures: {len(cases)} cases; {positives} projected; {negatives} ignored")
    print("PASS attribution: backend authz_denied stays unattributed; no host jail matches")

    for jail in JAILS:
        retries = settings.getint(jail, "maxretry")
        span, quiet = settings.getint(jail, "findtime"), settings.getint(jail, "bantime")
        check(window_model(jail, range(retries - 1), "198.51.100.23", settings, expressions) == [], f"{jail}: early threshold")
        check(window_model(jail, range(retries), "198.51.100.23", settings, expressions) == [retries - 1], f"{jail}: threshold not reached")
        check(window_model(jail, (n * (span + 1) for n in range(retries)), "198.51.100.23", settings, expressions) == [], f"{jail}: stale failures counted")
        times = list(range(retries)) + [retries] + list(range(retries - 1 + quiet, retries - 1 + quiet + retries))
        check(window_model(jail, times, "198.51.100.23", settings, expressions) == [retries - 1, quiet + 2 * (retries - 1)], f"{jail}: suppression/rearm wrong")
        check(window_model(jail, range(retries), "127.0.0.1", settings, expressions) == [], "loopback allowlist failed")
        school = [ipaddress.ip_network("198.51.100.0/24")]
        check(window_model(jail, range(retries), "198.51.100.23", settings, expressions, school) == [], "school allowlist failed")
        print(f"PASS window model: {jail} maxretry={retries} findtime={span}s suppression={quiet}s; boundary/expiry/rearm/allowlist")
    print("PASS shared-NAT safety: school allowlist suppresses alerts; no action blocks any device")

    for file in (ROOT / "deploy/selfhost/Caddyfile", ROOT / "deploy/selfhost/staging/Caddyfile.staging"):
        source = file.read_text()
        check("wrap json" in source and "output stdout" in source, "Caddy source format drift")
        check('request>uri regexp "\\?.*" ""' in source, "Caddy query redaction drift")
    backend = (ROOT / "backend/src/auth/authz-denial-log.helper.ts").read_text()
    check("event: 'authz_denied'" in backend and "request_id: denialRequestId(req)" in backend, "backend source format drift")
    print("PASS source contracts: Caddy JSON/stdout/query redaction and backend authz_denied emitter")

    # Exercise the real stdin entry and reject a dangerous incomplete trust setup.
    sample = json.dumps(cases[0]["log"]) + "\n"
    result = subprocess.run([sys.executable, str(HERE / "normalize.py"), "--source", "peer"], input=sample, text=True, capture_output=True)
    check(result.returncode == 0 and "event=login_failure" in result.stdout, "streaming CLI failed")
    check(result.stderr.strip() == "intrusion-normalize matched=1 ignored=0", "stream counters wrong")
    refusal = subprocess.run([sys.executable, str(HERE / "normalize.py"), "--source", "cloudflare"], input=sample, text=True, capture_output=True)
    check(refusal.returncode == 2 and "cloudflare mode requires explicit trusted tunnel peers" in refusal.stderr, "unsafe cloudflare CLI admitted")
    print("PASS CLI: stdin projection and missing trusted-peer refusal")
    if shutil.which("fail2ban-regex") is None:
        print("NOT RUN native fail2ban-regex: executable not installed; Python regex expansion used")
    else:
        print("NOT RUN native fail2ban-regex: use the host rehearsal in README.md")
    print("PASS T16 offline proof (stdlib parser/regex checks and window model only)")


if __name__ == "__main__":
    try:
        main()
    except (AssertionError, ValueError, configparser.Error) as error:
        print(f"FAIL T16 offline proof: {error}", file=sys.stderr)
        sys.exit(1)
