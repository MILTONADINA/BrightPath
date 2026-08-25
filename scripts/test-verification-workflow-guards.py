#!/usr/bin/env python3
"""Behavioral guards for CI commands, protection rules, and path wiring.

Usage:
    python3 scripts/test-verification-workflow-guards.py
    python3 scripts/test-verification-workflow-guards.py --selftest
"""

from __future__ import annotations

import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile


REPO_ROOT = Path(__file__).resolve().parents[1]
failures: list[str] = []
scanned_files: set[str] = set()
ci_comprehensive_scenarios = 0


def read(relative_path: str) -> str:
    path = REPO_ROOT / relative_path
    if not path.is_file():
        failures.append(f"{relative_path}: file is missing")
        return ""
    scanned_files.add(relative_path)
    return path.read_text(encoding="utf-8")


def indented_block(text: str, marker: str, indent: int) -> str:
    lines = text.splitlines()
    try:
        start = lines.index(marker)
    except ValueError:
        return ""

    block = [lines[start]]
    for line in lines[start + 1 :]:
        if line.strip() and len(line) - len(line.lstrip()) <= indent:
            break
        block.append(line)
    return "\n".join(block)


def run_script(step: str) -> str:
    lines = step.splitlines()
    for start, line in enumerate(lines):
        match = re.match(r"^(\s*)run:\s*(.*?)\s*$", line)
        if not match:
            continue
        run_indent = len(match.group(1))
        value = match.group(2)
        if value not in ("|", "|-", "|+", ">", ">-", ">+"):
            if (
                len(value) >= 2
                and value[0] == value[-1]
                and value[0] in ("'", '"')
            ):
                return value[1:-1]
            return value

        body: list[str] = []
        body_indent: int | None = None
        for body_line in lines[start + 1 :]:
            current_indent = len(body_line) - len(body_line.lstrip())
            if body_line.strip() and current_indent <= run_indent:
                break
            if body_line.strip() and body_indent is None:
                body_indent = current_indent
            body.append(
                ""
                if body_indent is None
                else body_line[body_indent:]
            )
        return "\n".join(body)
    return ""


def literal_block(block: str, key: str) -> str:
    """Extract a YAML literal block without pretending to be a YAML parser."""
    lines = block.splitlines()
    for start, line in enumerate(lines):
        match = re.match(rf"^(\s*){re.escape(key)}:\s*(.*?)\s*$", line)
        if not match:
            continue
        key_indent = len(match.group(1))
        value = match.group(2)
        if value not in ("|", "|-", "|+", ">", ">-", ">+"):
            return value.strip("'\"")

        body: list[str] = []
        body_indent: int | None = None
        for body_line in lines[start + 1 :]:
            current_indent = len(body_line) - len(body_line.lstrip())
            if body_line.strip() and current_indent <= key_indent:
                break
            if body_line.strip() and body_indent is None:
                body_indent = current_indent
            body.append(
                "" if body_indent is None else body_line[body_indent:]
            )
        return "\n".join(body)
    return ""


def executable(path: Path, body: str) -> None:
    path.write_text(body, encoding="utf-8")
    path.chmod(0o755)


def run_with_fake(
    script: str,
    command: str,
    fake_body: str,
    *,
    cwd: Path,
) -> subprocess.CompletedProcess[str]:
    with tempfile.TemporaryDirectory(prefix="brightpath-verification-fake-") as temp:
        fake_bin = Path(temp) / "bin"
        fake_bin.mkdir()
        executable(fake_bin / command, fake_body)
        return subprocess.run(
            ["/bin/bash", "-c", script],
            cwd=cwd,
            env=os.environ | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
            capture_output=True,
            text=True,
        )


def require_trigger_paths(
    workflow_name: str,
    workflow: str,
    required_by_event: dict[str, tuple[str, ...]],
) -> None:
    for event, required_paths in required_by_event.items():
        trigger = indented_block(workflow, f"  {event}:", 2)
        if not trigger:
            failures.append(f"{workflow_name}: {event} trigger is missing")
            continue
        for required_path in required_paths:
            if f"- '{required_path}'" not in trigger:
                failures.append(
                    f"{workflow_name}: {event} does not cover {required_path}"
                )


