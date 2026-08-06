#!/usr/bin/env python3
"""Behavioral guards for CI commands and path-filter wiring."""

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


def read(relative_path: str) -> str:
    path = REPO_ROOT / relative_path
    if not path.is_file():
        failures.append(f"{relative_path}: file is missing")
        return ""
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


def check_ts2304_guard() -> None:
    workflow = read(".github/workflows/ci-comprehensive.yml")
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


def main() -> int:
    check_ts2304_guard()
    check_portal_web_vitals_command()
    check_trigger_contracts()
    check_bundle_workflow()
    if failures:
        for failure in failures:
            print(f"FAIL: {failure}")
        return 1
    print("PASS: verification workflow commands, triggers, and bundle gates")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
