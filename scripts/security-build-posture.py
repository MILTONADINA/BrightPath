#!/usr/bin/env python3
"""Repository-only Start-now 12/13/23 proof; never queries a cloud account.

INV-SEC-084/087, INV-VERIFY-050. Compose is rendered without interpolation or
resolution of env_file; no stack is started and no application env is admitted.
"""
from __future__ import annotations

import argparse
import copy
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
SELFHOST = ROOT / "deploy/selfhost"


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise ImportError(f"cannot load proof helper: {path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


verification = load("verification", ROOT / "scripts/test-verification-workflow-guards.py")


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def run(command, **kwargs):
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, timeout=90, **kwargs)
    require(result.returncode == 0, f"{command[0]} exited {result.returncode}: {result.stderr.strip()}")
    return result.stdout


def parse_workflow_batch(sources):
    # Keep the canonical duplicate-key/alias-rejecting AST conversion, but pay
    # the Ruby startup cost once, not twice per workflow on a loaded CI host.
    definitions, marker, _ = verification.RUBY_YAML_AST.partition(
        "stream = Psych.parse_stream(STDIN.read)"
    )
    require(marker, "canonical workflow parser entrypoint changed")
    script = definitions + """
values = JSON.parse(STDIN.read).map do |source|
  stream = Psych.parse_stream(source)
  raise "expected exactly one YAML document" unless stream.children.length == 1
  convert(stream.children.first)
end
puts JSON.generate(values)
"""
    values = json.loads(run(["ruby", "-e", script], input=json.dumps(sources)))
    require(len(values) == len(sources) and all(isinstance(value, dict) for value in values),
            "workflow parser returned an incomplete or malformed corpus")
    return values


def workflow_proof():
    supply = load("supply", ROOT / ".github/scripts/test-workflow-supply-chain.py")
    paths = sorted((ROOT / ".github/workflows").glob("*.y*ml"))
    require(len(paths) >= 28, "workflow corpus below 28-file floor")
    sources = [path.read_text() for path in paths]
    parsed = parse_workflow_batch(sources)
    workflows = {}
    for path, source, workflow in zip(paths, sources, parsed):
        problems = supply.pin_errors(path.name, source, workflow)
        problems += supply.permission_errors(path.name, workflow)
        require(not problems,
                f"{path.name}: supply-chain policy failed")
        workflows[str(path.relative_to(ROOT))] = workflow
    # Exercise the actual runner classifier, including every local reusable callee.
    script = """
import { privilegedRunnerProblems } from './scripts/privileged-runner-rule.mjs';
let input = '';
for await (const chunk of process.stdin) input += chunk;
const workflows = new Map(Object.entries(JSON.parse(input)));
const errors = [...workflows].flatMap(([path, value]) => privilegedRunnerProblems(path, value, workflows));
if (errors.length) { console.error(errors.join('\\n')); process.exit(1); }
console.log(`PASS: runner corpus (${workflows.size} workflows; no privileged job on shared runners)`);
"""
    print(run(["node", "--input-type=module", "-e", script], input=json.dumps(workflows)).strip())
    # Actual shipped verifier JS, with deterministic API doubles; zero remote writes.
    branch = load("branch", ROOT / "scripts/test-branch-graph-recurrence.py")
    source = branch.verifier_script()
    good = branch.valid_governance_scenario()
    outcome, error = branch.run_branch_protection_script(source, good)
    require(error is None and not outcome["failed"], f"baseline governance fixture failed: {error or outcome}")
    cases = []
    fork = copy.deepcopy(good)
    fork["repository"]["allow_forking"] = True
    cases.append(("forking enabled", fork, "Private-repository forking must be disabled"))
    for field in good["forkPolicy"]:
        bad = copy.deepcopy(good)
        bad["forkPolicy"][field] = True
        cases.append((field, bad, "Private-fork Actions policy must disable"))
    unavailable = copy.deepcopy(good)
    unavailable["forkPolicyError"] = {"status": 403, "message": "fixture policy unreadable"}
    cases.append(("fork policy unreadable", unavailable, "Could not verify private-fork Actions policy"))
    # The verifier owns these governance credentials, not the deployment secrets.
    # Production-credential absence on shared runners is proven by the runner
    # classifier above; account-level credential inventory remains owner work.
    for secret in ("BRANCH_GOVERNANCE_TOKEN", "PR_SPEC_APP_PRIVATE_KEY"):
        bad = copy.deepcopy(good)
        bad["repositorySecrets"] = {"total_count": 1, "secrets": [{"name": secret}]}
        cases.append((f"repository credential {secret}", bad, f"{secret} must not exist as a repository Actions secret"))
    for label, scenario, expected in cases:
        outcome, error = branch.run_branch_protection_script(source, scenario)
        require(error is None and any(expected in message for message in outcome["failed"]),
                f"hostile governance accepted: {label}: {error}")
        print(f"PASS: shipped governance verifier denies {label}")
    print(f"PASS: workflow posture ({len(paths)} workflows; {len(cases)} governance denials; cloud settings NOT verified)")