EXPECTED_BRANCH_CHECKS = (
    "Local gates (mirror of scripts/ci-local-gates.sh)",
    "Edge functions (Deno)",
    "OpenAPI spec freshness",
    "God-file line limits",
    "No unbounded Prisma queries",
    "sast-semgrep",
    "Secret & Credential Scanning",
    "Enforcement machinery",
    "Build & Test Backend",
    "workflow-guards",
)


def protected_rules(checks: tuple[str, ...] | None) -> list[dict[str, object]]:
    rules: list[dict[str, object]] = [
        {
            "type": "pull_request",
            "parameters": {"required_approving_review_count": 1},
        },
        {"type": "non_fast_forward"},
        {"type": "deletion"},
    ]
    if checks is not None:
        rules.append(
            {
                "type": "required_status_checks",
                "parameters": {
                    "required_status_checks": [
                        {"context": context} for context in checks
                    ]
                },
            }
        )
    return rules


def classic_protection(
    contexts: tuple[str, ...], checks: tuple[str, ...] = ()
) -> dict[str, object]:
    return {
        "required_status_checks": {
            "contexts": list(contexts),
            "checks": [{"context": context} for context in checks],
        },
        "required_pull_request_reviews": {
            "required_approving_review_count": 1
        },
        "allow_force_pushes": {"enabled": False},
        "allow_deletions": {"enabled": False},
    }


def run_branch_protection_script(
    script: str, scenario: dict[str, object]
) -> tuple[dict[str, object] | None, str | None]:
    """Run the shipped actions/github-script body against deterministic APIs."""
    harness = f"""
const scenario = {json.dumps(scenario)};
const outcome = {{ failed: [], info: [], warnings: [], issues: [], classicCalls: 0 }};
const context = {{ repo: {{ owner: 'brightpath', repo: 'brightpath' }} }};
const core = {{
  setFailed: (message) => outcome.failed.push(String(message)),
  info: (message) => outcome.info.push(String(message)),
  warning: (message) => outcome.warnings.push(String(message)),
}};
const github = {{
  request: async () => {{
    if (scenario.rulesError) {{
      const error = new Error(scenario.rulesError.message);
      error.status = scenario.rulesError.status;
      throw error;
    }}
    return {{ data: scenario.rules }};
  }},
  rest: {{
    repos: {{
      getBranchProtection: async () => {{
        outcome.classicCalls += 1;
        if (scenario.classicStatus !== 200) {{
          const error = new Error('classic fixture response');
          error.status = scenario.classicStatus;
          throw error;
        }}
        return {{ data: scenario.classicProtection }};
      }},
    }},
    issues: {{
      create: async (issue) => {{ outcome.issues.push(issue); return {{ data: issue }}; }},
    }},
  }},
}};

(async () => {{
  await (async () => {{
{script}
  }})();
  process.stdout.write(JSON.stringify(outcome));
}})().catch((error) => {{
  console.error(error && error.stack ? error.stack : String(error));
  process.exit(1);
}});
"""
    with tempfile.TemporaryDirectory(
        prefix="brightpath-branch-protection-guard-"
    ) as temp:
        harness_path = Path(temp) / "harness.js"
        harness_path.write_text(harness, encoding="utf-8")
        result = subprocess.run(
            ["node", str(harness_path)],
            cwd=REPO_ROOT,
            env=os.environ
            | {
                "HAS_ADMIN_TOKEN": (
                    "true" if scenario.get("hasAdminToken") else "false"
                )
            },
            capture_output=True,
            text=True,
        )
    if result.returncode != 0:
        return None, (
            f"github-script harness exited {result.returncode}: "
            f"{result.stderr.strip() or result.stdout.strip()}"
        )
    try:
        outcome = json.loads(result.stdout)
    except json.JSONDecodeError as error:
        return None, f"github-script harness emitted invalid JSON: {error}"
    if not isinstance(outcome, dict):
        return None, "github-script harness did not emit an outcome object"
    return outcome, None


