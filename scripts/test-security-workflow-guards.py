#!/usr/bin/env python3

"""Regression checks for security workflows repaired in audit round R93.

Usage: test-security-workflow-guards.py [--selftest]

--selftest (INV-VERIFY-001) writes a clean fixture repository and one hostile
variant per rule to a temporary directory, and fails unless the clean one is
accepted and every hostile one is rejected for exactly the rule(s) it breaks.
The gate runs it before the real check.
"""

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


def evaluate(root: Path, policy_checker: Path) -> list[str]:
    """Every security-workflow rule; returns the broken ones."""
    failures: list[str] = []
    license_workflow = (root / ".github/workflows/security-scan.yml").read_text()
    nuclei_workflow = (root / ".github/workflows/nuclei-scan.yml").read_text()
    semgrep_workflow = (root / ".github/workflows/security.yml").read_text()
    root_manifest = json.loads((root / "package.json").read_text())
    backend_vercel = json.loads((root / "backend/vercel.json").read_text())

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
        "image: returntocorp/semgrep:1.190.0@sha256:7addb2e70ff1a67e571b3b5ace219c6148b3cb0ba533008a6e1cf5d6ef164402" in semgrep_workflow,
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
        json.loads((root / "scripts/semgrep-errors-baseline.json").read_text())["total"] == 0,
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
            policy_checker,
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

    return failures


# --selftest (INV-VERIFY-001): a clean fixture repository and one hostile variant
# per rule. Every fixture is written to a temporary directory and checked by the
# same evaluate() the real run uses; the clean one must pass and each hostile one
# must be rejected for exactly the rule(s) it breaks.

CLEAN_SECURITY_SCAN = """name: Security scan
on: [push]
jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - name: Check for known vulnerabilities
        run: |
          set -euo pipefail
          pnpm audit --prod --audit-level=high --json > audit-report.json || [ $? -le 1 ]
          HIGH=$(jq '[.advisories[] | select(.severity == "high")] | length' audit-report.json)
          test "$HIGH" -eq 0
      - name: React Router RSC exposure
        run: node scripts/check-react-router-rsc-exposure.mjs
      - name: Check licenses
        run: |
          set -euo pipefail
          pnpm licenses list --prod --json --filter './**' > license-report.json
          node scripts/check-production-licenses.mjs license-report.json
"""

CLEAN_SECURITY = """name: Security
on: [push]
jobs:
  semgrep:
    runs-on: ubuntu-latest
    container:
      image: returntocorp/semgrep:1.190.0@sha256:7addb2e70ff1a67e571b3b5ace219c6148b3cb0ba533008a6e1cf5d6ef164402
    steps:
      - name: Run registry Semgrep scan
        run: |
          semgrep scan --timeout=30 --timeout-threshold=0 --config p/default --exclude apps/portal/src/integrations/supabase/types.ts --exclude apps/portal/src/types/database.types.ts --json -o semgrep.json backend/src apps/portal/src
          python3 scripts/check-semgrep-errors.py semgrep.json
      - name: Assert scanned corpus
        run: |
          python3 - <<'PY'
          import json
          report = json.load(open("semgrep.json"))
          root_floors = {"backend/src": 3000, "apps/portal/src": 2500}
          scanned = report.get("paths", {}).get("scanned")
          PY
  backend-audit:
    runs-on: ubuntu-latest
    steps:
      - run: npm audit --workspaces=false --include-workspace-root=false --audit-level=moderate
      - run: npm audit --workspaces=false --include-workspace-root=false --omit=dev --audit-level=critical
"""

CLEAN_NUCLEI = """name: Nuclei
on:
  workflow_dispatch:
    inputs:
      target_url:
        required: false
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - name: Determine target URL
        id: target
        env:
          DISPATCH_TARGET_URL: ${{ github.event.inputs.target_url }}
          CONFIGURED_TARGET_URL: ${{ vars.DAST_TARGET_URL }}
        run: |
          set -euo pipefail
          TARGET="$DISPATCH_TARGET_URL"
          if [ -z "$TARGET" ]; then
            TARGET="$CONFIGURED_TARGET_URL"
          fi
          echo "url=$TARGET" >> "$GITHUB_OUTPUT"
      - name: Run Nuclei scan
        env:
          NUCLEI_TARGET: ${{ steps.target.outputs.url }}
        run: |
          set -euo pipefail
          nuclei -u "$NUCLEI_TARGET" -o nuclei-report.txt -silent
          if [ ! -f nuclei-report.txt ]; then
            echo "::error::No report file found — the Nuclei scan did not complete."
            exit 1
          fi
"""

