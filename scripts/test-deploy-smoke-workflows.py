#!/usr/bin/env python3
"""Regression checks for deploy-to-smoke workflow wiring.

Usage: test-deploy-smoke-workflows.py [--git-ref REF | --selftest]

Pass ``--git-ref HEAD`` to exercise the final test against committed workflows.

--selftest (INV-VERIFY-001) writes a clean set of fixture workflows plus a fixture
URL validator to a temporary directory, then one hostile variant per rule, and
fails unless the clean set is accepted and every hostile variant is rejected for
exactly the rule it breaks. The gate runs it before the real check.
"""

from __future__ import annotations

import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Callable


repo_root = Path(".").resolve()
WORKFLOWS = ("post-deploy-smoke.yml", "deploy-production.yml", "deploy-staging.yml")
EXACT_URL = "https://brightpath-preview.vercel.app"
MALICIOUS_URLS = (
    "https://attacker.example/path.vercel.app",
    "https://brightpath-preview.vercel.app.attacker.example",
    "https://attacker@brightpath-preview.vercel.app",
    "https://attacker%2f.vercel.app",
    "https://brightpath-preview.vercel.app/path",
    "https://brightpath-preview.vercel.app?redirect=attacker",
)


def read_workflow(root: Path, filename: str, git_ref: str | None = None) -> str:
    if git_ref is not None:
        result = subprocess.run(
            ["git", "show", f"{git_ref}:.github/workflows/{filename}"],
            cwd=root,
            check=True,
            capture_output=True,
            text=True,
        )
        return result.stdout
    return (root / ".github" / "workflows" / filename).read_text()