def check_branch_protection_workflow() -> None:
    workflow_name = "branch-protection-check.yml"
    workflow = read(f".github/workflows/{workflow_name}")
    permissions = indented_block(workflow, "permissions:", 0)
    allowed_permissions = {
        "actions",
        "attestations",
        "checks",
        "contents",
        "deployments",
        "discussions",
        "id-token",
        "issues",
        "models",
        "packages",
        "pages",
        "pull-requests",
        "security-events",
        "statuses",
    }
    declared_permissions = set(
        re.findall(r"^\s+([a-z-]+):", permissions, flags=re.MULTILINE)
    )
    invalid_permissions = sorted(declared_permissions - allowed_permissions)
    if invalid_permissions:
        failures.append(
            f"{workflow_name}: invalid workflow permissions: "
            f"{', '.join(invalid_permissions)}"
        )

    step = indented_block(
        workflow, "      - name: Verify main branch protection is real", 6
    )
    script = literal_block(step, "script")
    if not script:
        failures.append(f"{workflow_name}: github-script body is missing")
        return

    # INV-VERIFY-007 / INV-VERIFY-001 / INV-VERIFY-013: execute the actual
    # workflow body with a ruleset that has every non-status protection but no
    # required_status_checks rule. This is the exact presence-guard blind spot:
    # deleting a requirement MUST turn green to red, and all readable sources
    # contribute to one decision instead of special-casing either API.
    first = EXPECTED_BRANCH_CHECKS[:3]
    remaining = EXPECTED_BRANCH_CHECKS[3:]
    scenarios: tuple[
        tuple[str, dict[str, object], bool, str | None], ...
    ] = (
        (
            "ruleset with no required status checks",
            {
                "hasAdminToken": True,
                "rules": protected_rules(None),
                "classicStatus": 404,
            },
            True,
            "No rule requires these checks to merge to main",
        ),
        (
            "classic protection with no required status checks",
            {
                "hasAdminToken": True,
                "rules": protected_rules(None),
                "classicStatus": 200,
                "classicProtection": {
                    "required_pull_request_reviews": {
                        "required_approving_review_count": 1
                    },
                    "allow_force_pushes": {"enabled": False},
                    "allow_deletions": {"enabled": False},
                },
            },
            True,
            "No rule requires these checks to merge to main",
        ),
        (
            "ruleset and classic protection split the required contexts",
            {
                "hasAdminToken": True,
                "rules": protected_rules(first),
                "classicStatus": 200,
                "classicProtection": classic_protection(
                    remaining[:2], remaining[2:]
                ),
            },
            False,
            None,
        ),
        (
            "ruleset alone supplies every required context",
            {
                "hasAdminToken": False,
                "rules": protected_rules(EXPECTED_BRANCH_CHECKS),
                "classicStatus": 500,
            },
            False,
            None,
        ),
        (
            "classic protection alone supplies every required context",
            {
                "hasAdminToken": True,
                "rules": [],
                "classicStatus": 200,
                "classicProtection": classic_protection(
                    EXPECTED_BRANCH_CHECKS[:4], EXPECTED_BRANCH_CHECKS[4:]
                ),
            },
            False,
            None,
        ),
        (
            "multiple status-check rules collectively supply every context",
            {
                "hasAdminToken": False,
                "rules": (
                    protected_rules(first)
                    + [
                        {
                            "type": "required_status_checks",
                            "parameters": {
                                "required_status_checks": [
                                    {"context": context}
                                    for context in remaining
                                ]
                            },
                        }
                    ]
                ),
                "classicStatus": 500,
            },
            False,
            None,
        ),
    )

    for label, scenario, should_fail, required_message in scenarios:
        outcome, error = run_branch_protection_script(script, scenario)
        if error:
            failures.append(f"{workflow_name}: {label}: {error}")
            continue
        assert outcome is not None
        failed_messages = outcome.get("failed", [])
        did_fail = isinstance(failed_messages, list) and bool(failed_messages)
        if did_fail != should_fail:
            failures.append(
                f"{workflow_name}: {label} "
                f"{'passed' if not did_fail else 'failed'} unexpectedly"
            )
            continue
        joined_failures = " ".join(str(item) for item in failed_messages)
        if required_message and required_message not in joined_failures:
            failures.append(
                f"{workflow_name}: {label} failed for the wrong reason"
            )
        issues = outcome.get("issues", [])
        if should_fail and not issues:
            failures.append(
                f"{workflow_name}: {label} did not create the remediation issue"
            )
        if not should_fail and issues:
            failures.append(
                f"{workflow_name}: {label} created a false remediation issue"
            )
        if not should_fail and not outcome.get("info"):
            failures.append(
                f"{workflow_name}: {label} did not report verified protection"
            )

    # The no-admin scenario must not accidentally call the classic API, and it
    # must retain the explicit coverage warning instead of implying both
    # sources were read.
    no_admin_outcome, error = run_branch_protection_script(
        script,
        {
            "hasAdminToken": False,
            "rules": protected_rules(EXPECTED_BRANCH_CHECKS),
            "classicStatus": 500,
        },
    )
    if error:
        failures.append(f"{workflow_name}: no-admin coverage note: {error}")
    elif no_admin_outcome is not None:
        if no_admin_outcome.get("classicCalls") != 0:
            failures.append(
                f"{workflow_name}: classic API was called without an admin token"
            )
        if not no_admin_outcome.get("warnings"):
            failures.append(
                f"{workflow_name}: omitted classic coverage is not disclosed"
            )


