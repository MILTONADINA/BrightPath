#!/usr/bin/env python3

"""Regression checks for security workflows repaired in audit round R93."""

from pathlib import Path
import os
import shutil
import subprocess
import sys
import tempfile


ROOT = Path(os.environ.get("BRIGHTPATH_R93_FIXTURE_ROOT", Path(__file__).resolve().parents[1]))
POLICY_CHECKER = Path(__file__).resolve().with_name("check-production-licenses.mjs")


def require(condition: bool, message: str, failures: list[str]) -> None:
    if not condition:
        failures.append(message)


def run_block(workflow: str, step_name: str) -> str:
    lines = workflow.splitlines()
    marker = f"      - name: {step_name}"
    start = lines.index(marker)
    run_index = next(
        index
        for index in range(start + 1, len(lines))
        if lines[index].startswith("        run: |")
    )
    body = []
    for line in lines[run_index + 1 :]:
        if line.strip() and not line.startswith("          "):
            break
        body.append(line[10:] if line else "")
    return "\n".join(body)


def main() -> int:
    failures: list[str] = []
    license_workflow = (ROOT / ".github/workflows/security-scan.yml").read_text()
    nuclei_workflow = (ROOT / ".github/workflows/nuclei-scan.yml").read_text()
    semgrep_workflow = (ROOT / ".github/workflows/security.yml").read_text()

    for workflow_name, workflow in (
        ("security-scan.yml", license_workflow),
        ("security.yml", semgrep_workflow),
    ):
        trigger = workflow.split("jobs:", 1)[0]
        require(
            "push:\n    branches: [main, dev]" in trigger
            and "pull_request:\n    branches: [main, dev]" in trigger
            and "paths:" not in trigger,
            f"{workflow_name} must reach every main/dev push and PR",
            failures,
        )
    require(
        "github/codeql-action/" not in license_workflow,
        "unavailable private-repo CodeQL job must be retired",
        failures,
    )

    require(
        "check-production-licenses.mjs license-report.json" in license_workflow,
        "license workflow must evaluate the JSON report with the SPDX-aware policy checker",
        failures,
    )
    require(
        "pnpm licenses list --prod --json --filter './**' > license-report.json"
        in license_workflow,
        "license workflow must report every pnpm workspace production dependency",
        failures,
    )
    require(
        'license-checker --production --failOn "$FORBIDDEN"' not in license_workflow,
        "license workflow must not rely on license-checker's exact-match --failOn option",
        failures,
    )
    require(
        "image: returntocorp/semgrep:1.172.0" in semgrep_workflow,
        "Semgrep image must stay aligned with the parser-error baseline",
        failures,
    )
    require(
        "returntocorp/semgrep:1.172.0@sha256:65dcd4408adda7c183a6b4550cb1e9b19f7f627a6fbb7e0559bd466bedc44d7b"
        in semgrep_workflow,
        "primary SAST scanner image must bind the reviewed multi-platform digest",
        failures,
    )
    require(
        "python3 scripts/check-semgrep-errors.py" in semgrep_workflow,
        "registry Semgrep ratchet must reject new partial-scan errors",
        failures,
    )
    require(
        "npm ci --workspaces=false --include-workspace-root=false" in semgrep_workflow
        and "npm audit --workspaces=false --include-workspace-root=false --audit-level=moderate"
        in semgrep_workflow
        and "npm audit --workspaces=false --include-workspace-root=false --omit=dev --audit-level=critical"
        in semgrep_workflow,
        "backend dependency audit must use its lockfile outside npm workspace mode",
        failures,
    )
    require(
        "semgrep scan --timeout=30 --timeout-threshold=0" in semgrep_workflow,
        "registry Semgrep must complete slow rules instead of silently timing them out",
        failures,
    )
    sast_job = semgrep_workflow.split("  sast-semgrep:", 1)[-1].split("  secret-scan:", 1)[0]
    require(
        "    if:" not in sast_job and "continue-on-error:" not in sast_job,
        "required Semgrep job must not be conditional or advisory",
        failures,
    )
    require(
        "python3 scripts/check-semgrep-registry-coverage.py" in sast_job
        and "python3 scripts/check-semgrep-registry-findings.py" in sast_job
        and "scripts/semgrep-registry-findings-baseline.json" in sast_job,
        "registry SAST must bind source coverage and every finding identity",
        failures,
    )
    require(
        "python3 scripts/test-semgrep-sast-report.py" in sast_job,
        "SAST report gates must retain hostile fixture proofs",
        failures,
    )
    require(
        "--max-target-bytes=2000000" in sast_job
        and "--config=p/python" in sast_job
        and "scripts/masterpiece/ --json" in sast_job
        and "python3 scripts/check-semgrep-graph-report.py" in sast_job,
        "graph source must enter Semgrep with exact coverage and zero findings",
        failures,
    )
    require(
        sast_job.count("retention-days: 30") == 2
        and sast_job.count("if-no-files-found: error") == 2,
        "both Semgrep reports must be retained and required",
        failures,
    )

    with tempfile.TemporaryDirectory(prefix="brightpath-r93-license-") as temp:
        temp_path = Path(temp)
        fake_bin = temp_path / "bin"
        fake_bin.mkdir()
        (temp_path / "scripts").mkdir()
        shutil.copy2(
            POLICY_CHECKER,
            temp_path / "scripts/check-production-licenses.mjs",
        )

        fake_pnpm = fake_bin / "pnpm"
        fake_pnpm.write_text(
            "#!/bin/sh\n"
            "printf '%s\\n' "
            '\'{"GPL-3.0-only":[{"name":"fixture-gpl","versions":["1.0.0"]}]}\'\n'
        )
        fake_pnpm.chmod(0o755)
        # These model license-checker's exact-match false green: a dependency
        # says GPL-3.0-only while --failOn receives one comma-delimited token.
        for executable in ("license-checker", "npx"):
            fake_command = fake_bin / executable
            fake_command.write_text("#!/bin/sh\nexit 0\n")
            fake_command.chmod(0o755)

        license_script = run_block(license_workflow, "Check licenses")
        license_scan = subprocess.run(
            ["bash", "-c", license_script],
            cwd=temp_path,
            env=os.environ | {"PATH": f"{fake_bin}:{os.environ['PATH']}"},
            capture_output=True,
            text=True,
        )
        require(
            license_scan.returncode != 0,
            "a versioned GPL production dependency must fail the license step",
            failures,
        )

    require(
        "DISPATCH_TARGET_URL: ${{ github.event.inputs.target_url }}" in nuclei_workflow,
        "dispatch input must enter the shell through an environment variable",
        failures,
    )
    require(
        'TARGET="${{ github.event.inputs.target_url }}"' not in nuclei_workflow,
        "dispatch input must not be interpolated into shell source",
        failures,
    )
    require(
        'NUCLEI_TARGET: ${{ steps.target.outputs.url }}' in nuclei_workflow,
        "resolved target must enter the Nuclei shell through an environment variable",
        failures,
    )
    require(
        '-u "${{ steps.target.outputs.url }}"' not in nuclei_workflow,
        "resolved target must not be interpolated into shell source",
        failures,
    )
    require(
        "-silent || true" not in nuclei_workflow,
        "Nuclei runtime failures must propagate to the job",
        failures,
    )
    require(
        "touch nuclei-report.txt" not in nuclei_workflow,
        "the workflow must not manufacture a report after a failed scan",
        failures,
    )
    require(
        "No report file found — the Nuclei scan did not complete." in nuclei_workflow,
        "a missing Nuclei report must be a hard failure",
        failures,
    )

    with tempfile.TemporaryDirectory(prefix="brightpath-r93-nuclei-") as temp:
        temp_path = Path(temp)
        fake_bin = temp_path / "bin"
        fake_bin.mkdir()
        fake_nuclei = fake_bin / "nuclei"
        fake_nuclei.write_text("#!/bin/sh\nexit 23\n")
        fake_nuclei.chmod(0o755)

        scan_script = run_block(nuclei_workflow, "Run Nuclei scan").replace(
            "${{ steps.target.outputs.url }}",
            "https://fixture.vercel.app",
        )
        scan_env = os.environ | {
            "PATH": f"{fake_bin}:{os.environ['PATH']}",
            "NUCLEI_TARGET": "https://fixture.vercel.app",
        }
        scan = subprocess.run(
            ["bash", "-c", scan_script],
            cwd=temp_path,
            env=scan_env,
            capture_output=True,
            text=True,
        )
        require(
            scan.returncode != 0,
            "a Nuclei runtime failure must produce a failing scan step",
            failures,
        )

        target_script = run_block(nuclei_workflow, "Determine target URL")
        payload = 'https://safe.vercel.app"; touch injected-command; #'
        target_script = target_script.replace(
            "${{ github.event.inputs.target_url }}",
            payload,
        ).replace("${{ vars.DAST_TARGET_URL }}", "")
        target_env = os.environ | {
            "DISPATCH_TARGET_URL": payload,
            "CONFIGURED_TARGET_URL": "",
            "GITHUB_OUTPUT": str(temp_path / "github-output"),
        }
        subprocess.run(
            ["bash", "-c", target_script],
            cwd=temp_path,
            env=target_env,
            capture_output=True,
            text=True,
        )
        require(
            not (temp_path / "injected-command").exists(),
            "dispatch URL content must remain data and never execute as shell code",
            failures,
        )

    if failures:
        for failure in failures:
            print(f"FAIL: {failure}", file=sys.stderr)
        return 1

    print("PASS: security workflow failure and input guards")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