def evaluate(
    post_deploy: str, production: str, staging: str, validator: Path | None
) -> list[str]:
    """Every rule the deploy/smoke wiring must satisfy; returns the broken ones."""
    failures: list[str] = []

    def require(condition: bool, message: str) -> None:
        if not condition:
            failures.append(message)

    # Direct calls cannot silently stop firing because somebody renamed a workflow.
    require("workflow_call:" in post_deploy, "post-deploy smoke is reusable via workflow_call")
    require("workflow_run:" not in post_deploy, "post-deploy smoke has no name-coupled workflow_run trigger")
    require(
        "TARGET_URL: ${{ inputs.target_url }}" in post_deploy,
        "smoke target is passed through the environment, not interpolated into shell code",
    )
    require(
        "scripts/validate-vercel-deployment-url.py" in post_deploy,
        "smoke workflow validates the parsed Vercel deployment hostname",
    )
    require(
        "https://*.vercel.app" not in post_deploy,
        "smoke workflow does not use a path-spanning shell glob as hostname validation",
    )

    # These markers distinguish the Vite portal from the backend and marketing site.
    require('id="root"' in post_deploy, "smoke check asserts the portal root shell")
    require("/manifest.json" in post_deploy, "smoke check fetches the portal manifest")
    require(
        'manifest.get("short_name") != "BrightPath"' in post_deploy,
        "smoke check validates the portal manifest",
    )
    require("brightpath-backend-delta" not in post_deploy, "smoke check does not target the backend")
    require("/api/v1/" not in post_deploy, "smoke check does not probe backend API routes")

    require(
        re.search(
            r"outputs:\s*\n\s+deployment_url:\s*"
            r"\$\{\{\s*steps\.vercel_deploy\.outputs\['preview-url'\]\s*\}\}",
            production,
        )
        is not None,
        "production deploy exposes the exact Vercel deployment URL",
    )
    require("id: vercel_deploy" in production, "production Vercel step has the output-producing id")
    require(
        "uses: ./.github/workflows/post-deploy-smoke.yml" in production,
        "production deploy calls the reusable smoke workflow",
    )
    require(
        "target_url: ${{ needs.deploy.outputs.deployment_url }}" in production,
        "production smoke receives the exact deployed URL",
    )
    require(
        "always() && needs.deploy.outputs.deployment_url != ''" in production,
        "production notification failures cannot suppress deployment verification",
    )
    require('vercel-args: "--prod"' in production, "production deploy remains a production deployment")
    require(
        "alias-domains: bright-path-ten.vercel.app" in production,
        "production deploy owns the portal production alias",
    )
    require("@smoke" not in production, "production no longer invokes the empty @smoke selector")
    require(
        re.search(r"^\s+BASE_URL:", production, re.MULTILINE) is None,
        "production no longer sets an unused Playwright BASE_URL",
    )
    require(
        "marketing-plum-sigma.vercel.app" not in production,
        "production workflow does not identify the marketing site as the portal",
    )

    require(
        re.search(r"^on:\s*\n\s+workflow_dispatch:", staging, re.MULTILINE) is not None,
        "staging deployment is explicitly manual-only",
    )
    require("branches: [develop]" not in staging, "staging has no trigger for the nonexistent develop branch")
    require(
        re.search(
            r"outputs:\s*\n\s+deployment_url:\s*"
            r"\$\{\{\s*steps\.vercel_deploy\.outputs\['preview-url'\]\s*\}\}",
            staging,
        )
        is not None,
        "staging deploy exposes the exact Vercel preview URL",
    )
    require("id: vercel_deploy" in staging, "staging Vercel step has the output-producing id")
    require(
        "uses: ./.github/workflows/post-deploy-smoke.yml" in staging,
        "staging deploy calls the reusable smoke workflow",
    )
    require(
        "target_url: ${{ needs.deploy.outputs.deployment_url }}" in staging,
        "staging smoke receives the exact deployed preview URL",
    )
    require(
        "always() && needs.deploy.outputs.deployment_url != ''" in staging,
        "staging notification failures cannot suppress deployment verification",
    )
    require('vercel-args: "--prod"' not in staging, "staging cannot overwrite the production deployment")
    require("alias-domains:" not in staging, "staging cannot claim the production alias")
    require("@smoke" not in staging, "staging no longer invokes the empty @smoke selector")
    require(
        re.search(r"^\s+BASE_URL:", staging, re.MULTILINE) is None,
        "staging no longer sets an unused Playwright BASE_URL",
    )

    if validator is not None:
        accepted = subprocess.run(
            [sys.executable, str(validator), "https://brightpath-preview.vercel.app"],
            check=False,
            capture_output=True,
            text=True,
        )
        require(
            accepted.returncode == 0
            and accepted.stdout.strip() == "https://brightpath-preview.vercel.app",
            "Vercel URL validator accepts an exact deployment hostname",
        )
        for malicious_url in MALICIOUS_URLS:
            rejected = subprocess.run(
                [sys.executable, str(validator), malicious_url],
                check=False,
                capture_output=True,
                text=True,
            )
            require(
                rejected.returncode != 0,
                f"Vercel URL validator rejects {malicious_url}",
            )

    return failures


CLEAN_POST_DEPLOY = """name: Post-deploy smoke
on:
  workflow_call:
    inputs:
      target_url:
        type: string
        required: true
jobs:
  smoke:
    runs-on: ubuntu-latest
    env:
      TARGET_URL: ${{ inputs.target_url }}
    steps:
      - run: python3 scripts/validate-vercel-deployment-url.py "$TARGET_URL"
      - run: |
          curl -fsS "$TARGET_URL" | grep -q 'id="root"'
          curl -fsS "$TARGET_URL/manifest.json" > manifest.json
          python3 -c 'import json, sys; manifest = json.load(open("manifest.json")); sys.exit(manifest.get("short_name") != "BrightPath")'
"""