def check_ts2304_guard() -> None:
    workflow = read(".github/workflows/ci-comprehensive.yml")
    typecheck_step = indented_block(
        workflow,
        "      - name: Run TypeScript type check",
        6,
    )
    typecheck_script = run_script(typecheck_step)
    if typecheck_script.strip() != "bash scripts/portal-typecheck-ratchet.sh":
        failures.append(
            "ci-comprehensive.yml: typecheck job must run the real portal ratchet"
        )
    step = indented_block(
        workflow,
        "      - name: Guard against TS2304 regressions (undefined identifiers)",
        6,
    )
    script = run_script(step)
    if not script:
        failures.append("ci-comprehensive.yml: TS2304 guard is missing")
        return
    for marker in ("PIPESTATUS[@]", "TSC_STATUS", "TEE_STATUS", "error TS2304"):
        if marker not in script:
            failures.append(
                f"ci-comprehensive.yml: TS2304 guard is missing {marker}"
            )
    if re.search(r"tee\s+tsc-build\.log\s*\|\|\s*true", script):
        failures.append("ci-comprehensive.yml: tsc status is masked after tee")

    cases = (
        (
            "compiler invocation failure",
            "#!/bin/sh\necho 'pnpm could not execute tsc' >&2\nexit 47\n",
            False,
        ),
        (
            "TS2304 diagnostic",
            "#!/bin/sh\necho \"src/a.ts(1,1): error TS2304: Cannot find name 'missing'.\"\nexit 2\n",
            False,
        ),
        (
            "reviewed non-TS2304 backlog",
            "#!/bin/sh\necho \"src/a.ts(1,1): error TS2322: Type 'x' is not assignable.\"\nexit 2\n",
            True,
        ),
    )
    for label, fake_body, should_pass in cases:
        with tempfile.TemporaryDirectory(
            prefix="brightpath-ts2304-guard-"
        ) as temp:
            # The workflow step invokes `pnpm exec tsc` (not `npx tsc`) so the
            # compiler resolves from apps/portal, its owning workspace. The
            # stub must shadow the command the step ACTUALLY runs, or all three
            # cases below execute the real toolchain and prove nothing.
            result = run_with_fake(
                script,
                "pnpm",
                fake_body,
                cwd=Path(temp),
            )
        if (result.returncode == 0) != should_pass:
            failures.append(
                "ci-comprehensive.yml: TS2304 guard mishandles "
                f"{label} (exit {result.returncode})"
            )

    with tempfile.TemporaryDirectory(prefix="brightpath-ts2304-tee-") as temp:
        fixture = Path(temp)
        fake_bin = fixture / "bin"
        fake_bin.mkdir()
        executable(
            fake_bin / "pnpm",
            "#!/bin/sh\necho \"src/a.ts(1,1): error TS2322: reviewed\"\nexit 2\n",
        )
        executable(fake_bin / "tee", "#!/bin/sh\ncat >/dev/null\nexit 71\n")
        result = subprocess.run(
            ["/bin/bash", "-c", script],
            cwd=fixture,
            env=os.environ | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
            capture_output=True,
            text=True,
        )
        if result.returncode == 0:
            failures.append(
                "ci-comprehensive.yml: failing diagnostic capture returns success"
            )