# Stand-in for the SPDX policy checker: refuses any GPL family in the report.
FIXTURE_POLICY_CHECKER = """import { readFileSync } from 'node:fs';
const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
if (Object.keys(report).some((license) => /GPL/.test(license))) process.exit(1);
"""

SCAN = ".github/workflows/security-scan.yml"
SEC = ".github/workflows/security.yml"
NUC = ".github/workflows/nuclei-scan.yml"
PKG = "package.json"
VERCEL = "backend/vercel.json"
BASELINE = "scripts/semgrep-errors-baseline.json"

CLEAN_FILES = {
    SCAN: CLEAN_SECURITY_SCAN,
    SEC: CLEAN_SECURITY,
    NUC: CLEAN_NUCLEI,
    PKG: '{"name": "fixture", "private": true}\n',
    VERCEL: '{"installCommand": "npm ci --workspaces=false --include-workspace-root=false"}\n',
    BASELINE: '{"total": 0}\n',
}


def replace(path: str, old: str, new: str):
    def mutate(files: dict[str, str]) -> None:
        if old not in files[path]:
            raise AssertionError(f"selftest fixture drift: {old!r} not in {path}")
        files[path] = files[path].replace(old, new, 1)

    return mutate


def write(path: str, text: str):
    def mutate(files: dict[str, str]) -> None:
        files[path] = text

    return mutate


LICENSE_LINE = "node scripts/check-production-licenses.mjs license-report.json"
FAIL_GPL = "a versioned GPL production dependency must fail the license step"
NUCLEI_RUNTIME = "a Nuclei runtime failure must produce a failing scan step"
INJECTION = "dispatch URL content must remain data and never execute as shell code"

# (case name, mutation, the exact rule messages it must trip)
CASES = (
    ("npm workspace root", write(PKG, '{"name": "fixture", "workspaces": ["apps/*"]}\n'),
     ["pnpm-workspace.yaml must be the only workspace root; npm workspace discovery "
      "breaks Vercel backend function packaging"]),
    ("backend install joins workspace", write(VERCEL, '{"installCommand": "npm ci"}\n'),
     ["backend Vercel installs must remain isolated from the pnpm workspace"]),
    ("license report not policy-checked",
     replace(SCAN, LICENSE_LINE, "node scripts/check-production-licenses.mjs --report license-report.json"),
     ["license workflow must evaluate the JSON report with the SPDX-aware policy checker"]),
    ("license report misses workspaces", replace(SCAN, " --filter './**'", ""),
     ["license workflow must report every pnpm workspace production dependency"]),
    ("RSC exposure guard dropped",
     replace(SCAN, "node scripts/check-react-router-rsc-exposure.mjs", "echo skipped"),
     ["the scoped React Router advisory exception must retain its RSC exposure guard"]),
    ("audit scope diverges", replace(SCAN, "--audit-level=high --json", "--audit-level=critical --json"),
     ["the production audit artifact must use the same high-severity scope as the gate"]),
    ("audit status discarded", replace(SCAN, 'test "$HIGH" -eq 0', 'test "$HIGH" -eq 0 || true'),
     ["the production audit artifact step must capture and validate scanner status"]),
    ("audit recounts raw metadata",
     replace(SCAN, '[.advisories[] | select(.severity == "high")] | length', ".metadata.vulnerabilities.high"),
     ["ignored advisories must not be recounted from pnpm's raw metadata totals"]),
    ("exact-match failOn", replace(SCAN, "      - name: Check licenses\n",
     '      - name: Legacy licenses\n        run: npx license-checker --production --failOn "$FORBIDDEN"\n'
     "      - name: Check licenses\n"),
     ["license workflow must not rely on license-checker's exact-match --failOn option"]),
    ("license step swallows policy failure", replace(SCAN, LICENSE_LINE, LICENSE_LINE + " || echo debt"),
     [FAIL_GPL]),
    ("semgrep image drift", replace(SEC, "semgrep:1.190.0", "semgrep:1.100.0"),
     ["Semgrep image must stay aligned with the parser-error baseline"]),
    ("semgrep error ratchet dropped",
     replace(SEC, "python3 scripts/check-semgrep-errors.py semgrep.json", "echo skipped"),
     ["registry Semgrep ratchet must reject new partial-scan errors"]),
    ("semgrep exclusion widened", replace(SEC, " --json -o", " --exclude backend/src --json -o"),
     ["registry Semgrep must exclude exactly the custom scan's two generated type maps"]),
    ("semgrep error baseline replenished", write(BASELINE, '{"total": 3}\n'),
     ["generated parser debt must not replenish the zero Semgrep error baseline"]),
    ("semgrep corpus floor dropped", replace(SEC, ', "apps/portal/src": 2500', ""),
     ["registry Semgrep must assert a numeric corpus floor for every scanned root"]),
    ("semgrep times out silently", replace(SEC, "--timeout-threshold=0", "--timeout-threshold=3"),
     ["registry Semgrep must complete slow rules instead of silently timing them out"]),
    ("backend advisory audit in workspace mode",
     replace(SEC, "--include-workspace-root=false --audit-level=moderate", "--audit-level=moderate"),
     ["backend advisory audit must resolve the backend lockfile outside npm workspace mode"]),
    ("backend production audit in workspace mode",
     replace(SEC, "--include-workspace-root=false --omit=dev", "--omit=dev"),
     ["backend production audit must resolve the backend lockfile outside npm workspace mode"]),
    ("dispatch input not via env",
     replace(NUC, "DISPATCH_TARGET_URL: ${{ github.event.inputs.target_url }}",
             "DISPATCH_TARGET_URL: ${{ inputs.target_url }}"),
     ["dispatch input must enter the shell through an environment variable"]),
    ("dispatch input interpolated into shell",
     replace(NUC, 'TARGET="$DISPATCH_TARGET_URL"', 'TARGET="${{ github.event.inputs.target_url }}"'),
     ["dispatch input must not be interpolated into shell source", INJECTION]),
    ("dispatch input eval'd", replace(NUC, 'TARGET="$DISPATCH_TARGET_URL"', 'eval "TARGET=\\"$DISPATCH_TARGET_URL\\""'),
     [INJECTION]),
    ("resolved target not via env",
     replace(NUC, "NUCLEI_TARGET: ${{ steps.target.outputs.url }}", "NUCLEI_URL: ${{ steps.target.outputs.url }}"),
     ["resolved target must enter the Nuclei shell through an environment variable"]),
    ("resolved target interpolated", replace(NUC, '-u "$NUCLEI_TARGET"', '-u "${{ steps.target.outputs.url }}"'),
     ["resolved target must not be interpolated into shell source"]),
    ("nuclei failure masked", replace(NUC, "-silent\n", "-silent || true\n"),
     ["Nuclei runtime failures must propagate to the job"]),
    ("nuclei report manufactured", replace(NUC, "-silent\n", "-silent || touch nuclei-report.txt\n"),
     ["the workflow must not manufacture a report after a failed scan", NUCLEI_RUNTIME]),
    ("missing report not fatal",
     replace(NUC, "No report file found — the Nuclei scan did not complete.", "Scan incomplete."),
     ["a missing Nuclei report must be a hard failure"]),
    ("nuclei failure exits green", replace(NUC, "-silent\n", "-silent || exit 0\n"),
     [NUCLEI_RUNTIME]),
)