def compose_model(overlay=None):
    command = ["docker", "compose", "--env-file", "/dev/null", "-f", str(SELFHOST / "docker-compose.yml")]
    if overlay:
        command += ["-f", str(SELFHOST / overlay)]
    command += ["--profile", "*", "config", "--no-interpolate", "--no-env-resolution", "--format", "json"]
    # HOME is needed only to locate the installed Compose CLI plugin.
    return json.loads(run(command, env={"PATH": os.environ["PATH"], "HOME": os.environ["HOME"]}))


def network_problems(model, local=False):
    errors = []
    services = model.get("services", {})
    required = {"db", "auth", "rest", "storage", "backend", "api-gw", "caddy", "provider-edge", "cloudflared", "functions", "functions-loopback", "functions-warm"}
    if not required.issubset(services):
        return ["network corpus missing a required service"]
    for name, service in services.items():
        allowed = {"caddy": 18443, "mailpit": 8025} if local else {}
        for port in service.get("ports", []):
            if (port.get("host_ip") != "127.0.0.1" or name not in allowed
                    or port.get("target") != allowed.get(name) or port.get("protocol", "tcp") != "tcp"):
                errors.append(f"{name}: forbidden published port")
        mode = service.get("network_mode")
        if mode and not (name == "functions" and mode == "service:functions-loopback"):
            errors.append(f"{name}: forbidden network mode")
        if service.get("privileged") or any("docker.sock" in str(v) for v in service.get("volumes", [])):
            errors.append(f"{name}: privileged service or Docker socket")
    networks = model.get("networks", {})
    for name in ("data", "functions"):
        if networks.get(name, {}).get("internal") is not True:
            errors.append(f"{name}: network is not internal")
    db_networks = set(services["db"].get("networks", {}))
    if db_networks != {"data"}:
        errors.append("db: must join only data")
    for name in ("caddy", "cloudflared", "functions-loopback", "provider-edge"):
        if db_networks.intersection(services[name].get("networks", {})):
            errors.append(f"{name}: shares database network")
    if services["rest"].get("environment", {}).get("PGRST_ADMIN_SERVER_HOST") not in ("localhost", "127.0.0.1"):
        errors.append("rest: administration not loopback")
    edge = services["provider-edge"]
    if (edge.get("environment", {}).get("PROVIDER_UPSTREAM") != "http://api-gw:8000"
            or not edge.get("read_only") or "ALL" not in edge.get("cap_drop", [])):
        errors.append("provider-edge: fixed private upstream/read-only/dropped capabilities required")
    if not any(v.get("type") == "volume" and v.get("target") == "/state"
               and v.get("source") == "provider-edge-budgets" for v in edge.get("volumes", [])):
        errors.append("provider-edge: durable budget volume required")
    return errors


def proxy_problems(envoys, caddies):
    errors = []
    for name, model in envoys.items():
        socket = model.get("admin", {}).get("address", {}).get("socket_address", {})
        if socket.get("address") != "127.0.0.1":
            errors.append(f"{name}: Envoy administration not loopback")
    def upstreams(value):
        if isinstance(value, list):
            return [item for child in value for item in upstreams(child)]
        if isinstance(value, dict):
            direct = [item.get("dial") for item in value.get("upstreams", [])] if value.get("handler") == "reverse_proxy" else []
            return direct + [item for child in value.values() for item in upstreams(child)]
        return []

    for name, model in caddies.items():
        if model.get("admin", {}).get("disabled") is not True:
            errors.append(f"{name}: Caddy administration not disabled")
        # SEC-060 splits public Auth into separate read/write/storage routes.
        # Repeated uses of a reviewed destination are not a new destination;
        # INV-SEC-241 adds the private public-Auth guard; all three are mandatory.
        if sorted(set(upstreams(model))) != ["api-gw:8000", "backend:3000", "provider-edge:8081"]:
            errors.append(f"{name}: unreviewed proxy upstream")
    return errors