def check_portal_web_vitals_command() -> None:
    package = json.loads(read("apps/portal/package.json"))
    command = package.get("scripts", {}).get("test:web-vitals", "")
    required_files = (
        "src/tests/lib/web-vitals.test.ts",
        "src/tests/lib/web-vitals-reporting.test.ts",
    )
    if "vitest run" not in command or any(
        required_file not in command for required_file in required_files
    ):
        failures.append(
            "apps/portal/package.json: test:web-vitals must run the real Vitest suites"
        )
        return
    if "||" in command or "; true" in command:
        failures.append(
            "apps/portal/package.json: test:web-vitals masks test failures"
        )
        return

    result = run_with_fake(
        command,
        "vitest",
        "#!/bin/sh\nexit 61\n",
        cwd=REPO_ROOT / "apps/portal",
    )
    if result.returncode == 0:
        failures.append(
            "apps/portal/package.json: failing web-vitals tests return success"
        )


def check_trigger_contracts() -> None:
    shared_pnpm_inputs = ("package.json", "pnpm-workspace.yaml")
    require_trigger_paths(
        "marketing-ci.yml",
        read(".github/workflows/marketing-ci.yml"),
        {
            event: shared_pnpm_inputs + (".github/workflows/marketing-ci.yml",)
            for event in ("push", "pull_request")
        },
    )
    require_trigger_paths(
        "accessibility.yml",
        read(".github/workflows/accessibility.yml"),
        {
            event: shared_pnpm_inputs + (".github/workflows/accessibility.yml",)
            for event in ("push", "pull_request")
        },
    )
    require_trigger_paths(
        "e2e-tests.yml",
        read(".github/workflows/e2e-tests.yml"),
        {
            event: (".github/workflows/e2e-tests.yml",)
            for event in ("push", "pull_request")
        },
    )
    require_trigger_paths(
        "bundle-size.yml",
        read(".github/workflows/bundle-size.yml"),
        {
            event: shared_pnpm_inputs + (".github/workflows/bundle-size.yml",)
            for event in ("push", "pull_request")
        },
    )
    require_trigger_paths(
        "performance.yml",
        read(".github/workflows/performance.yml"),
        {
            event: ("pnpm-workspace.yaml", ".github/workflows/performance.yml")
            for event in ("push", "pull_request")
        },
    )


def check_bundle_workflow() -> None:
    workflow = read(".github/workflows/bundle-size.yml")
    for step_name, expected_command in (
        ("Build portal application", "pnpm --filter @brightpath/portal build"),
        ("Build marketing application", "pnpm --filter marketing build"),
    ):
        step = indented_block(workflow, f"      - name: {step_name}", 6)
        script = run_script(step)
        if expected_command not in script:
            failures.append(
                f"bundle-size.yml: {step_name} does not run {expected_command}"
            )
            continue
        if "continue-on-error:" in step or "||" in script:
            failures.append(f"bundle-size.yml: {step_name} masks build failures")
            continue
        result = run_with_fake(
            script,
            "pnpm",
            "#!/bin/sh\nexit 67\n",
            cwd=REPO_ROOT,
        )
        if result.returncode == 0:
            failures.append(
                f"bundle-size.yml: failing {step_name} command returns success"
            )

    size_step = indented_block(
        workflow, "      - name: Check bundle size limits", 6
    )
    size_script = run_script(size_step)
    for marker in (
        'check_bundle "Portal" apps/portal/dist',
        'check_bundle "Marketing" apps/marketing/.next/server apps/marketing/.next/static',
    ):
        if marker not in size_script:
            failures.append(f"bundle-size.yml: size gate is missing {marker}")
    if not size_script:
        return

    with tempfile.TemporaryDirectory(prefix="brightpath-bundle-guard-") as temp:
        fixture = Path(temp)
        portal_file = fixture / "apps/portal/dist/app.js"
        marketing_server = fixture / "apps/marketing/.next/server/app.js"
        marketing_static = fixture / "apps/marketing/.next/static/app.js"
        for path in (portal_file, marketing_server, marketing_static):
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"small")

        def run_size_gate() -> subprocess.CompletedProcess[str]:
            return subprocess.run(
                ["/bin/bash", "-c", size_script],
                cwd=fixture,
                capture_output=True,
                text=True,
            )

        if run_size_gate().returncode != 0:
            failures.append("bundle-size.yml: valid portal/marketing bundles fail")

        portal_file.write_bytes(b"x" * (20_100 * 1024))
        if run_size_gate().returncode == 0:
            failures.append("bundle-size.yml: oversized portal bundle passes")

        portal_file.write_bytes(b"small")
        marketing_server.write_bytes(b"y" * (20_100 * 1024))
        if run_size_gate().returncode == 0:
            failures.append("bundle-size.yml: oversized marketing bundle passes")