CLEAN_PRODUCTION = """name: Deploy production
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    outputs:
      deployment_url: ${{ steps.vercel_deploy.outputs['preview-url'] }}
    steps:
      - id: vercel_deploy
        uses: amondnet/vercel-action@v25
        with:
          vercel-args: "--prod"
          alias-domains: bright-path-ten.vercel.app
  notify:
    needs: deploy
    runs-on: ubuntu-latest
    steps:
      - run: echo deployed
  smoke:
    needs: [deploy, notify]
    if: always() && needs.deploy.outputs.deployment_url != ''
    uses: ./.github/workflows/post-deploy-smoke.yml
    with:
      target_url: ${{ needs.deploy.outputs.deployment_url }}
"""

CLEAN_STAGING = """name: Deploy staging
on:
  workflow_dispatch:
jobs:
  deploy:
    runs-on: ubuntu-latest
    outputs:
      deployment_url: ${{ steps.vercel_deploy.outputs['preview-url'] }}
    steps:
      - id: vercel_deploy
        uses: amondnet/vercel-action@v25
        with:
          vercel-args: ""
  smoke:
    needs: deploy
    if: always() && needs.deploy.outputs.deployment_url != ''
    uses: ./.github/workflows/post-deploy-smoke.yml
    with:
      target_url: ${{ needs.deploy.outputs.deployment_url }}
"""

CLEAN_WORKFLOWS = {
    "post-deploy-smoke.yml": CLEAN_POST_DEPLOY,
    "deploy-production.yml": CLEAN_PRODUCTION,
    "deploy-staging.yml": CLEAN_STAGING,
}

# A fixture validator that accepts exactly the URLs it is told to accept. The
# clean one accepts only the exact deployment hostname; each hostile one lets
# one attacker-controlled URL through (or refuses the legitimate one).
VALIDATOR_TEMPLATE = """import sys
ACCEPTED = {accepted!r}
if len(sys.argv) == 2 and sys.argv[1] in ACCEPTED:
    print(sys.argv[1])
    raise SystemExit(0)
raise SystemExit(1)
"""


def replace(filename: str, old: str, new: str) -> Callable[[dict[str, str]], None]:
    def mutate(files: dict[str, str]) -> None:
        if old not in files[filename]:
            raise AssertionError(f"selftest fixture drift: {old!r} not in {filename}")
        files[filename] = files[filename].replace(old, new, 1)

    return mutate


def append(filename: str, text: str) -> Callable[[dict[str, str]], None]:
    def mutate(files: dict[str, str]) -> None:
        files[filename] += text

    return mutate


POST = "post-deploy-smoke.yml"
PROD = "deploy-production.yml"
STAGE = "deploy-staging.yml"
PREVIEW_OUTPUT = "outputs['preview-url']"
SMOKE_CALL = "uses: ./.github/workflows/post-deploy-smoke.yml"
TARGET_INPUT = "target_url: ${{ needs.deploy.outputs.deployment_url }}"
ALWAYS = "if: always() && needs.deploy"

