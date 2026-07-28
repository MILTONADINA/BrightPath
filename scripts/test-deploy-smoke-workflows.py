#!/usr/bin/env python3
"""Regression checks for deploy-to-smoke workflow wiring.

Pass ``--git-ref HEAD`` to exercise the final test against committed workflows.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path


repo_root = Path(".").resolve()


def read_workflow(filename: str) -> str:
    if len(sys.argv) == 3 and sys.argv[1] == "--git-ref":
        result = subprocess.run(
            ["git", "show", f"{sys.argv[2]}:.github/workflows/{filename}"],
            cwd=repo_root,
            check=True,
            capture_output=True,
            text=True,
        )
        return result.stdout

    if len(sys.argv) != 1:
        raise SystemExit(f"usage: {sys.argv[0]} [--git-ref REF]")
    return (repo_root / ".github" / "workflows" / filename).read_text()


post_deploy = read_workflow("post-deploy-smoke.yml")
production = read_workflow("deploy-production.yml")
staging = read_workflow("deploy-staging.yml")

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

if len(sys.argv) == 1:
    validator = repo_root / "scripts" / "validate-vercel-deployment-url.py"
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
    for malicious_url in (
        "https://attacker.example/path.vercel.app",
        "https://brightpath-preview.vercel.app.attacker.example",
        "https://attacker@brightpath-preview.vercel.app",
        "https://attacker%2f.vercel.app",
        "https://brightpath-preview.vercel.app/path",
        "https://brightpath-preview.vercel.app?redirect=attacker",
    ):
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

if failures:
    for failure in failures:
        print(f"FAIL: {failure}", file=sys.stderr)
    print(f"{len(failures)} deploy/smoke workflow regression check(s) failed", file=sys.stderr)
    raise SystemExit(1)

print("PASS: deploy/smoke workflows target the exact portal deployments")