def check_ci_comprehensive_fail_closed() -> None:
    """Execute the comprehensive workflow's duplicated budget/audit boundaries."""
    global ci_comprehensive_scenarios

    workflow = read(".github/workflows/ci-comprehensive.yml")
    bundle_step = indented_block(
        workflow, "      - name: Check bundle size", 6
    )
    bundle_script = run_script(bundle_step)
    for marker in (
        "set -euo pipefail",
        "[ ! -d apps/portal/dist ]",
        "BUNDLE_SIZE=$(du -sb -- apps/portal/dist | cut -f1)",
        "''|*[!0-9]*)",
    ):
        if marker not in bundle_script:
            failures.append(
                f"ci-comprehensive.yml: bundle gate is missing {marker}"
            )
    if bundle_script:
        with tempfile.TemporaryDirectory(
            prefix="brightpath-comprehensive-bundle-"
        ) as temp:
            fixture = Path(temp)

            def run_bundle(fake_du: str) -> subprocess.CompletedProcess[str]:
                global ci_comprehensive_scenarios
                ci_comprehensive_scenarios += 1
                return run_with_fake(
                    bundle_script,
                    "du",
                    fake_du,
                    cwd=fixture,
                )

            missing = run_bundle(
                "#!/bin/sh\nprintf '42\\tapps/portal/dist\\n'\n"
            )
            if missing.returncode == 0:
                failures.append(
                    "ci-comprehensive.yml: missing portal bundle passes"
                )

            (fixture / "apps/portal/dist").mkdir(parents=True)
            valid = run_bundle(
                "#!/bin/sh\nprintf '42\\tapps/portal/dist\\n'\n"
            )
            if valid.returncode != 0:
                failures.append(
                    "ci-comprehensive.yml: valid portal bundle fails"
                )

            du_failure = run_bundle("#!/bin/sh\nexit 71\n")
            if du_failure.returncode == 0:
                failures.append(
                    "ci-comprehensive.yml: failing byte measurement passes"
                )

            malformed = run_bundle(
                "#!/bin/sh\nprintf 'unknown\\tapps/portal/dist\\n'\n"
            )
            if malformed.returncode == 0:
                failures.append(
                    "ci-comprehensive.yml: malformed byte measurement passes"
                )

            oversized = run_bundle(
                "#!/bin/sh\nprintf '20000001\\tapps/portal/dist\\n'\n"
            )
            if oversized.returncode == 0:
                failures.append(
                    "ci-comprehensive.yml: oversized portal bundle passes"
                )

    audit_step = indented_block(
        workflow, "      - name: Run pnpm audit", 6
    )
    audit_script = run_script(audit_step)
    if "pnpm audit --audit-level=critical" not in audit_script:
        failures.append(
            "ci-comprehensive.yml: blocking workspace audit is missing"
        )
    if "||" in audit_script or "continue-on-error:" in audit_step:
        failures.append(
            "ci-comprehensive.yml: workspace audit masks failures"
        )
    if audit_script:
        for fake_body, should_pass, label in (
            ("#!/bin/sh\nexit 47\n", False, "failing audit"),
            ("#!/bin/sh\nexit 0\n", True, "clean audit"),
        ):
            ci_comprehensive_scenarios += 1
            result = run_with_fake(
                audit_script,
                "pnpm",
                fake_body,
                cwd=REPO_ROOT,
            )
            if (result.returncode == 0) != should_pass:
                failures.append(
                    f"ci-comprehensive.yml: {label} has exit {result.returncode}"
                )

    aggregate = indented_block(workflow, "  all-checks-passed:", 2)
    if not re.search(r"^\s*needs:.*\bsecurity-audit\b", aggregate, re.MULTILINE):
        failures.append(
            "ci-comprehensive.yml: aggregate omits the security-audit job"
        )
    if "needs.security-audit.result" not in aggregate:
        failures.append(
            "ci-comprehensive.yml: aggregate does not reject a failed security audit"
        )