def classify(work: Path, files: dict[str, str]) -> list[str]:
    if work.exists():
        shutil.rmtree(work)
    for relative, text in files.items():
        (work / relative).parent.mkdir(parents=True, exist_ok=True)
        (work / relative).write_text(text)
    checker = work / "fixture-policy-checker.mjs"
    checker.write_text(FIXTURE_POLICY_CHECKER)
    try:
        return evaluate(work, checker)
    except Exception as error:  # a crash is a misclassification, never a pass
        return [f"evaluate raised {type(error).__name__}: {error}"]


def selftest() -> int:
    errors: list[str] = []
    with tempfile.TemporaryDirectory(prefix="security-workflow-selftest-") as temp:
        work = Path(temp) / "repo"
        clean = classify(work, dict(CLEAN_FILES))
        if clean:
            errors.append(f"clean fixture rejected: {clean}")
        for name, mutate, expected in CASES:
            files = dict(CLEAN_FILES)
            mutate(files)
            got = classify(work, files)
            if got != expected:
                errors.append(f"{name}: expected {expected}, got {got}")
    if errors:
        for error in errors:
            print(f"FAIL selftest: {error}", file=sys.stderr)
        return 1
    print(
        f"PASS: security workflow selftest — clean fixture accepted, "
        f"{len(CASES)} hostile fixtures rejected"
    )
    return 0


def main() -> int:
    args = sys.argv[1:]
    if args == ["--selftest"]:
        return selftest()
    if args:
        raise SystemExit(f"usage: {sys.argv[0]} [--selftest]")
    failures = evaluate(ROOT, POLICY_CHECKER)
    if failures:
        for failure in failures:
            print(f"FAIL: {failure}", file=sys.stderr)
        return 1

    print("PASS: security workflow failure and input guards")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