# (case name, mutation, the exact rule messages it must trip)
WORKFLOW_CASES: tuple[tuple[str, Callable[[dict[str, str]], None], list[str]], ...] = (
    ("smoke not reusable", replace(POST, "workflow_call:", "workflow_dispatch:"),
     ["post-deploy smoke is reusable via workflow_call"]),
    ("smoke name-coupled trigger", replace(POST, "on:\n", "on:\n  workflow_run:\n    workflows: [Deploy]\n"),
     ["post-deploy smoke has no name-coupled workflow_run trigger"]),
    ("smoke target not via env", replace(POST, "TARGET_URL: ${{ inputs.target_url }}", "TARGET: ${{ inputs.target_url }}"),
     ["smoke target is passed through the environment, not interpolated into shell code"]),
    ("smoke skips hostname validator", replace(POST, "scripts/validate-vercel-deployment-url.py", "scripts/echo-url.py"),
     ["smoke workflow validates the parsed Vercel deployment hostname"]),
    ("smoke glob hostname check", append(POST, '      - run: case "$TARGET_URL" in https://*.vercel.app) ;; *) exit 1;; esac\n'),
     ["smoke workflow does not use a path-spanning shell glob as hostname validation"]),
    ("smoke no portal root", replace(POST, 'id="root"', 'id="app"'),
     ["smoke check asserts the portal root shell"]),
    ("smoke no manifest fetch", replace(POST, "/manifest.json", "/site.webmanifest"),
     ["smoke check fetches the portal manifest"]),
    ("smoke manifest unchecked", replace(POST, 'manifest.get("short_name")', 'manifest.get("name")'),
     ["smoke check validates the portal manifest"]),
    ("smoke targets backend", append(POST, "      - run: curl -fsS https://brightpath-backend-delta.vercel.app\n"),
     ["smoke check does not target the backend"]),
    ("smoke probes API", append(POST, '      - run: curl -fsS "$TARGET_URL/api/v1/health"\n'),
     ["smoke check does not probe backend API routes"]),
    ("production hides deployment URL", replace(PROD, PREVIEW_OUTPUT, "outputs.url"),
     ["production deploy exposes the exact Vercel deployment URL"]),
    ("production step id missing", replace(PROD, "- id: vercel_deploy", "- id: vercel"),
     ["production Vercel step has the output-producing id"]),
    ("production skips smoke", replace(PROD, SMOKE_CALL, "uses: ./.github/workflows/smoke.yml"),
     ["production deploy calls the reusable smoke workflow"]),
    ("production smokes a fixed URL", replace(PROD, TARGET_INPUT, "target_url: https://example.invalid"),
     ["production smoke receives the exact deployed URL"]),
    ("production smoke suppressible", replace(PROD, ALWAYS, "if: success() && needs.deploy"),
     ["production notification failures cannot suppress deployment verification"]),
    ("production not prod", replace(PROD, 'vercel-args: "--prod"', 'vercel-args: ""'),
     ["production deploy remains a production deployment"]),
    ("production alias lost", replace(PROD, "alias-domains: bright-path-ten.vercel.app", "alias-domains: other.vercel.app"),
     ["production deploy owns the portal production alias"]),
    ("production empty selector", append(PROD, "      - run: npx playwright test --grep @smoke\n"),
     ["production no longer invokes the empty @smoke selector"]),
    ("production BASE_URL", replace(PROD, "      - run: echo deployed\n", "      - run: echo deployed\n        env:\n          BASE_URL: https://example.invalid\n"),
     ["production no longer sets an unused Playwright BASE_URL"]),
    ("production marketing target", append(PROD, "# portal: https://marketing-plum-sigma.vercel.app\n"),
     ["production workflow does not identify the marketing site as the portal"]),
    ("staging auto-triggered", replace(STAGE, "on:\n  workflow_dispatch:\n", "on:\n  push:\n    branches: [dev]\n  workflow_dispatch:\n"),
     ["staging deployment is explicitly manual-only"]),
    ("staging develop trigger", replace(STAGE, "  workflow_dispatch:\n", "  workflow_dispatch:\n  push:\n    branches: [develop]\n"),
     ["staging has no trigger for the nonexistent develop branch"]),
    ("staging hides preview URL", replace(STAGE, PREVIEW_OUTPUT, "outputs.url"),
     ["staging deploy exposes the exact Vercel preview URL"]),
    ("staging step id missing", replace(STAGE, "- id: vercel_deploy", "- id: vercel"),
     ["staging Vercel step has the output-producing id"]),
    ("staging skips smoke", replace(STAGE, SMOKE_CALL, "uses: ./.github/workflows/smoke.yml"),
     ["staging deploy calls the reusable smoke workflow"]),
    ("staging smokes a fixed URL", replace(STAGE, TARGET_INPUT, "target_url: https://example.invalid"),
     ["staging smoke receives the exact deployed preview URL"]),
    ("staging smoke suppressible", replace(STAGE, ALWAYS, "if: success() && needs.deploy"),
     ["staging notification failures cannot suppress deployment verification"]),
    ("staging overwrites production", replace(STAGE, 'vercel-args: ""', 'vercel-args: "--prod"'),
     ["staging cannot overwrite the production deployment"]),
    ("staging claims alias", replace(STAGE, 'vercel-args: ""', 'vercel-args: ""\n          alias-domains: staging.example.invalid'),
     ["staging cannot claim the production alias"]),
    ("staging empty selector", append(STAGE, "      - run: npx playwright test --grep @smoke\n"),
     ["staging no longer invokes the empty @smoke selector"]),
    ("staging BASE_URL", replace(STAGE, "    needs: deploy\n", "    needs: deploy\n    env:\n      BASE_URL: https://example.invalid\n"),
     ["staging no longer sets an unused Playwright BASE_URL"]),
)