def check_zap_workflow() -> None:
    workflow = read(".github/workflows/zap-scan.yml")
    target_step = indented_block(workflow, "      - name: Determine target URL", 6)
    target_script = run_script(target_step)

    for environment_binding in (
        "DISPATCH_TARGET_URL: ${{ github.event.inputs.target_url }}",
        "CONFIGURED_TARGET_URL: ${{ vars.DAST_TARGET_URL }}",
        "DAST_ALLOWED_HOSTS: ${{ vars.DAST_ALLOWED_HOSTS }}",
    ):
        if environment_binding not in target_step:
            failures.append(
                f"zap-scan.yml: target step is missing env binding {environment_binding}"
            )
    if "${{" in target_script:
        failures.append("zap-scan.yml: expression interpolation remains in a run block")
    if target_script.strip() != "python3 scripts/validate-zap-target.py":
        failures.append("zap-scan.yml: target step bypasses the URL validator")

    scan_step = indented_block(workflow, "      - name: Run ZAP Baseline Scan", 6)
    if re.search(r"^\s*if:", scan_step, flags=re.MULTILINE):
        failures.append("zap-scan.yml: ZAP scan step is conditional and can be skipped")
    if "target: ${{ steps.target.outputs.url }}" not in scan_step:
        failures.append("zap-scan.yml: ZAP action does not consume the validated target")

    report_step = indented_block(workflow, "      - name: Upload ZAP HTML report", 6)
    if "if: always()" not in report_step:
        failures.append("zap-scan.yml: report upload is not attempted after scan failure")
    if "if-no-files-found: error" not in report_step:
        failures.append("zap-scan.yml: a missing ZAP report does not fail closed")
    if "outputs.skip" in workflow:
        failures.append("zap-scan.yml: legacy skip output can still manufacture green runs")

    if not target_script:
        return

    def run_target_step(
        *, dispatch: str = "", configured: str = "", allowed: str = "staging.example.com"
    ) -> tuple[subprocess.CompletedProcess[str], str]:
        with tempfile.TemporaryDirectory(prefix="brightpath-zap-target-") as temp:
            output_path = Path(temp) / "github-output"
            result = subprocess.run(
                ["/bin/bash", "-c", target_script],
                cwd=REPO_ROOT,
                env=os.environ
                | {
                    "DISPATCH_TARGET_URL": dispatch,
                    "CONFIGURED_TARGET_URL": configured,
                    "DAST_ALLOWED_HOSTS": allowed,
                    "GITHUB_OUTPUT": str(output_path),
                },
                capture_output=True,
                text=True,
            )
            output = output_path.read_text(encoding="utf-8") if output_path.exists() else ""
            return result, output

    valid_dispatch = "https://staging.example.com/zap"
    result, output = run_target_step(
        dispatch=valid_dispatch,
        configured="https://configured.example.com",
    )
    if result.returncode != 0 or output != f"url={valid_dispatch}\n":
        failures.append("zap-scan.yml: valid dispatch target is not published safely")

    valid_configured = "https://staging.example.com"
    result, output = run_target_step(configured=valid_configured)
    if result.returncode != 0 or output != f"url={valid_configured}\n":
        failures.append("zap-scan.yml: scheduled target fallback is broken")

    rejection_cases = (
        ("missing target", "", ""),
        ("CR/LF target", "https://staging.example.com/\r\nscan=false", ""),
        ("shell metacharacter target", "https://staging.example.com/$(id)", ""),
        ("non-allowlisted host", "https://evil.example.com", ""),
        ("allowlist prefix confusion", "https://staging.example.com.evil.test", ""),
        ("insecure scheme", "http://staging.example.com", ""),
    )
    for label, dispatch, configured in rejection_cases:
        result, output = run_target_step(dispatch=dispatch, configured=configured)
        if result.returncode == 0 or output:
            failures.append(f"zap-scan.yml: {label} was accepted")

    with tempfile.TemporaryDirectory(prefix="brightpath-zap-injection-") as temp:
        marker = Path(temp) / "shell-was-executed"
        injected_target = (
            f"https://staging.example.com/$(touch${{IFS}}{marker})"
        )
        output_path = Path(temp) / "github-output"
        result = subprocess.run(
            ["/bin/bash", "-c", target_script],
            cwd=REPO_ROOT,
            env=os.environ
            | {
                "DISPATCH_TARGET_URL": injected_target,
                "CONFIGURED_TARGET_URL": "",
                "DAST_ALLOWED_HOSTS": "staging.example.com",
                "GITHUB_OUTPUT": str(output_path),
            },
            capture_output=True,
            text=True,
        )
        if result.returncode == 0 or marker.exists():
            failures.append(
                "zap-scan.yml: shell-metacharacter target was accepted or executed"
            )


