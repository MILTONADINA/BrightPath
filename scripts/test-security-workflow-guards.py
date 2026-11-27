#!/usr/bin/env python3

"""Regression checks for security workflows repaired in audit round R93."""

from pathlib import Path
import json
import os
import shlex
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
    root_manifest = json.loads((ROOT / "package.json").read_text())
    backend_vercel = json.loads((ROOT / "backend/vercel.json").read_text())

    require(
        "workspaces" not in root_manifest,
        "pnpm-workspace.yaml must be the only workspace root; npm workspace discovery "
        "breaks Vercel backend function packaging",
        failures,
    )
    require(
        backend_vercel.get("installCommand")
        == "npm ci --workspaces=false --include-workspace-root=false",
        "backend Vercel installs must remain isolated from the pnpm workspace",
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
        "node scripts/check-react-router-rsc-exposure.mjs" in license_workflow,
        "the scoped React Router advisory exception must retain its RSC exposure guard",
        failures,
    )
    dependency_audit = run_block(license_workflow, "Check for known vulnerabilities")
    require(
        "pnpm audit --prod --audit-level=high --json" in dependency_audit,
        "the production audit artifact must use the same high-severity scope as the gate",
        failures,
    )
    require(
        "|| true" not in dependency_audit,
        "the production audit artifact step must capture and validate scanner status",
        failures,
    )
    require(
        '.advisories[] | select(.severity == "high")' in dependency_audit,
        "ignored advisories must not be recounted from pnpm's raw metadata totals",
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
        "python3 scripts/check-semgrep-errors.py" in semgrep_workflow,
        "registry Semgrep ratchet must reject new partial-scan errors",
        failures,
    )
    scan = run_block(semgrep_workflow, "Run registry Semgrep scan")
    command = next(line for line in scan.splitlines() if line.strip().startswith("semgrep scan "))
    arguments = shlex.split(command)
    exclusions = [arguments[index + 1] for index, value in enumerate(arguments) if value == "--exclude"]
    require(
        sorted(exclusions) == [
            "apps/portal/src/integrations/supabase/types.ts",
            "apps/portal/src/types/database.types.ts",
        ],
        "registry Semgrep must exclude exactly the custom scan's two generated type maps",
        failures,
    )
    require(
        json.loads((ROOT / "scripts/semgrep-errors-baseline.json").read_text())["total"] == 0,
        "generated parser debt must not replenish the zero Semgrep error baseline",
        failures,
    )
    require(
        'root_floors = {"backend/src": 3000, "apps/portal/src": 2500}'
        in semgrep_workflow
        and 'report.get("paths", {}).get("scanned")' in semgrep_workflow,
        "registry Semgrep must assert a numeric corpus floor for every scanned root",
        failures,
    )
    require(
        "semgrep scan --timeout=30 --timeout-threshold=0" in semgrep_workflow,
        "registry Semgrep must complete slow rules instead of silently timing them out",
        failures,
    )
    require(
        "npm audit --workspaces=false --include-workspace-root=false --audit-level=moderate"
        in semgrep_workflow,
        "backend advisory audit must resolve the backend lockfile outside npm workspace mode",
        failures,
    )
    require(
        "npm audit --workspaces=false --include-workspace-root=false --omit=dev "
        "--audit-level=critical" in semgrep_workflow,
        "backend production audit must resolve the backend lockfile outside npm workspace mode",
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
