#!/usr/bin/env python3
"""INV-SEC-084: every workflow action is immutable and every token is scoped.

Fails when any `.github/workflows/*.yml`
  * references a non-local action or reusable workflow by anything other than a
    full 40-hex commit SHA (a tag or branch can be moved upstream), or a docker
    action by anything other than an `@sha256:` digest;
  * pins a SHA without a trailing `# <version>` comment (Dependabot needs it to
    bump the pin and reviewers need it to read the version);
  * declares no top-level `permissions:` mapping, so the GITHUB_TOKEN scope would
    fall back to a repository setting that nothing in the repository enforces;
  * grants `write-all` at any level.

The parser is Ruby's Psych (as in scripts/test-verification-workflow-guards.py),
so no third-party Python package is needed. Built-in canaries prove each rule
rejects its hostile shape before the real tree is judged.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / ".github" / "workflows"
SHA_REF = re.compile(r"[0-9a-f]{40}")
DOCKER_DIGEST = re.compile(r"docker://[^@\s]+@sha256:[0-9a-f]{64}")
USES_LINE = re.compile(r"^\s*(?:-\s+)?uses:\s*(['\"]?)([^\s'\"#]+)\1\s*(#.*)?$")

RUBY_YAML_TO_JSON = (
    "require 'yaml'; require 'json'; "
    "puts JSON.generate(YAML.safe_load(STDIN.read, aliases: true))"
)


def parse(source: str) -> dict:
    result = subprocess.run(
        ["ruby", "-e", RUBY_YAML_TO_JSON], input=source, capture_output=True, text=True
    )
    if result.returncode != 0:
        raise ValueError(result.stderr.strip() or "Ruby YAML parser failed")
    parsed = json.loads(result.stdout)
    if not isinstance(parsed, dict):
        raise ValueError("workflow root is not a mapping")
    return parsed


def collect_uses(workflow: dict) -> list[str]:
    refs: list[str] = []
    jobs = workflow.get("jobs")
    for job in (jobs.values() if isinstance(jobs, dict) else []):
        if not isinstance(job, dict):
            continue
        if isinstance(job.get("uses"), str):
            refs.append(job["uses"])
        for step in job.get("steps") or []:
            if isinstance(step, dict) and isinstance(step.get("uses"), str):
                refs.append(step["uses"])
    return refs


def pin_errors(name: str, source: str, workflow: dict) -> list[str]:
    errors: list[str] = []
    for ref in collect_uses(workflow):
        if ref.startswith("./"):
            continue
        if ref.startswith("docker://"):
            if not DOCKER_DIGEST.fullmatch(ref):
                errors.append(f"{name}: docker action not digest-pinned: {ref}")
            continue
        _, sep, version = ref.rpartition("@")
        if sep and SHA_REF.fullmatch(version):
            continue
        errors.append(f"{name}: action not pinned to a full commit SHA: {ref}")
    for number, line in enumerate(source.splitlines(), 1):
        match = USES_LINE.match(line)
        if not match:
            continue
        ref, comment = match.group(2), match.group(3)
        _, sep, version = ref.rpartition("@")
        if sep and SHA_REF.fullmatch(version) and not (comment and comment[1:].strip()):
            errors.append(f"{name}:{number}: SHA pin has no '# <version>' comment: {ref}")
    return errors


def permission_errors(name: str, workflow: dict) -> list[str]:
    errors: list[str] = []
    top = workflow.get("permissions")
    if not isinstance(top, dict):
        errors.append(f"{name}: no top-level permissions mapping (got {json.dumps(top)})")
    jobs = workflow.get("jobs")
    for job_id, job in (jobs.items() if isinstance(jobs, dict) else []):
        if isinstance(job, dict) and job.get("permissions") == "write-all":
            errors.append(f"{name}: job {job_id} grants write-all")
    return errors


def workflow_errors(name: str, source: str) -> list[str]:
    try:
        workflow = parse(source)
    except (ValueError, json.JSONDecodeError) as error:
        return [f"{name}: unparseable workflow: {error}"]
    return pin_errors(name, source, workflow) + permission_errors(name, workflow)


CANARY_SHA = "0" * 40
CANARY_BASE = (
    "name: canary\non: push\npermissions:\n  contents: read\njobs:\n  a:\n"
    "    runs-on: ubuntu-latest\n    steps:\n"
)
CANARIES = {
    "floating tag": CANARY_BASE + "      - uses: owner/action@v3\n",
    "floating branch": CANARY_BASE + "      - uses: owner/action@main\n",
    "short SHA": CANARY_BASE + "      - uses: owner/action@abc1234 # v1\n",
    "quoted floating tag": CANARY_BASE + "      - uses: 'owner/action@v3'\n",
    "SHA without version comment": CANARY_BASE + f"      - uses: owner/action@{CANARY_SHA}\n",
    "mutable docker tag": CANARY_BASE + "      - uses: docker://alpine:3\n",
    "floating reusable workflow": (
        "name: canary\non: push\npermissions:\n  contents: read\njobs:\n"
        "  a:\n    uses: owner/repo/.github/workflows/x.yml@main\n"
    ),
    "missing top-level permissions": (
        "name: canary\non: push\njobs:\n  a:\n    runs-on: ubuntu-latest\n"
        f"    steps:\n      - uses: owner/action@{CANARY_SHA} # v1\n"
    ),
    "write-all top-level permissions": CANARY_BASE.replace(
        "permissions:\n  contents: read\n", "permissions: write-all\n"
    ) + f"      - uses: owner/action@{CANARY_SHA} # v1\n",
    "write-all job permissions": CANARY_BASE.replace(
        "    runs-on:", "    permissions: write-all\n    runs-on:"
    ) + f"      - uses: owner/action@{CANARY_SHA} # v1\n",
}
CANARY_SAFE = (
    CANARY_BASE
    + f"      - uses: owner/action@{CANARY_SHA} # v1.2.3\n"
    + "      - uses: ./.github/actions/local\n"
    + "      - uses: docker://alpine@sha256:" + "a" * 64 + "\n"
)
GOVERNANCE_FLOATING_REFS = (
    "actions/checkout@v4", "pnpm/action-setup@v6", "actions/setup-node@v7"
)


def main() -> int:
    failures: list[str] = []
    # INV-SEC-084: the governance workflow must not retain its former exemptions.
    for ref in GOVERNANCE_FLOATING_REFS:
        source = CANARY_BASE + f"      - uses: {ref}\n"
        if not workflow_errors("gate-integrity.yml", source):
            failures.append(f"governance floating-reference canary accepted: {ref}")
    for label, source in CANARIES.items():
        if not workflow_errors("canary.yml", source):
            failures.append(f"canary accepted: {label}")
    if workflow_errors("canary.yml", CANARY_SAFE):
        failures.append(f"safe canary rejected: {workflow_errors('canary.yml', CANARY_SAFE)}")

    files = sorted(WORKFLOWS.glob("*.yml")) + sorted(WORKFLOWS.glob("*.yaml"))
    if not files:
        failures.append("no workflows found")
    for path in files:
        source = path.read_text(encoding="utf-8")
        failures.extend(workflow_errors(path.name, source))

    if failures:
        for failure in failures:
            print(f"FAIL: {failure}")
        print(f"FAIL: workflow supply-chain contract ({len(failures)} violations)")
        return 1
    print(
        f"PASS: workflow supply-chain contract ({len(files)} workflows, "
        f"{len(CANARIES) + len(GOVERNANCE_FLOATING_REFS)} hostile canaries rejected)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