VALIDATOR_CASES: tuple[tuple[str, frozenset[str], list[str]], ...] = (
    ("validator refuses the exact hostname", frozenset(),
     ["Vercel URL validator accepts an exact deployment hostname"]),
) + tuple(
    (f"validator admits {url}", frozenset({EXACT_URL, url}), [f"Vercel URL validator rejects {url}"])
    for url in MALICIOUS_URLS
)


def classify(work: Path, files: dict[str, str], accepted: frozenset[str]) -> list[str]:
    """Write one fixture repository, then check it exactly as the real run does."""
    if work.exists():
        shutil.rmtree(work)
    (work / ".github" / "workflows").mkdir(parents=True)
    (work / "scripts").mkdir()
    for name, text in files.items():
        (work / ".github" / "workflows" / name).write_text(text)
    validator = work / "scripts" / "validate-vercel-deployment-url.py"
    validator.write_text(VALIDATOR_TEMPLATE.format(accepted=sorted(accepted)))
    return evaluate(*(read_workflow(work, name) for name in WORKFLOWS), validator)


def selftest() -> int:
    errors: list[str] = []
    clean_accepted = frozenset({EXACT_URL})
    with tempfile.TemporaryDirectory(prefix="deploy-smoke-selftest-") as temp:
        work = Path(temp) / "repo"
        clean = classify(work, dict(CLEAN_WORKFLOWS), clean_accepted)
        if clean:
            errors.append(f"clean fixture rejected: {clean}")
        cases = 0
        for name, mutate, expected in WORKFLOW_CASES:
            files = dict(CLEAN_WORKFLOWS)
            mutate(files)
            got = classify(work, files, clean_accepted)
            cases += 1
            if got != expected:
                errors.append(f"{name}: expected {expected}, got {got}")
        for name, accepted, expected in VALIDATOR_CASES:
            got = classify(work, dict(CLEAN_WORKFLOWS), accepted)
            cases += 1
            if got != expected:
                errors.append(f"{name}: expected {expected}, got {got}")
    if errors:
        for error in errors:
            print(f"FAIL selftest: {error}", file=sys.stderr)
        return 1
    print(f"PASS: deploy/smoke selftest — clean fixture accepted, {cases} hostile fixtures rejected")
    return 0


def main() -> int:
    args = sys.argv[1:]
    if args == ["--selftest"]:
        return selftest()
    if args and not (len(args) == 2 and args[0] == "--git-ref"):
        raise SystemExit(f"usage: {sys.argv[0]} [--git-ref REF | --selftest]")
    git_ref = args[1] if args else None
    texts = [read_workflow(repo_root, name, git_ref) for name in WORKFLOWS]
    # Committed-ref mode inspects workflow text only; the working-tree run also
    # exercises the URL validator the smoke workflow delegates to.
    validator = None if git_ref else repo_root / "scripts" / "validate-vercel-deployment-url.py"
    failures = evaluate(*texts, validator)
    if failures:
        for failure in failures:
            print(f"FAIL: {failure}", file=sys.stderr)
        print(f"{len(failures)} deploy/smoke workflow regression check(s) failed", file=sys.stderr)
        return 1

    print("PASS: deploy/smoke workflows target the exact portal deployments")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