def network_proof(selftest=False):
    models = [("base", compose_model(), False),
              ("staging", compose_model("docker-compose.staging.yml"), True),
              ("practice", compose_model("docker-compose.practice-release.yml"), False)]
    envoys = {name: verification.parse_workflow_yaml((SELFHOST / name).read_text()) for name in
              ("volumes/api/envoy/envoy.yaml", "volumes/functions/loopback-envoy.yaml")}
    caddies = {name: json.loads(run([
        "docker", "run", "--name", f"bp-job-proxy-adapt-{os.getpid()}-{index}",
        "--pull=never", "--rm", "--network", "none",
        "-v", f"{SELFHOST / name}:/etc/caddy/Caddyfile:ro",
        "caddy:2.10.2-alpine@sha256:4c6e91c6ed0e2fa03efd5b44747b625fec79bc9cd06ac5235a779726618e530d",
        "caddy", "adapt", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile",
    ])) for index, name in enumerate(("Caddyfile", "staging/Caddyfile.staging"))}
    for name, model, local in models:
        require(not network_problems(model, local), f"{name}: {network_problems(model, local)}")
    require(not proxy_problems(envoys, caddies), str(proxy_problems(envoys, caddies)))
    if selftest:
        mutations = []
        base = models[0][1]
        for name in ("db", "rest", "api-gw", "functions-loopback", "provider-edge"):
            bad = copy.deepcopy(base)
            bad["services"][name]["ports"] = [{"host_ip": "127.0.0.1", "target": 5432}]
            mutations.append((f"published {name}", network_problems(bad)))
        for ip in ("0.0.0.0", "::", ""):
            bad = copy.deepcopy(models[1][1])
            bad["services"]["caddy"]["ports"][0]["host_ip"] = ip
            mutations.append((f"staging bind {ip!r}", network_problems(bad, True)))
        for field, value in (("network_mode", "host"), ("privileged", True),
                             ("volumes", [{"source": "/var/run/docker.sock", "target": "/socket"}])):
            bad = copy.deepcopy(base)
            bad["services"]["db"][field] = value
            mutations.append((field, network_problems(bad)))
        bad = copy.deepcopy(base)
        bad["networks"]["data"]["internal"] = False
        mutations.append(("data egress", network_problems(bad)))
        bad = copy.deepcopy(base)
        bad["services"]["caddy"]["networks"]["data"] = {}
        mutations.append(("edge on data", network_problems(bad)))
        bad = copy.deepcopy(base)
        bad["services"]["provider-edge"]["networks"]["data"] = {}
        mutations.append(("provider guard on data", network_problems(bad)))
        bad = copy.deepcopy(base)
        bad["services"]["provider-edge"]["volumes"] = []
        mutations.append(("volatile provider budgets", network_problems(bad)))
        bad = copy.deepcopy(base)
        bad["services"]["provider-edge"]["environment"]["PROVIDER_UPSTREAM"] = "http://unreviewed.example"
        mutations.append(("unreviewed provider guard transport", network_problems(bad)))
        bad = copy.deepcopy(base)
        bad["services"]["rest"]["environment"]["PGRST_ADMIN_SERVER_HOST"] = "0.0.0.0"
        mutations.append(("PostgREST admin", network_problems(bad)))
        for name in envoys:
            bad = copy.deepcopy(envoys)
            bad[name]["admin"]["address"]["socket_address"]["address"] = "0.0.0.0"
            mutations.append((name, proxy_problems(bad, caddies)))
        for name in caddies:
            bad = copy.deepcopy(caddies)
            bad[name]["admin"]["disabled"] = False
            mutations.append((f"{name} admin enabled", proxy_problems(envoys, bad)))
            bad = caddies | {name: json.loads(json.dumps(caddies[name]).replace("api-gw:8000", "api-gw:9901"))}
            require(bad != caddies, f"mutation did not apply: {name}")
            mutations.append((f"{name} admin upstream", proxy_problems(envoys, bad)))
            for upstream in ("unreviewed.example:443", "api-gw:8000"):
                bad = caddies | {name: json.loads(json.dumps(caddies[name]).replace("backend:3000", upstream))}
                require(bad != caddies, f"mutation did not apply: {name} {upstream}")
                mutations.append((f"{name} replaced backend with {upstream}", proxy_problems(envoys, bad)))
        mutations.append(("empty corpus", network_problems({})))
        for label, errors in mutations:
            require(errors, f"network guard accepted mutant: {label}")
        # Regression wiring is part of the proof, not an optional manual recipe.
        regression = (SELFHOST / "tests/regression.sh").read_text()
        require('test_network_posture' in regression, "regression.sh does not dispatch network posture proof")
        print(f"PASS: network hostile fixtures ({len(mutations)} rejected)")
    print("PASS: network posture (3 effective Compose models; 2 Envoy admins loopback; 2 Caddy admins disabled; repository-only)")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workflows", action="store_true")
    parser.add_argument("--network", action="store_true")
    parser.add_argument("--selftest", action="store_true")
    args = parser.parse_args()
    require(args.workflows or args.network, "select --workflows or --network")
    if args.workflows:
        workflow_proof()
    if args.network:
        network_proof(args.selftest)


if __name__ == "__main__":
    try:
        main()
    except (AssertionError, OSError, ValueError, subprocess.TimeoutExpired) as error:
        print(f"FAIL: security-build posture: {error}", file=sys.stderr)
        raise SystemExit(1)