def check_workflow_guard_proof_floors() -> None:
    workflow_name = "workflow-guard-tests.yml"
    workflow = read(f".github/workflows/{workflow_name}")
    step = indented_block(
        workflow,
        "      - name: Production-license and RSC guard proofs stay non-vacuous",
        6,
    )
    script = run_script(step)
    if not script:
        failures.append(f"{workflow_name}: non-vacuous proof step is missing")
        return

    real = subprocess.run(
        ["/bin/bash", "-c", script],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
    )
    if real.returncode != 0:
        failures.append(
            f"{workflow_name}: shipped proof step fails: "
            f"{real.stderr.strip() or real.stdout.strip()}"
        )

    fake_node = """#!/bin/sh
case "$*" in
  *check-production-licenses.test.mjs*) tests=5 ;;
  *) tests=2 ;;
esac
printf 'TAP version 13\\n1..%s\\n# tests %s\\n# pass %s\\n# fail 0\\n' \
  "$tests" "$tests" "$tests"
exit 0
"""
    shrunk = run_with_fake(script, "node", fake_node, cwd=REPO_ROOT)
    if shrunk.returncode == 0:
        failures.append(
            f"{workflow_name}: proof step accepted suites below the 6/3 test floors"
        )


def check_openapi_freshness_proof_floor() -> None:
    workflow_name = "code-quality-gates.yml"
    workflow = read(f".github/workflows/{workflow_name}")
    step = indented_block(
        workflow,
        "      - name: Prove the freshness guard fails closed",
        6,
    )
    script = run_script(step)
    if not script:
        failures.append(f"{workflow_name}: OpenAPI proof step is missing")
        return

    fake_node = """#!/bin/sh
printf 'TAP version 13\\n1..2\\n# tests 2\\n# pass 2\\n# fail 0\\n'
exit 0
"""
    shrunk = run_with_fake(script, "node", fake_node, cwd=REPO_ROOT)
    if shrunk.returncode == 0:
        failures.append(
            f"{workflow_name}: OpenAPI proof accepted a suite below its 3-test floor"
        )


def require_scan_floor(minimum: int, label: str) -> None:
    if len(scanned_files) < minimum:
        failures.append(
            f"{label}: scanned only {len(scanned_files)} files (floor {minimum})"
        )


def main() -> int:
    unknown_args = [arg for arg in sys.argv[1:] if arg != "--selftest"]
    if unknown_args:
        print(f"FAIL: unknown arguments: {', '.join(unknown_args)}")
        return 2

    if "--selftest" in sys.argv:
        check_branch_protection_workflow()
        require_scan_floor(1, "branch-protection selftest")
        if failures:
            for failure in failures:
                print(f"FAIL: {failure}")
            return 1
        print(
            "PASS: branch-protection verifier selftest "
            f"(6 fail/pass scenarios over {len(scanned_files)} workflow file)"
        )
        return 0

    check_ts2304_guard()
    check_portal_web_vitals_command()
    check_trigger_contracts()
    check_bundle_workflow()
    check_ci_comprehensive_fail_closed()
    check_zap_workflow()
    check_workflow_guard_proof_floors()
    check_openapi_freshness_proof_floor()
    check_branch_protection_workflow()
    if ci_comprehensive_scenarios < 7:
        failures.append(
            "ci-comprehensive.yml: exercised only "
            f"{ci_comprehensive_scenarios} fail/pass scenarios (floor 7)"
        )
    require_scan_floor(10, "verification workflow gate")
    if failures:
        for failure in failures:
            print(f"FAIL: {failure}")
        return 1
    print(
        "PASS: verification workflow commands, triggers, bundle gates, and "
        f"branch protection ({len(scanned_files)} files scanned; "
        f"{ci_comprehensive_scenarios} comprehensive fail/pass scenarios)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
