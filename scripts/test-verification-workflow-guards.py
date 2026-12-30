#!/usr/bin/env python3
"""Behavioral guards for CI commands, protection rules, and path wiring.

Usage:
    python3 scripts/test-verification-workflow-guards.py
    python3 scripts/test-verification-workflow-guards.py --selftest
"""

from __future__ import annotations

import hashlib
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
RULESET_REST_FIXTURE = json.loads(
    (REPO_ROOT / "scripts/fixtures/github-ruleset-response.json").read_text(
        encoding="utf-8"
    )
)


def node_suite_meets(result: subprocess.CompletedProcess[str], expected: int) -> bool:
    """INV-VERIFY-223: counts come from scripts/lib/node-test-count.mjs, never a substring of the TAP."""
    parsed = subprocess.run(
        ["node", "scripts/lib/node-test-count.mjs", "--parse"],
        cwd=REPO_ROOT,
        input=result.stdout,
        capture_output=True,
        text=True,
    )
    if result.returncode != 0 or parsed.returncode != 0:
        return False
    tests, passed, failed, skipped, todo, cancelled = map(int, parsed.stdout.split())
    return (tests, passed, failed, skipped, todo, cancelled) == (expected, expected, 0, 0, 0, 0)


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


GITHUB_ACTIONS_APP_ID = 15368
DEDICATED_PR_APP_ID = 7_654_321
DEDICATED_PR_APP_SLUG = "brightpath-pr-spec-attestor"
BRANCH_GOVERNANCE_ISSUE = "🚨 Branch governance verification failed"
EXPECTED_BRANCH_CHECK_SOURCES = (
    (
        "Local gates (mirror of scripts/ci-local-gates.sh)",
        ".github/workflows/code-quality-gates.yml",
        "local-gates-mirror",
        "Local gates (mirror of scripts/ci-local-gates.sh)",
    ),
    (
        "Edge functions (Deno)",
        ".github/workflows/code-quality-gates.yml",
        "edge-function-tests",
        "Edge functions (Deno)",
    ),
    (
        "OpenAPI spec freshness",
        ".github/workflows/code-quality-gates.yml",
        "openapi-freshness",
        "OpenAPI spec freshness",
    ),
    (
        "God-file line limits",
        ".github/workflows/code-quality-gates.yml",
        "god-files",
        "God-file line limits",
    ),
    (
        "No unbounded Prisma queries",
        ".github/workflows/code-quality-gates.yml",
        "unbounded-queries",
        "No unbounded Prisma queries",
    ),
    (
        "Secret & Credential Scanning",
        ".github/workflows/security-scan.yml",
        "secret-scan",
        "Secret & Credential Scanning",
    ),
    ("Scan for secrets", ".github/workflows/gitleaks.yml", "gitleaks", "Scan for secrets"),
    (
        "Enforcement machinery",
        ".github/workflows/gate-integrity.yml",
        "gate-integrity",
        "Enforcement machinery",
    ),
    (
        "PR specification contract",
        ".github/workflows/pr-spec-contract.yml",
        "pr-spec-contract",
        "PR specification contract executor",
    ),
)
EXPECTED_BRANCH_CHECKS = tuple(
    source[0] for source in EXPECTED_BRANCH_CHECK_SOURCES
)

# Exact reviewed job semantics. External action versions are normalized but
# action identities are retained, so Dependabot may update only an action ref;
# any trigger/permission/job/step/run/mask change requires root maintenance.
# Digests cover each job's runs-on: the dev merge (#306) moved these jobs to the
# vars.BP_LINUX_RUNNER expression, and the local-gates-mirror semgrep install
# to a venv (the runner image has no pipx), so they were re-derived here.
# Enforcement machinery and OpenAPI spec freshness were re-derived again when their
# proof steps moved to `rc=0; out=$(...) || rc=$?`: under `bash -e` the old
# `out=$(...)` then `rc=$?` exited silently before printing the failing proof.
# Local gates was re-derived when its Flutter setup moved from subosito/
# flutter-action (no linux-arm64 archive in the published release manifest, so
# the action failed on every bp-local runner) to
# scripts/ci/setup-flutter.sh, which obtains the exact apps/flutter/.fvmrc tag
# from the official source repository and verifies `flutter --version` reports
# exactly the pin; the job's other steps are unchanged.
EXPECTED_REQUIRED_JOB_DIGESTS = {
    # INV-VERIFY-057: exact Deno 2.9.0 in both jobs, locked least-privilege
    # wrapper for all Edge executions, and the wrapper's hostile proof suite.
    # The full-suite exit/ignored/test-floor checks remain unchanged.
    # INV-SEC-087: Chromium provisioning now uses the privilege-aware helper;
    # no routing, triggers, test floors or failure propagation changed.
    # INV-VERIFY-050: checkout now takes full history (fetch-depth: 0) so the
    # gate preflight resolves origin/dev ([69], [94]) and the pinned commits of
    # [73] and [98]; the PR-base fetch skips when the base is already present
    # and never passes --depth (which re-shallowed the full clone). No routing,
    # triggers, gate command, test floors or failure propagation changed.
    # INV-VERIFY-050 / INV-VERIFY-062: 2f46c47ba5 adds the canonical run/check
    # producer before the unchanged Local gates command. Receipt custody,
    # coverage floors, routing, triggers and failure propagation are retained.
    "Local gates (mirror of scripts/ci-local-gates.sh)": "750dd2dd19d35ac6286bf7ef7376741340a53f90f079ee0fed8f71ace1355d43",
    # Re-pinned 2026-11-06 after review of 65099b164, ad4121a18, 551fd54ac and
    # cb02fe3ec (INV-VERIFY-079): adds the fail-closed summary proof step and
    # parses the Deno counts with awk; the exit, ignored>0 and floor checks are unchanged.
    "Edge functions (Deno)": "f71a9114bf98e0352783db505573effe726bb47bdf6839de8e13ad9fd6446598",
    "OpenAPI spec freshness": "ba2179639ca4b9f09bee14226a27df59ddd2bbbfe4814b5102c003041d2c7a0e",
    "God-file line limits": "d29606c5c8ae3078cd79df6a88efb450ce031ac51fc4ec97371335f6586d9dfe",
    "No unbounded Prisma queries": "ba1831a6591597e2777b3b6b71633cb1cbf06416421799724b401c007c1d6604",
    "sast-semgrep": "a4b26451ff74bd64a2c73053cea4f4df2b494d4b63092137f0e8fcc38d4b0c55",
    "Secret & Credential Scanning": "59ac17e90f2a947872aa92358caca34de29ea595984b3fedfc419853fdbfb487",
    "Scan for secrets": "7edcb950695e2ea1645f4bbfc3c1291db31877b5a918483ba863aeec1edf6f63",
    # Re-pinned 2026-12-19 (batch 81, 437ab950a8): the fail-closed proof
    # step's three test floors moved to their measured minima
    # (scan-edge-unchecked-writes 14 -> 26, portal-typecheck-baseline 18 -> 28,
    # shrink-only-ratchet 13 -> 17). No routing, triggers, job name, pinned
    # action, step order or failure propagation changed.
    "Enforcement machinery": "56929d2e6d14e313ebf02ddc16d838df7014a93739bc5df2e24a61554d3d5149",
    "PR specification contract": "a140fda55e826bfd858fe381bf1fbdd8f51d9a26ffa9290996918b2b34839b13",
}
TRUSTED_PR_WORKFLOW_DIGEST = (
    "e366cd48345607e4dddf3979c445ab1efc8c848ba2094155f05489d3c568c261"
)
TRUSTED_BRANCH_WORKFLOW_DIGEST = (
    "dd0f893045b2cbc19762e6bb17530188ce201771a1cb45cd2bed5bc22ddd5496"
)
APPROVED_PRIVILEGED_ACTIONS = {
    "actions/checkout": "11d5960a326750d5838078e36cf38b85af677262",
    "actions/create-github-app-token": "bcd2ba49218906704ab6c1aa796996da409d3eb1",
    "actions/github-script": "3a2844b7e9c422d3c10d287c895573f7108da1b3",
}


def canonical_ruleset(
    approvals: int,
    *,
    checks: tuple[str, ...] = EXPECTED_BRANCH_CHECKS,
    bypass_actors: list[dict[str, object]] | None = None,
) -> dict[str, object]:
    ruleset = json.loads(json.dumps(RULESET_REST_FIXTURE))
    ruleset["bypass_actors"] = [] if bypass_actors is None else bypass_actors
    pull = next(
        rule for rule in ruleset["rules"] if rule["type"] == "pull_request"
    )
    pull["parameters"]["required_approving_review_count"] = approvals
    status = next(
        rule
        for rule in ruleset["rules"]
        if rule["type"] == "required_status_checks"
    )
    status["parameters"]["required_status_checks"] = [
        {
            "context": context,
            "integration_id": (
                DEDICATED_PR_APP_ID
                if context == "PR specification contract"
                else GITHUB_ACTIONS_APP_ID
            ),
        }
        for context in checks
    ]
    return ruleset


def valid_governance_scenario(*, team: bool = False) -> dict[str, object]:
    collaborators: list[dict[str, object]] = [
        {
            "login": "owner",
            "type": "User",
            "permissions": {"admin": True},
        },
        {
            "login": "dependabot[bot]",
            "type": "Bot",
            "permissions": {"push": True},
        },
    ]
    if team:
        collaborators.append(
            {
                "login": "reviewer",
                "type": "User",
                "role_name": "write",
                "permissions": {"push": True},
            }
        )
    approvals = 1 if team else 0
    return {
        "hasGovernanceToken": True,
        "prSpecAppId": str(DEDICATED_PR_APP_ID),
        "prSpecAppSlug": DEDICATED_PR_APP_SLUG,
        "repository": {
            "id": 1067021582,
            "full_name": "MILTONADINA/BrightPath",
            "default_branch": "main",
            "allow_squash_merge": True,
            "allow_rebase_merge": True,
            "allow_merge_commit": True,
            "private": True,
            "allow_forking": False,
        },
        "forkPolicy": {
            "run_workflows_from_fork_pull_requests": False,
            "send_write_tokens_to_workflows": False,
            "send_secrets_and_variables": False,
            "require_approval_for_fork_pr_workflows": False,
        },
        "governanceEnvironment": {
            "name": "branch-governance",
            "deployment_branch_policy": {
                "protected_branches": False,
                "custom_branch_policies": True,
            },
        },
        "governanceBranchPolicies": {
            "total_count": 1,
            "branch_policies": [
                {"id": 1, "name": "main", "type": "branch"}
            ],
        },
        "repositorySecrets": {"total_count": 0, "secrets": []},
        "governanceEnvironmentSecrets": {
            "total_count": 1,
            "secrets": [{"name": "BRANCH_GOVERNANCE_TOKEN"}],
        },
        "prAttestationEnvironment": {
            "name": "pr-spec-contract",
            "deployment_branch_policy": {
                "protected_branches": False,
                "custom_branch_policies": True,
            },
            "protection_rules": [{"type": "branch_policy"}],
        },
        "prAttestationBranchPolicies": {
            "total_count": 1,
            "branch_policies": [
                {"id": 2, "name": "main", "type": "branch"}
            ],
        },
        "prAttestationEnvironmentSecrets": {
            "total_count": 1,
            "secrets": [{"name": "PR_SPEC_APP_PRIVATE_KEY"}],
        },
        "repositoryVariables": {
            "PR_SPEC_APP_ID": {
                "name": "PR_SPEC_APP_ID",
                "value": str(DEDICATED_PR_APP_ID),
            },
            "PR_SPEC_APP_SLUG": {
                "name": "PR_SPEC_APP_SLUG",
                "value": DEDICATED_PR_APP_SLUG,
            },
        },
        "prAttestationApp": {
            "id": DEDICATED_PR_APP_ID,
            "slug": DEDICATED_PR_APP_SLUG,
            "owner": {"login": "MILTONADINA", "id": 106546372},
            "permissions": {
                "contents": "read",
                "metadata": "read",
                "pull_requests": "read",
                "statuses": "write",
            },
            "events": [],
        },
        "branches": {
            "main": {"name": "main", "commit": {"sha": "a" * 40}},
            "dev": {"name": "dev", "commit": {"sha": "a" * 40}},
        },
        "workflowStates": {
            workflow: {"path": workflow, "state": "active"}
            for workflow in {
                *(item[1] for item in EXPECTED_BRANCH_CHECK_SOURCES),
                ".github/workflows/branch-protection-check.yml",
            }
        },
        "mainAdvancePulls": [],
        "reconciliationPulls": [],
        "comparisons": {f"{'a' * 40}...{'a' * 40}": {"status": "identical"}},
        "commits": {},
        "collaborators": collaborators,
        "rulesetSummaries": [
            {
                "id": 91,
                "name": "BrightPath protected branches",
                "target": "branch",
                "enforcement": "active",
            }
        ],
        "rulesetDetails": {"91": canonical_ruleset(approvals)},
        "classicStatus": {"main": 404, "dev": 404},
        "issues": [],
    }


def clone_scenario(scenario: dict[str, object]) -> dict[str, object]:
    return json.loads(json.dumps(scenario))


def scenario_rule(scenario: dict[str, object], rule_type: str) -> dict[str, object]:
    ruleset_details = scenario["rulesetDetails"]
    assert isinstance(ruleset_details, dict)
    ruleset = ruleset_details["91"]
    assert isinstance(ruleset, dict)
    rules = ruleset["rules"]
    assert isinstance(rules, list)
    return next(
        rule
        for rule in rules
        if isinstance(rule, dict) and rule.get("type") == rule_type
    )


def run_branch_protection_script(
    script: str, scenario: dict[str, object]
) -> tuple[dict[str, object] | None, str | None]:
    """Run the shipped actions/github-script body against deterministic APIs."""
    harness = f"""
const scenario = {json.dumps(scenario)};
const outcome = {{ failed: [], info: [], created: [], updated: [], requests: [] }};
const context = {{ repo: {{ owner: 'brightpath', repo: 'brightpath' }} }};
const core = {{
  setFailed: (message) => outcome.failed.push(String(message)),
  info: (message) => outcome.info.push(String(message)),
}};
const fixtureError = (fixture, fallbackStatus, fallbackMessage) => {{
  const error = new Error(fixture?.message ?? fallbackMessage);
  error.status = fixture?.status ?? fallbackStatus;
  return error;
}};
const issueListEndpoint = () => undefined;
const github = {{
  request: async (route, parameters) => {{
    outcome.requests.push({{ route, parameters }});
    if (route === 'GET /repos/{{owner}}/{{repo}}') {{
      if (scenario.repositoryError) {{
        throw fixtureError(scenario.repositoryError, 500, 'repository fixture error');
      }}
      return {{ data: scenario.repository }};
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/actions/permissions/fork-pr-workflows-private-repos') {{
      if (scenario.forkPolicyError) {{
        throw fixtureError(scenario.forkPolicyError, 500, 'fork policy fixture error');
      }}
      return {{ data: scenario.forkPolicy }};
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/environments/{{environment_name}}') {{
      const isPrAttestation = parameters.environment_name === 'pr-spec-contract';
      const fixture = isPrAttestation ? scenario.prAttestationEnvironment : scenario.governanceEnvironment;
      const fixtureFailure = isPrAttestation ? scenario.prAttestationEnvironmentError : scenario.governanceEnvironmentError;
      if (fixtureFailure) {{
        throw fixtureError(fixtureFailure, 500, 'environment fixture error');
      }}
      return {{ data: fixture }};
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/environments/{{environment_name}}/deployment-branch-policies') {{
      const isPrAttestation = parameters.environment_name === 'pr-spec-contract';
      const fixture = isPrAttestation ? scenario.prAttestationBranchPolicies : scenario.governanceBranchPolicies;
      const fixtureFailure = isPrAttestation ? scenario.prAttestationBranchPoliciesError : scenario.governanceBranchPoliciesError;
      if (fixtureFailure) {{
        throw fixtureError(fixtureFailure, 500, 'environment branch policy fixture error');
      }}
      return {{ data: fixture }};
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/actions/secrets') {{
      if (scenario.repositorySecretsError) {{
        throw fixtureError(scenario.repositorySecretsError, 500, 'repository secrets fixture error');
      }}
      return {{ data: scenario.repositorySecrets }};
    }}
    if (route === 'GET /repositories/{{repository_id}}/environments/{{environment_name}}/secrets') {{
      const isPrAttestation = parameters.environment_name === 'pr-spec-contract';
      const fixture = isPrAttestation ? scenario.prAttestationEnvironmentSecrets : scenario.governanceEnvironmentSecrets;
      const fixtureFailure = isPrAttestation ? scenario.prAttestationEnvironmentSecretsError : scenario.governanceEnvironmentSecretsError;
      if (fixtureFailure) {{
        throw fixtureError(fixtureFailure, 500, 'environment secrets fixture error');
      }}
      return {{ data: fixture }};
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/actions/variables/{{name}}') {{
      if (scenario.repositoryVariableError) {{
        throw fixtureError(scenario.repositoryVariableError, 500, 'repository variable fixture error');
      }}
      const value = scenario.repositoryVariables?.[parameters.name];
      if (!value) throw fixtureError(null, 404, 'repository variable not found');
      return {{ data: value }};
    }}
    if (route === 'GET /apps/{{app_slug}}') {{
      if (scenario.prAttestationAppError) {{
        throw fixtureError(scenario.prAttestationAppError, 500, 'attestation App fixture error');
      }}
      if (parameters.app_slug !== scenario.prAttestationApp?.slug) {{
        throw fixtureError(null, 404, 'attestation App not found');
      }}
      return {{ data: scenario.prAttestationApp }};
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/actions/workflows/{{workflow_id}}') {{
      if (scenario.workflowStateErrors?.[parameters.workflow_id]) {{
        throw fixtureError(scenario.workflowStateErrors[parameters.workflow_id], 500, 'workflow state error');
      }}
      const path = `.github/workflows/${{parameters.workflow_id}}`;
      const value = scenario.workflowStates?.[path];
      if (!value) throw fixtureError(null, 404, 'workflow not found');
      return {{ data: value }};
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/branches/{{branch}}') {{
      const branch = parameters.branch;
      if (scenario.branchErrors?.[branch]) {{
        throw fixtureError(scenario.branchErrors[branch], 500, 'branch fixture error');
      }}
      const value = scenario.branches?.[branch];
      if (!value) throw fixtureError(null, 404, 'branch not found');
      return {{ data: value }};
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/branches/{{branch}}/protection') {{
      const branch = parameters.branch;
      const status = scenario.classicStatus?.[branch] ?? 404;
      if (status !== 200) {{
        throw fixtureError(
          scenario.classicErrors?.[branch],
          status,
          'classic protection fixture response',
        );
      }}
      return {{ data: scenario.classicProtection?.[branch] ?? {{}} }};
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/rulesets/{{ruleset_id}}') {{
      if (scenario.rulesetDetailError) {{
        throw fixtureError(scenario.rulesetDetailError, 500, 'ruleset detail error');
      }}
      const value = scenario.rulesetDetails?.[String(parameters.ruleset_id)];
      if (!value) throw fixtureError(null, 404, 'ruleset not found');
      return {{ data: value }};
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/compare/{{basehead}}') {{
      if (scenario.comparisonError) {{
        throw fixtureError(scenario.comparisonError, 500, 'comparison error');
      }}
      const value = scenario.comparisons?.[parameters.basehead];
      if (!value) throw fixtureError(null, 404, 'comparison not found');
      return {{ data: value }};
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/commits/{{ref}}') {{
      const value = scenario.commits?.[parameters.ref];
      if (!value) throw fixtureError(null, 404, 'commit not found');
      return {{ data: value }};
    }}
    throw fixtureError(null, 599, `unexpected request: ${{route}}`);
  }},
  paginate: async (route, parameters) => {{
    outcome.requests.push({{ route: String(route), parameters }});
    if (route === 'GET /repos/{{owner}}/{{repo}}/collaborators') {{
      if (scenario.collaboratorsError) {{
        throw fixtureError(scenario.collaboratorsError, 500, 'collaborator error');
      }}
      return scenario.collaborators ?? [];
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/rulesets') {{
      if (scenario.rulesetsError) {{
        throw fixtureError(scenario.rulesetsError, 500, 'rulesets error');
      }}
      return scenario.rulesetSummaries ?? [];
    }}
    if (route === 'GET /repos/{{owner}}/{{repo}}/pulls') {{
      if (scenario.reconciliationPullsError) {{
        throw fixtureError(scenario.reconciliationPullsError, 500, 'pull list error');
      }}
      return parameters.base === 'main'
        ? (scenario.mainAdvancePulls ?? [])
        : (scenario.reconciliationPulls ?? []);
    }}
    if (route === issueListEndpoint) {{
      if (scenario.issueListError) {{
        throw fixtureError(scenario.issueListError, 500, 'issue list error');
      }}
      return scenario.issues ?? [];
    }}
    throw fixtureError(null, 599, 'unexpected paginate endpoint');
  }},
  rest: {{
    issues: {{
      listForRepo: issueListEndpoint,
      create: async (issue) => {{
        if (scenario.issueCreateError) {{
          throw fixtureError(scenario.issueCreateError, 500, 'issue create error');
        }}
        outcome.created.push(issue);
        return {{ data: issue }};
      }},
      update: async (issue) => {{
        if (scenario.issueUpdateError) {{
          throw fixtureError(scenario.issueUpdateError, 500, 'issue update error');
        }}
        outcome.updated.push(issue);
        return {{ data: issue }};
      }},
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
                "HAS_GOVERNANCE_TOKEN": (
                    "true" if scenario.get("hasGovernanceToken") else "false"
                ),
                "PR_SPEC_APP_ID": str(scenario.get("prSpecAppId", "")),
                "PR_SPEC_APP_SLUG": str(scenario.get("prSpecAppSlug", "")),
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


RUBY_YAML_AST = r"""
require "json"
require "psych"

def scalar_value(node, key = false)
  value = node.value
  return value if key
  return nil if node.plain && value.empty?
  case value.downcase
  when "true" then true
  when "false" then false
  when "null", "~" then nil
  else
    return value.to_i if value.match?(/\A-?(?:0|[1-9][0-9]*)\z/)
    value
  end
end

def convert(node, key = false)
  case node
  when Psych::Nodes::Document
    convert(node.root)
  when Psych::Nodes::Mapping
    result = {}
    node.children.each_slice(2) do |key_node, value_node|
      parsed_key = convert(key_node, true)
      raise "non-scalar mapping key" unless parsed_key.is_a?(String)
      raise "duplicate mapping key: #{parsed_key}" if result.key?(parsed_key)
      result[parsed_key] = convert(value_node)
    end
    result
  when Psych::Nodes::Sequence
    node.children.map { |child| convert(child) }
  when Psych::Nodes::Scalar
    scalar_value(node, key)
  when Psych::Nodes::Alias
    raise "YAML aliases are not accepted in workflow governance inputs"
  else
    raise "unsupported YAML AST node: #{node.class}"
  end
end

stream = Psych.parse_stream(STDIN.read)
raise "expected exactly one YAML document" unless stream.children.length == 1
puts JSON.generate(convert(stream.children.first))
"""


def parse_workflow_yaml(workflow: str) -> dict[str, object]:
    """Parse a workflow through Psych's YAML AST without YAML-1.1 key coercion."""
    result = subprocess.run(
        ["ruby", "-e", RUBY_YAML_AST],
        input=workflow,
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise ValueError(result.stderr.strip() or "Ruby YAML parser failed")
    parsed = json.loads(result.stdout)
    if not isinstance(parsed, dict):
        raise ValueError("workflow root is not a mapping")
    return parsed


def workflow_job_blocks(workflow: str) -> dict[str, dict[str, object]]:
    parsed = parse_workflow_yaml(workflow)
    jobs = parsed.get("jobs")
    if not isinstance(jobs, dict):
        return {}
    return {
        str(job_id): job
        for job_id, job in jobs.items()
        if isinstance(job_id, str) and isinstance(job, dict)
    }


def static_job_display_name(job_id: str, job: dict[str, object]) -> str:
    value = job.get("name", job_id)
    return value.strip() if isinstance(value, str) else ""


def global_job_name_errors(workflows: dict[str, str]) -> list[str]:
    """Reject ambiguous check-run display names across every Actions job."""
    owners: dict[str, list[str]] = {}
    for workflow_path, workflow in workflows.items():
        for job_id, job in workflow_job_blocks(workflow).items():
            name = static_job_display_name(job_id, job)
            if not name or "${{" in name:
                owners.setdefault("<non-static>", []).append(
                    f"{workflow_path}:{job_id}={name!r}"
                )
                continue
            owners.setdefault(name, []).append(f"{workflow_path}:{job_id}")
    errors = [
        f"GitHub Actions job display name {name!r} is duplicated by "
        + ", ".join(locations)
        for name, locations in sorted(owners.items())
        if name != "<non-static>" and len(locations) > 1
    ]
    errors.extend(
        f"GitHub Actions job display name is not static: {location}"
        for location in owners.get("<non-static>", [])
    )
    return errors


def job_step_blocks(job: dict[str, object]) -> list[dict[str, object]]:
    steps = job.get("steps")
    if not isinstance(steps, list):
        return []
    return [step for step in steps if isinstance(step, dict)]


def normalized_job_semantics(value: object) -> object:
    """Normalize only an external action's immutable version, never identity."""
    if isinstance(value, list):
        return [normalized_job_semantics(item) for item in value]
    if isinstance(value, dict):
        normalized: dict[str, object] = {}
        for key, item in value.items():
            if (
                key == "uses"
                and isinstance(item, str)
                and not item.startswith("./")
                and "@" in item
            ):
                normalized[key] = f"{item.rsplit('@', 1)[0]}@<REF>"
            else:
                normalized[key] = normalized_job_semantics(item)
        return normalized
    return value


def job_semantic_digest(job: dict[str, object]) -> str:
    canonical = json.dumps(
        normalized_job_semantics(job),
        sort_keys=True,
        separators=(",", ":"),
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def required_check_reachability_errors(
    workflow: str,
    context_name: str,
    job_id: str,
    *,
    expected_job_name: str | None = None,
    event_name: str = "pull_request",
    required_types: set[str] | None = None,
    expected_environment: str | None = None,
) -> list[str]:
    errors: list[str] = []
    try:
        parsed = parse_workflow_yaml(workflow)
    except (ValueError, json.JSONDecodeError) as error:
        return [f"required context {context_name} has invalid YAML: {error}"]
    triggers = parsed.get("on")
    trigger_present = isinstance(triggers, dict) and event_name in triggers
    trigger = triggers.get(event_name) if isinstance(triggers, dict) else None
    if not trigger_present:
        errors.append(f"required context {context_name} has no {event_name} trigger")
    elif trigger is not None and not isinstance(trigger, dict):
        errors.append(f"required context {context_name} has malformed {event_name} trigger")
    else:
        trigger_map = trigger if isinstance(trigger, dict) else {}
        if any(key in trigger_map for key in ("paths", "paths-ignore", "branches-ignore")):
            errors.append(
                f"required context {context_name} has a filtered PR trigger"
            )
        types = trigger_map.get("types")
        if required_types is None:
            if "types" in trigger_map:
                errors.append(
                    f"required context {context_name} narrows {event_name} event types"
                )
        elif not isinstance(types, list) or set(types) != required_types or len(types) != len(required_types):
            errors.append(
                f"required context {context_name} must use exactly "
                f"{sorted(required_types)} {event_name} event types"
            )
        branches = trigger_map.get("branches")
        if branches is not None and (
            not isinstance(branches, list)
            or set(branches) != {"main", "dev"}
            or len(branches) != 2
        ):
            errors.append(
                f"required context {context_name} is not reachable on exactly "
                "main and dev PRs"
            )

    job = workflow_job_blocks(workflow).get(job_id, "")
    if not job:
        errors.append(f"declared required-check job {job_id} is missing")
        return errors
    actual_context = static_job_display_name(job_id, job)
    reviewed_job_name = expected_job_name or context_name
    if actual_context != reviewed_job_name:
        errors.append(
            f"job {job_id} emits {actual_context!r}, not reviewed job name "
            f"{reviewed_job_name!r}"
        )
    expected_digest = EXPECTED_REQUIRED_JOB_DIGESTS.get(context_name)
    if expected_digest and job_semantic_digest(job) != expected_digest:
        errors.append(
            f"required-check job {job_id} differs from its exact reviewed "
            "semantic allowlist"
        )
    job_if = job.get("if")
    safe_if_values = {
        "github.event_name == 'pull_request'",
        'github.event_name == "pull_request"',
        "${{ github.event_name == 'pull_request' }}",
        '${{ github.event_name == "pull_request" }}',
    }
    if job_if is not None and (not isinstance(job_if, str) or job_if.strip() not in safe_if_values):
        errors.append(f"required-check job {job_id} has a conditional skip path")
    if "needs" in job:
        errors.append(f"required-check job {job_id} has a dependency skip path")
    if "continue-on-error" in job:
        errors.append(f"required-check job {job_id} may mask its own failure")
    if "strategy" in job:
        errors.append(
            f"required-check job {job_id} has unsupported strategy fan-out/gating"
        )
    if expected_environment is None and "environment" in job:
        errors.append(
            f"required-check job {job_id} has unsupported environment fan-out/gating"
        )
    elif expected_environment is not None and job.get("environment") != expected_environment:
        errors.append(
            f"required-check job {job_id} must use reviewed environment {expected_environment}"
        )
    strategy = job.get("strategy")
    if isinstance(strategy, dict) and "matrix" in strategy:
        errors.append(f"required-check job {job_id} has matrix fan-out")
    for index, step in enumerate(job_step_blocks(job), start=1):
        allowed_finalizer = (
            event_name == "pull_request_target"
            and step.get("name") == "Publish head attestation result"
            and step.get("if") == "always()"
        ) or (
            step.get("name") == "Retain registered graph check receipts and logs"
            and step.get("if") == "always()"
            and str(step.get("uses", "")).startswith("actions/upload-artifact@")
        )
        if "if" in step and not allowed_finalizer:
            errors.append(
                f"required-check job {job_id} step {index} has a conditional skip path"
            )
        if "continue-on-error" in step:
            errors.append(
                f"required-check job {job_id} step {index} may mask its failure"
            )
        run = step.get("run")
        executable_lines = "\n".join(
            line for line in run.splitlines() if not line.lstrip().startswith("#")
        ) if isinstance(run, str) else ""
        if executable_lines and re.search(
            r"(?:\bfalse\s*\|\|\s*true\b|\|\|\s*(?:true|:)(?:\s|$)|;\s*true(?:\s|$))",
            executable_lines,
            flags=re.IGNORECASE,
        ):
            errors.append(
                f"required-check job {job_id} step {index} has a shell failure mask"
            )
    return errors


def check_declared_check_reachability(script: str) -> None:
    """Bind every declared required context to one universal PR job."""
    array_match = re.search(
        r"const REQUIRED_CHECK_SOURCES = \[(.*?)^\];",
        script,
        flags=re.DOTALL | re.MULTILINE,
    )
    declared: list[tuple[str, str, str]] = []
    if not array_match:
        failures.append(
            "branch-protection-check.yml: REQUIRED_CHECK_SOURCES is missing"
        )
    else:
        object_pattern = re.compile(
            r"\{\s*"
            r"context:\s*'([^']+)',\s*"
            r"workflow:\s*'([^']+)',\s*"
            r"job:\s*'([^']+)',\s*"
            r"job_name:\s*'([^']+)',\s*"
            r"pull_request_bases:\s*\['main',\s*'dev'\],?\s*\}",
            flags=re.DOTALL,
        )
        declared = [
            match.groups()
            for match in object_pattern.finditer(array_match.group(1))
        ]
        if sorted(declared) != sorted(EXPECTED_BRANCH_CHECK_SOURCES):
            failures.append(
                "branch-protection-check.yml: required-check reachability "
                "declarations do not exactly match the governed context set"
            )

    action_workflows = {
        str(path.relative_to(REPO_ROOT)): read(str(path.relative_to(REPO_ROOT)))
        for path in sorted((REPO_ROOT / ".github/workflows").iterdir())
        if path.suffix in {".yml", ".yaml"}
    }
    for error in global_job_name_errors(action_workflows):
        failures.append(f"branch-protection-check.yml: {error}")

    for context_name, workflow_path, job_id, job_name in EXPECTED_BRANCH_CHECK_SOURCES:
        workflow = action_workflows.get(workflow_path, "")
        trusted_metadata = workflow_path == ".github/workflows/pr-spec-contract.yml"
        for error in required_check_reachability_errors(
            workflow,
            context_name,
            job_id,
            expected_job_name=job_name,
            event_name=("pull_request_target" if trusted_metadata else "pull_request"),
            required_types=(
                {"opened", "reopened", "synchronize", "edited"}
                if trusted_metadata
                else None
            ),
            expected_environment=("pr-spec-contract" if trusted_metadata else None),
        ):
            failures.append(f"{workflow_path}: {error}")

    # Reviewer mutations: block-style filtering and job-level skip paths must
    # be understood structurally, not disappear behind an inline-list regex.
    fixture = read(".github/workflows/gate-integrity.yml")
    # INV-SEC-084 / INV-VERIFY-050: mutations must hit the immutable setup step,
    # including its version comment, rather than silently becoming no-ops.
    pnpm_step = (
        "      - uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6\n"
    )
    if fixture.count(pnpm_step) != 1:
        failures.append("gate-integrity.yml: expected exactly one reviewed pinned pnpm step")
    block_filtered = fixture.replace(
        "  pull_request:\n",
        "  pull_request:\n    branches:\n      - main\n",
        1,
    )
    if not any(
        "not reachable on exactly main and dev" in error
        for error in required_check_reachability_errors(
            block_filtered, "Enforcement machinery", "gate-integrity"
        )
    ):
        failures.append(
            "branch-protection-check.yml: block-style branch filter mutation passed"
        )
    narrowed_types = fixture.replace(
        "  pull_request:\n",
        "  pull_request:\n    types: [opened, synchronize]\n",
        1,
    )
    if not any(
        "narrows pull_request event types" in error
        for error in required_check_reachability_errors(
            narrowed_types, "Enforcement machinery", "gate-integrity"
        )
    ):
        failures.append(
            "branch-protection-check.yml: pull_request.types mutation passed"
        )
    conditional = fixture.replace(
        "  gate-integrity:\n",
        "  gate-integrity:\n    if: github.actor == 'owner'\n",
        1,
    )
    if not any(
        "conditional skip path" in error
        for error in required_check_reachability_errors(
            conditional, "Enforcement machinery", "gate-integrity"
        )
    ):
        failures.append(
            "branch-protection-check.yml: job-level if mutation passed"
        )
    dependent = fixture.replace(
        "  gate-integrity:\n", "  gate-integrity:\n    needs: optional-setup\n", 1
    )
    if not any(
        "dependency skip path" in error
        for error in required_check_reachability_errors(
            dependent, "Enforcement machinery", "gate-integrity"
        )
    ):
        failures.append(
            "branch-protection-check.yml: job dependency mutation passed"
        )
    job_continue = fixture.replace(
        "  gate-integrity:\n", "  gate-integrity:\n    continue-on-error: true\n", 1
    )
    if not any(
        "may mask its own failure" in error
        for error in required_check_reachability_errors(
            job_continue, "Enforcement machinery", "gate-integrity"
        )
    ):
        failures.append(
            "branch-protection-check.yml: job continue-on-error mutation passed"
        )
    strategy = fixture.replace(
        "  gate-integrity:\n",
        "  gate-integrity:\n    strategy:\n      matrix:\n        os: [ubuntu-latest]\n",
        1,
    )
    strategy_errors = required_check_reachability_errors(
        strategy, "Enforcement machinery", "gate-integrity"
    )
    if not any("unsupported strategy" in error for error in strategy_errors):
        failures.append(
            "branch-protection-check.yml: required-job strategy mutation passed"
        )
    if not any("matrix fan-out" in error for error in strategy_errors):
        failures.append(
            "branch-protection-check.yml: required-job matrix mutation passed"
        )
    environment = fixture.replace(
        "  gate-integrity:\n",
        "  gate-integrity:\n    environment: production\n",
        1,
    )
    if not any(
        "unsupported environment" in error
        for error in required_check_reachability_errors(
            environment, "Enforcement machinery", "gate-integrity"
        )
    ):
        failures.append(
            "branch-protection-check.yml: required-job environment mutation passed"
        )
    step_if = fixture.replace(
        pnpm_step,
        pnpm_step + "        if: github.actor == 'owner'\n",
        1,
    )
    if not any(
        "step 2 has a conditional skip path" in error
        for error in required_check_reachability_errors(
            step_if, "Enforcement machinery", "gate-integrity"
        )
    ):
        failures.append(
            "branch-protection-check.yml: required-step if mutation passed"
        )
    step_continue = fixture.replace(
        pnpm_step,
        pnpm_step + "        continue-on-error: true\n",
        1,
    )
    if not any(
        "step 2 may mask its failure" in error
        for error in required_check_reachability_errors(
            step_continue, "Enforcement machinery", "gate-integrity"
        )
    ):
        failures.append(
            "branch-protection-check.yml: required-step continue-on-error mutation passed"
        )
    duplicate = fixture.replace("  gate-integrity:\n", "  duplicate-gate-integrity:\n", 1)
    if not global_job_name_errors(
        {".github/workflows/a.yml": fixture, ".github/workflows/b.yml": duplicate}
    ):
        failures.append(
            "branch-protection-check.yml: duplicate global job-name mutation passed"
        )
    folded_duplicate = duplicate.replace(
        "    name: Enforcement machinery\n",
        "    name: >\n      Enforcement machinery\n",
        1,
    )
    if not global_job_name_errors(
        {
            ".github/workflows/a.yml": fixture,
            ".github/workflows/b.yml": folded_duplicate,
        }
    ):
        failures.append(
            "branch-protection-check.yml: folded duplicate job-name mutation passed"
        )
    dynamic_name = fixture.replace(
        "    name: Enforcement machinery\n",
        "    name: ${{ github.event_name }}\n",
        1,
    )
    if not any(
        "not static" in error
        for error in global_job_name_errors(
            {".github/workflows/dynamic.yml": dynamic_name}
        )
    ):
        failures.append(
            "branch-protection-check.yml: dynamic job-name mutation passed"
        )

    # AST-hostile syntax that defeated the former indentation/regex parser.
    quoted_job = fixture.replace("  gate-integrity:\n", '  "gate-integrity":\n', 1)
    if required_check_reachability_errors(
        quoted_job, "Enforcement machinery", "gate-integrity"
    ):
        failures.append(
            "branch-protection-check.yml: quoted required job ID was not parsed"
        )
    commented_name = fixture.replace(
        "    name: Enforcement machinery\n",
        "    name: Enforcement machinery # display-name comment\n",
        1,
    )
    if required_check_reachability_errors(
        commented_name, "Enforcement machinery", "gate-integrity"
    ):
        failures.append(
            "branch-protection-check.yml: YAML comment changed the job display name"
        )
    flow_conditional = """\
name: hostile
on: {pull_request: null}
jobs: {"gate-integrity": {name: "Enforcement machinery", runs-on: ubuntu-latest, if: false, steps: [{run: "false || true", continue-on-error: true}]}}
"""
    flow_errors = required_check_reachability_errors(
        flow_conditional, "Enforcement machinery", "gate-integrity"
    )
    for marker in (
        "conditional skip path",
        "may mask its failure",
        "shell failure mask",
    ):
        if not any(marker in error for error in flow_errors):
            failures.append(
                f"branch-protection-check.yml: flow-map hostile mutation missed {marker}"
            )

    # Required jobs are whole-object allowlisted, so masks that a token regex
    # routinely misses (and an unreviewed fail-closed `if !`) cannot enter by
    # hiding in otherwise valid YAML. Existing reviewed capture/propagation
    # patterns remain valid only as part of their exact semantic job object.
    for label, run in {
        "or-echo mask": "false || echo ignored",
        "set-plus-e mask": "set +e\nfalse\necho continued",
        "pipeline mask": "false | true",
        "unpropagated status": "false\nstatus=$?\necho \"$status\"",
        "unreviewed if-not": "if ! false; then echo ignored; fi",
    }.items():
        mutation = fixture.replace(
            pnpm_step,
            f"      - name: Hostile {label}\n        run: |\n"
            + "\n".join(f"          {line}" for line in run.splitlines())
            + "\n" + pnpm_step,
            1,
        )
        if not any(
            "exact reviewed semantic allowlist" in error
            for error in required_check_reachability_errors(
                mutation, "Enforcement machinery", "gate-integrity"
            )
        ):
            failures.append(
                f"branch-protection-check.yml: hostile {label} required-job mutation passed"
            )

    target = action_workflows.get(".github/workflows/pr-spec-contract.yml", "")
    narrowed_target = target.replace(
        "types: [opened, reopened, synchronize, edited]",
        "types: [opened, reopened, synchronize]",
        1,
    )
    if not any(
        "must use exactly" in error
        for error in required_check_reachability_errors(
            narrowed_target,
            "PR specification contract",
            "pr-spec-contract",
            event_name="pull_request_target",
            required_types={"opened", "reopened", "synchronize", "edited"},
            expected_environment="pr-spec-contract",
        )
    ):
        failures.append(
            "pr-spec-contract.yml: body-edit event mutation passed"
        )
    status_collision = target.replace(
        "name: PR specification contract executor",
        "name: PR specification contract",
        1,
    )
    if not any(
        "not reviewed job name" in error
        for error in required_check_reachability_errors(
            status_collision,
            "PR specification contract",
            "pr-spec-contract",
            expected_job_name="PR specification contract executor",
            event_name="pull_request_target",
            required_types={"opened", "reopened", "synchronize", "edited"},
            expected_environment="pr-spec-contract",
        )
    ):
        failures.append(
            "pr-spec-contract.yml: automatic job/status context collision mutation passed"
        )


def trusted_pr_workflow_errors(workflow: str) -> list[str]:
    """Match the complete privileged workflow to one reviewed semantic object."""
    errors: list[str] = []
    try:
        parsed = parse_workflow_yaml(workflow)
    except (ValueError, json.JSONDecodeError) as error:
        return [f"invalid YAML: {error}"]
    normalized = json.dumps(parsed, sort_keys=True, separators=(",", ":"))
    if hashlib.sha256(normalized.encode("utf-8")).hexdigest() != TRUSTED_PR_WORKFLOW_DIGEST:
        errors.append("normalized workflow digest is not the reviewed trust root")
    triggers = parsed.get("on")
    target = triggers.get("pull_request_target") if isinstance(triggers, dict) else None
    if not isinstance(triggers, dict) or set(triggers) != {"pull_request_target"}:
        errors.append("must use pull_request_target only")
    elif target != {
        "branches": ["main", "dev"],
        "types": ["opened", "reopened", "synchronize", "edited"],
    }:
        errors.append("pull_request_target scope/order is not exact")
    if parsed.get("permissions") != {
        "actions": "read",
        "contents": "read",
        "issues": "read",
        "pull-requests": "read",
    }:
        errors.append("permissions are not the minimal reviewed set")
    if parsed.get("concurrency") != {
        "group": "pr-spec-contract-${{ github.event.pull_request.number }}",
        "cancel-in-progress": True,
    }:
        errors.append("per-PR cancellation concurrency is not exact")
    jobs = parsed.get("jobs")
    if not isinstance(jobs, dict) or set(jobs) != {"pr-spec-contract"}:
        return errors + ["trusted workflow must contain exactly one reviewed job"]
    job = jobs.get("pr-spec-contract") if isinstance(jobs, dict) else None
    if not isinstance(job, dict):
        return errors + ["trusted job is missing"]
    if (
        set(job) != {"name", "runs-on", "environment", "steps"}
        or job.get("name") != "PR specification contract executor"
        or job.get("runs-on") != "ubuntu-latest"
        or job.get("environment") != "pr-spec-contract"
    ):
        errors.append("trusted job keys/name/runner are not exact")
    steps = job.get("steps")
    if not isinstance(steps, list) or len(steps) != 6 or not all(
        isinstance(step, dict) for step in steps
    ):
        return errors + ["trusted job must contain exactly six reviewed steps"]
    by_name = {step.get("name"): step for step in steps}
    expected_names = [
        "Mint dedicated attestation App token",
        "Authenticate App and mark head attestation pending",
        "Checkout immutable default-branch trust root",
        "Prove the immutable-root contract fails closed",
        "Validate canonical PR metadata and machine receipt",
        "Publish head attestation result",
    ]
    if [step.get("name") for step in steps] != expected_names:
        errors.append("trusted steps are missing, duplicated, added, or reordered")
    app_token = by_name.get("Mint dedicated attestation App token", {})
    if (
        not isinstance(app_token, dict)
        or app_token.get("id") != "app-token"
        or app_token.get("uses")
        != "actions/create-github-app-token@"
        + APPROVED_PRIVILEGED_ACTIONS["actions/create-github-app-token"]
        or app_token.get("with")
        != {
            "app-id": "${{ vars.PR_SPEC_APP_ID }}",
            "private-key": "${{ secrets.PR_SPEC_APP_PRIVATE_KEY }}",
            "owner": "${{ github.repository_owner }}",
            "repositories": "${{ github.event.repository.name }}",
        }
    ):
        errors.append("dedicated App token minting is not exact and repository-scoped")
    checkout = by_name.get("Checkout immutable default-branch trust root", {})
    checkout_with = checkout.get("with") if isinstance(checkout, dict) else None
    if (
        checkout.get("uses")
        != f"actions/checkout@{APPROVED_PRIVILEGED_ACTIONS['actions/checkout']}"
        or not isinstance(checkout_with, dict)
        or checkout_with
        != {
            "ref": "${{ github.workflow_sha }}",
            "fetch-depth": 1,
            "persist-credentials": False,
        }
    ):
        errors.append("checkout is not pinned to the immutable default workflow SHA")
    proof = by_name.get("Prove the immutable-root contract fails closed", {})
    proof_run = proof.get("run", "") if isinstance(proof, dict) else ""
    for marker in (
        "scripts/check-pr-spec-contract.test.mjs",
        '"$tests" -lt 99',
        '"$pass" -ne "$tests"',
    ):
        if marker not in proof_run:
            errors.append(f"immutable-root proof is missing {marker}")
    validation = by_name.get(
        "Validate canonical PR metadata and machine receipt", {}
    )
    if not isinstance(validation, dict) or validation.get("run") != (
        'node scripts/check-pr-spec-contract.mjs --event "$GITHUB_EVENT_PATH"'
    ) or validation.get("env") != {
        "GITHUB_TOKEN": "${{ github.token }}",
        "TRUST_ROOT_SHA": "${{ github.workflow_sha }}",
    }:
        errors.append("live validator command/token binding is not exact")
    for name in (
        "Authenticate App and mark head attestation pending",
        "Publish head attestation result",
    ):
        publisher = by_name.get(name, {})
        script = publisher.get("with", {}).get("script", "") if isinstance(publisher, dict) else ""
        publisher_token = publisher.get("with", {}).get("github-token") if isinstance(publisher, dict) else None
        if (
            publisher.get("uses")
            != f"actions/github-script@{APPROVED_PRIVILEGED_ACTIONS['actions/github-script']}"
            or publisher_token != "${{ steps.app-token.outputs.token }}"
            or "createCommitStatus" not in script
            or re.search(
                r"\b(?:eval|Function|require|fetch)\s*\(|\bimport\s*\(|"
                r"github\.graphql|repos\.getContent|"
                r"git\.(?:getBlob|getTree|getCommit)|issues\.(?:create|update)",
                script,
            )
        ):
            errors.append(f"{name} is not a metadata-only status publisher")
    app_authenticator = by_name.get(
        "Authenticate App and mark head attestation pending", {}
    )
    app_auth_script = (
        app_authenticator.get("with", {}).get("script", "")
        if isinstance(app_authenticator, dict)
        else ""
    )
    for marker in (
        "appId === 15368",
        "GET /apps/{app_slug}",
        "GET /installation/repositories",
        "scope?.total_count !== 1",
        "canonical(app?.permissions) !== canonical(expectedPermissions)",
        "statuses: 'write'",
    ):
        if marker not in app_auth_script:
            errors.append(f"dedicated App authentication is missing {marker}")
    # No shell step may interpolate, fetch, source, or evaluate PR-head bytes.
    for step in steps:
        run = step.get("run")
        if isinstance(run, str) and (
            "pull_request.head" in run
            or "github.head_ref" in run
            or re.search(r"\bgit\s+(?:fetch|checkout|show)\b", run)
            or re.search(r"\b(?:eval|source|require|curl|wget)\b|\bimport\s*\(", run)
        ):
            errors.append("a shell step reads or executes PR-head material")
    return errors


# PR-A / dev PR #295 allocation: at most two version-update PRs in total.
EXPECTED_DEPENDABOT_UPDATES = (
    ("npm", "/", 1),
    ("github-actions", "/", 0),
    ("pub", "/apps/flutter", 1),
    ("pub", "/packages/dart-sdk", 0),
)


def dependabot_cadence_errors(dependabot: str) -> list[str]:
    """INV-VERIFY-050: monthly updates with the exact reviewed two-PR budget."""
    try:
        parsed = parse_workflow_yaml(dependabot)
    except (ValueError, json.JSONDecodeError) as error:
        return [f"invalid YAML: {error}"]
    updates = parsed.get("updates")
    if not isinstance(updates, list) or len(updates) != len(EXPECTED_DEPENDABOT_UPDATES):
        return ["must contain exactly four reviewed version-update entries"]
    errors: list[str] = []
    for index, (block, expected) in enumerate(zip(updates, EXPECTED_DEPENDABOT_UPDATES), start=1):
        ecosystem, directory, limit = expected
        if not isinstance(block, dict):
            errors.append(f"update block {index} is not a mapping")
            continue
        if (block.get("package-ecosystem"), block.get("directory")) != (ecosystem, directory):
            errors.append(f"update block {index} must be {ecosystem} at {directory}")
        if block.get("target-branch") != "dev":
            errors.append(f"update block {index} must target dev")
        schedule = block.get("schedule")
        if not isinstance(schedule, dict) or schedule.get("interval") != "monthly":
            errors.append(f"update block {index} is not exactly monthly")
        actual_limit = block.get("open-pull-requests-limit")
        if type(actual_limit) is not int or actual_limit != limit:
            errors.append(f"update block {index} must set open-pull-requests-limit: {limit}")
    return errors


# INV-VERIFY-050: security scans run only on pushes to main plus manual
# dispatch, except the closed SCAN_PR_TRIGGER_EXCEPTIONS below. The privileged governance verifier's exact trigger contract is
# checked separately (push-to-main plus default-root repository_dispatch).
SCAN_WORKFLOWS = (
    "security.yml",
    "security-scan.yml",
    "nuclei-scan.yml",
    "zap-scan.yml",
    "portal-coverage.yml",
    "gitleaks.yml",
)


# Disclosed, closed exception to the push-to-main-only rule (INV-VERIFY-050):
# these two workflows produce contexts that ruleset 23949090 requires on every
# PR to dev ("Scan for secrets" and "Secret & Credential Scanning"), so each
# keeps one exact `pull_request` trigger until the owner edits the ruleset. The
# value is the exact allowed `pull_request` trigger; adding a file here is a
# governance decision, not a convenience. Stale entries fail the guard.
SCAN_PR_TRIGGER_EXCEPTIONS: dict[str, object] = {
    "gitleaks.yml": None,
    "security-scan.yml": {"branches": ["main", "dev"]},
}


def scan_trigger_errors(workflow: str, name: str | None = None) -> list[str]:
    try:
        parsed = parse_workflow_yaml(workflow)
    except (ValueError, json.JSONDecodeError) as error:
        return [f"invalid YAML: {error}"]
    triggers = parsed.get("on")
    if not isinstance(triggers, dict):
        return ["triggers are not a mapping"]
    errors: list[str] = []
    excepted = name is not None and name in SCAN_PR_TRIGGER_EXCEPTIONS
    expected = {"push", "workflow_dispatch"} | ({"pull_request"} if excepted else set())
    if set(triggers) != expected:
        errors.append(
            "scan triggers must be exactly push-to-main and workflow_dispatch"
            + (" plus the allow-listed pull_request" if excepted else "")
            + f"; found {sorted(triggers)}"
        )
    if triggers.get("push") != {"branches": ["main"]}:
        errors.append("scan push trigger must be exactly branches: [main]")
    if excepted:
        if "pull_request" not in triggers:
            errors.append(
                f"stale allow-list entry: {name} no longer has the pull_request "
                "trigger that produces its ruleset-required context"
            )
        elif triggers["pull_request"] != SCAN_PR_TRIGGER_EXCEPTIONS[name]:
            errors.append(
                f"{name} pull_request trigger must be exactly "
                f"{SCAN_PR_TRIGGER_EXCEPTIONS[name]!r}"
            )
    jobs = parsed.get("jobs")
    if name == "security-scan.yml" and isinstance(jobs, dict):
        for job_id, job in jobs.items():
            if job_id == "secret-scan":
                continue
            condition = job.get("if") if isinstance(job, dict) else None
            if (
                not isinstance(condition, str)
                or re.sub(r"\s+", "", condition.strip().removeprefix("${{").removesuffix("}}"))
                != "github.event_name!='pull_request'"
            ):
                errors.append(
                    f"job {job_id} must set `if: github.event_name != 'pull_request'`; "
                    "only secret-scan may run on pull requests"
                )
    return errors


def gitleaks_job_integrity_errors(workflow: str) -> list[str]:
    """Gitleaks is the compensating secrets control (G-06): its job must stay
    unconditional, independent, blocking and actually invoke the action."""
    try:
        parsed = parse_workflow_yaml(workflow)
    except (ValueError, json.JSONDecodeError) as error:
        return [f"invalid YAML: {error}"]
    jobs = parsed.get("jobs")
    job = jobs.get("gitleaks") if isinstance(jobs, dict) else None
    if not isinstance(job, dict):
        return ["gitleaks job is missing"]
    errors: list[str] = []
    for key in ("if", "needs", "continue-on-error", "strategy", "environment"):
        if key in job:
            errors.append(f"gitleaks job must not set {key}")
    if job.get("name") != "Scan for secrets":
        errors.append("gitleaks job name must be Scan for secrets")
    steps = job.get("steps")
    run_steps = [
        step
        for step in (steps if isinstance(steps, list) else [])
        if isinstance(step, dict)
        and str(step.get("uses", "")).startswith("gitleaks/gitleaks-action@")
    ]
    if len(run_steps) != 1:
        errors.append("gitleaks job must run gitleaks/gitleaks-action exactly once")
    for step in run_steps:
        for key in ("if", "continue-on-error"):
            if key in step:
                errors.append(f"gitleaks action step must not set {key}")
    for step in steps if isinstance(steps, list) else []:
        uses = str(step.get("uses", "")) if isinstance(step, dict) else ""
        if not uses.startswith(("actions/checkout@", "gitleaks/gitleaks-action@")):
            errors.append("gitleaks job must contain only checkout and the gitleaks action")
            break
    return errors


MARKETING_CLAIMS_SPEC = "apps/marketing/e2e/marketing.spec.ts"
MARKETING_CONTRACT_FLOOR = 26
MARKETING_E2E_FLOOR = 20


def marketing_claims_gate_errors(gates: str, spec: str) -> list[str]:
    """INV-TRUTH-028: the gate's exact title must name a live Playwright case."""
    errors: list[str] = []
    titles = re.findall(r"^\s*MARKETING_PUBLIC_CLAIMS_TITLE='([^']+)'$", gates, re.MULTILINE)
    if len(titles) != 1:
        return ["ci-local-gates.sh must define MARKETING_PUBLIC_CLAIMS_TITLE exactly once"]
    title = titles[0]
    live = re.findall(r"^\s*test\('" + re.escape(title) + r"',", spec, re.MULTILINE)
    if len(live) != 1:
        errors.append(
            f"{MARKETING_CLAIMS_SPEC} must declare exactly one live test titled {title!r}; "
            f"found {len(live)}"
        )
    if re.search(r"test\.(?:skip|fixme|only)\('" + re.escape(title), spec):
        errors.append(f"the {title!r} case must not be skipped, fixme'd or focused")
    for name, floor in (
        ("MARKETING_CONTRACT_MIN_TESTS", MARKETING_CONTRACT_FLOOR),
        ("MARKETING_E2E_MIN_TESTS", MARKETING_E2E_FLOOR),
    ):
        match = re.search(rf"^\s*{name}=(\d+)$", gates, re.MULTILINE)
        if not match or int(match.group(1)) < floor:
            errors.append(f"{name} must be at least {floor}")
    return errors


def check_marketing_claims_gate() -> None:
    gates = read("scripts/ci-local-gates.sh")
    spec = read(MARKETING_CLAIMS_SPEC)
    for error in marketing_claims_gate_errors(gates, spec):
        failures.append(f"marketing public-claims gate: {error}")
    title = re.search(r"MARKETING_PUBLIC_CLAIMS_TITLE='([^']+)'", gates)
    if not title:
        return
    quoted = f"test('{title.group(1)}',"
    for label, (mutated_gates, mutated_spec) in {
        "renamed case": (gates, spec.replace(quoted, "test('renamed case',", 1)),
        "skipped case": (gates, spec.replace(quoted, f"test.skip('{title.group(1)}',", 1)),
        "renamed gate title": (
            gates.replace(title.group(1), "another title", 1),
            spec,
        ),
        "lowered contract floor": (
            gates.replace(
                f"MARKETING_CONTRACT_MIN_TESTS={MARKETING_CONTRACT_FLOOR}",
                "MARKETING_CONTRACT_MIN_TESTS=1",
                1,
            ),
            spec,
        ),
    }.items():
        if (mutated_gates, mutated_spec) == (gates, spec) or not marketing_claims_gate_errors(
            mutated_gates, mutated_spec
        ):
            failures.append(f"marketing public-claims gate: hostile {label} mutation passed")


def check_scan_workflow_triggers() -> None:
    for name in SCAN_WORKFLOWS:
        for error in scan_trigger_errors(read(f".github/workflows/{name}"), name):
            failures.append(f"{name}: {error}")
    fixture = read(".github/workflows/gitleaks.yml")
    for error in gitleaks_job_integrity_errors(fixture):
        failures.append(f"gitleaks.yml: {error}")
    for label, mutation in {
        "job if": fixture.replace(
            "  gitleaks:\n", "  gitleaks:\n    if: github.actor == 'owner'\n", 1
        ),
        "job needs": fixture.replace(
            "  gitleaks:\n", "  gitleaks:\n    needs: optional-setup\n", 1
        ),
        "job continue-on-error": fixture.replace(
            "  gitleaks:\n", "  gitleaks:\n    continue-on-error: true\n", 1
        ),
        "step if": fixture.replace(
            "      - name: Run gitleaks\n",
            "      - name: Run gitleaks\n        if: github.actor == 'owner'\n",
            1,
        ),
        "step continue-on-error": fixture.replace(
            "      - name: Run gitleaks\n",
            "      - name: Run gitleaks\n        continue-on-error: true\n",
            1,
        ),
        "job strategy": fixture.replace(
            "  gitleaks:\n",
            "  gitleaks:\n    strategy:\n      matrix:\n        os: [ubuntu-latest]\n",
            1,
        ),
        "job environment": fixture.replace(
            "  gitleaks:\n", "  gitleaks:\n    environment: production\n", 1
        ),
        "renamed job (duplicate-gitleaks)": fixture.replace(
            "  gitleaks:\n", "  duplicate-gitleaks:\n", 1
        ),
        "dynamic job name": fixture.replace(
            "    name: Scan for secrets\n", "    name: ${{ github.event_name }}\n", 1
        ),
        "folded job name": fixture.replace(
            "    name: Scan for secrets\n", "    name: >\n      Scan for secrets\n", 1
        ),
        "flow-style job": (
            "name: hostile\n"
            "on: {pull_request: null}\n"
            'jobs: {"gitleaks": {name: "Scan for secrets", runs-on: ubuntu-latest, '
            'if: false, steps: [{uses: "gitleaks/gitleaks-action@v2", '
            "continue-on-error: true}]}}\n"
        ),
        "duplicated action step": fixture.replace(
            "      - name: Run gitleaks\n",
            "      - uses: gitleaks/gitleaks-action@v2\n      - name: Run gitleaks\n",
            1,
        ),
        # Matched by the action identity, not its ref, so the mutation still
        # removes the step once the action is SHA-pinned (INV-SEC-084).
        "action step removed": re.sub(
            r"^        uses: gitleaks/gitleaks-action@[^\n]*\n",
            "        run: echo skipped\n",
            fixture,
            count=1,
            flags=re.MULTILINE,
        ),
        "injected shell step": fixture.replace(
            "      - name: Run gitleaks\n",
            "      - name: Hostile\n        run: echo ignored\n      - name: Run gitleaks\n",
            1,
        ),
    }.items():
        if mutation == fixture or not gitleaks_job_integrity_errors(mutation):
            failures.append(f"gitleaks.yml: hostile job {label} mutation passed")
    # The guard binds the action identity, so a tag-form ref and a SHA pin with
    # a version comment must be judged alike: accepted while present, refused
    # once removed (INV-SEC-084 pinning must not change INV-SEC-071 coverage).
    action_line = re.compile(r"^(        uses: gitleaks/gitleaks-action@)[^\n]*\n", re.MULTILINE)
    for form, ref in {
        "tag-form": "v2",
        "SHA-pinned": "ff98106e4c7b2bc287b24eaf42907196329070c7 # v2",
    }.items():
        shaped, applied = action_line.subn(rf"\g<1>{ref}\n", fixture, count=1)
        if applied != 1 or gitleaks_job_integrity_errors(shaped):
            failures.append(f"gitleaks.yml: benign {form} action ref was rejected or not applied")
            continue
        removed = action_line.sub("        run: echo skipped\n", shaped, count=1)
        if removed == shaped or not gitleaks_job_integrity_errors(removed):
            failures.append(f"gitleaks.yml: hostile {form} action step removed mutation passed")
    # Syntax that must still be understood as the same unconditional job.
    for label, benign in {
        "quoted job key": fixture.replace("  gitleaks:\n", '  \"gitleaks\":\n', 1),
        "commented job name": fixture.replace(
            "    name: Scan for secrets\n",
            "    name: Scan for secrets # display-name comment\n",
            1,
        ),
    }.items():
        if benign == fixture or gitleaks_job_integrity_errors(benign):
            failures.append(f"gitleaks.yml: benign {label} was rejected or not applied")
    duplicate = fixture.replace("  gitleaks:\n", "  duplicate-gitleaks:\n", 1)
    if not global_job_name_errors(
        {".github/workflows/a.yml": fixture, ".github/workflows/b.yml": duplicate}
    ):
        failures.append("gitleaks.yml: duplicate global job-name mutation passed")
    scan_fixtures = {
        name: read(f".github/workflows/{name}") for name in SCAN_PR_TRIGGER_EXCEPTIONS
    }
    nuclei = read(".github/workflows/nuclei-scan.yml")
    hostile_scan_mutations: list[tuple[str, str, str]] = []  # (file, label, workflow)
    for name, text in scan_fixtures.items():
        hostile_scan_mutations += [
            (name, "schedule", text.replace(
                "  push:\n", "  schedule:\n    - cron: '0 4 * * 1'\n  push:\n", 1
            )),
            (name, "non-main push", text.replace(
                "    branches: [main]\n", "    branches: [main, dev]\n", 1
            )),
            (name, "pull_request_target", text.replace(
                "  push:\n", "  pull_request_target:\n  push:\n", 1
            )),
            (name, "workflow_dispatch removed", text.replace(
                "  workflow_dispatch:\n", "", 1
            )),
        ]
    hostile_scan_mutations += [
        ("gitleaks.yml", "pull_request branch filter added", scan_fixtures["gitleaks.yml"].replace(
            "  pull_request:\n", "  pull_request:\n    branches: [main]\n", 1
        )),
        ("gitleaks.yml", "stale allow-list entry (pull_request removed)", scan_fixtures[
            "gitleaks.yml"
        ].replace("  pull_request:\n", "", 1)),
        ("security-scan.yml", "pull_request narrowed to main", scan_fixtures[
            "security-scan.yml"
        ].replace("    branches: [main, dev]\n", "    branches: [main]\n", 1)),
        ("security-scan.yml", "pull_request branch filter removed", scan_fixtures[
            "security-scan.yml"
        ].replace("  pull_request:\n    branches: [main, dev]\n", "  pull_request:\n", 1)),
        ("security-scan.yml", "stale allow-list entry (pull_request removed)", scan_fixtures[
            "security-scan.yml"
        ].replace("  pull_request:\n    branches: [main, dev]\n", "", 1)),
        ("security-scan.yml", "codeql PR condition removed", scan_fixtures[
            "security-scan.yml"
        ].replace("    if: github.event_name != 'pull_request'\n", "", 1)),
        ("security-scan.yml", "license-check PR condition removed", scan_fixtures[
            "security-scan.yml"
        ].replace(
            "    name: License Compliance\n    if: github.event_name != 'pull_request'\n",
            "    name: License Compliance\n",
            1,
        )),
        ("nuclei-scan.yml", "pull_request added to non-listed scan", nuclei.replace(
            "  push:\n", "  pull_request:\n  push:\n", 1
        )),
        ("nuclei-scan.yml", "listed gitleaks PR shape on non-listed scan", nuclei.replace(
            "  push:\n", "  pull_request:\n    branches: [main, dev]\n  push:\n", 1
        )),
    ]
    originals = {**scan_fixtures, "nuclei-scan.yml": nuclei}
    for name, label, mutation in hostile_scan_mutations:
        if mutation == originals[name] or not scan_trigger_errors(mutation, name):
            failures.append(f"{name}: hostile scan {label} trigger mutation passed")


def check_branch_topology_wiring() -> None:
    e2e = read(".github/workflows/e2e-tests.yml")
    pull_request = indented_block(e2e, "  pull_request:", 2)
    if "branches: [main, dev]" not in pull_request:
        failures.append("e2e-tests.yml: PR trigger must cover main and dev")

    dependabot = read(".github/dependabot.yml")
    update_blocks = re.split(r"(?m)^  - package-ecosystem:", dependabot)[1:]
    if len(update_blocks) != 4:
        failures.append(
            f"dependabot.yml: expected 4 version-update blocks, found {len(update_blocks)}"
        )
    for index, block in enumerate(update_blocks, start=1):
        if not re.search(r'^    target-branch:\s*["\']dev["\']$', block, re.MULTILINE):
            failures.append(
                f"dependabot.yml: update block {index} does not target dev"
            )
    for error in dependabot_cadence_errors(dependabot):
        failures.append(f"dependabot.yml: {error}")
    for label, mutation in {
        "weekly cadence": dependabot.replace('interval: "monthly"', 'interval: "weekly"', 1),
        "raised PR limit": dependabot.replace(
            "open-pull-requests-limit: 1", "open-pull-requests-limit: 10", 1
        ),
        "changed allocation": dependabot.replace(
            "open-pull-requests-limit: 0", "open-pull-requests-limit: 1", 1
        ),
        "non-dev target": dependabot.replace('target-branch: "dev"', 'target-branch: "main"', 1),
        "missing PR limit": dependabot.replace(
            "    open-pull-requests-limit: 1\n", "", 1
        ),
    }.items():
        if mutation == dependabot or not dependabot_cadence_errors(mutation):
            failures.append(f"dependabot.yml: hostile {label} mutation passed")

    release = read("docs/ops/RELEASE_PROCESS.md")
    for marker in (
        "workflow is\n# manual",
        "`feature/*` → `dev` PR",
        "Only `dev` may open a pull request to `main`",
        "dev → main PR",
    ):
        if marker not in release:
            failures.append(f"RELEASE_PROCESS.md: missing release rule {marker!r}")
    if "Triggers staging deploy" in release:
        failures.append(
            "RELEASE_PROCESS.md: incorrectly claims a release push deploys staging"
        )

    contributing = read("CONTRIBUTING.md")
    for marker in (
        "Use the canonical repository",
        "Branch from `dev`",
        "Push and open a PR to `dev`",
        "An urgent production fix is\n   also a `feature/*` branch",
        "use a merge\n   commit for `dev` → `main`",
        "immediate `main` → `dev` reconciliation",
    ):
        if marker not in contributing:
            failures.append(
                f"CONTRIBUTING.md: missing non-contradictory branch rule {marker!r}"
            )
    # Owner decision 2026-09-29: feature/* is the only human work namespace.
    retired_route = re.compile(
        r"git switch -c (?:fix|chore|release|hotfix)/"
        r"|`(?:hotfix|release)/\*` (?:starts|branches|may target|targets)"
        r"|(?:hotfix|release|fix|chore)/\* (?:→|->) (?:dev|main)"
    )
    for name in (
        "CONTRIBUTING.md",
        "README.md",
        "AGENTS.md",
        "CLAUDE.md",
        "docs/ops/RELEASE_PROCESS.md",
        "docs/ops/BRANCHING_STRATEGY.md",
    ):
        if retired_route.search(read(name)):
            failures.append(f"{name}: still documents a retired branch route")
    if not retired_route.search("git switch -c hotfix/critical-fix"):
        failures.append("retired-route documentation mutation passed")
    if "Fork and clone" in contributing:
        failures.append("CONTRIBUTING.md: still advertises the disabled fork route")

    root_rules = {name: read(name) for name in ("AGENTS.md", "CLAUDE.md")}
    branch_sections: dict[str, str] = {}
    for name, rules in root_rules.items():
        match = re.search(
            r"^### Canonical branch topology\n(.*?)(?=^### |^## )",
            rules,
            flags=re.DOTALL | re.MULTILINE,
        )
        if not match:
            failures.append(f"{name}: canonical branch topology section is missing")
            continue
        section = match.group(1).strip()
        branch_sections[name] = section
        for marker in (
            "`main` is the permanent production branch",
            "`dev` is the permanent integration",
            "The only short-lived human branch namespace is `feature/*`",
            "`fix/*`, `chore/*`, `release/*` and `hotfix/*` prefixes are rejected",
            "`dev` → `main` pull request",
            "Only `dev` may open a pull request to `main`",
            "`main` → `dev` reconciliation PR",
            "does not accept fork PRs",
            "docs/ops/BRANCHING_STRATEGY.md",
        ):
            if marker not in section:
                failures.append(f"{name}: branch section is missing {marker!r}")
    if len(set(branch_sections.values())) > 1:
        failures.append("AGENTS.md and CLAUDE.md branch topology sections diverge")
    backend_package = json.loads(read("backend/package.json"))
    backend_scripts = backend_package.get("scripts", {})
    for name, rules in root_rules.items():
        for marker in (
            "pnpm --filter backend start:dev",
            "pnpm --filter backend swagger:export",
            "BrightPath runs NestJS on Vercel (serverless — Render\n  was removed)",
        ):
            if marker not in rules:
                failures.append(f"{name}: runtime command/hosting truth is missing {marker!r}")
        if "BrightPath runs NestJS on Render" in rules:
            failures.append(f"{name}: stale Render hosting claim remains")
    if "start:dev" not in backend_scripts or "swagger:export" not in backend_scripts:
        failures.append(
            "backend/package.json: documented start:dev/swagger:export scripts are absent"
        )

    branching = read("docs/ops/BRANCHING_STRATEGY.md")
    for marker in (
        "stored\nfine-grained personal access token",
        "`Administration: Read and write`",
        "`Actions: Read`",
        "`Contents: Read and write`",
        "`Pull requests: Read`",
        "`Issues: Read and write`",
        "rotate the secret before that\ndate",
        "Repository forking and private-fork workflow execution",
        "environment secret `BRANCH_GOVERNANCE_TOKEN`",
        "one custom deployment branch policy matching exactly `main`",
        "repository-dispatch",
        "pull_request_target` for exactly `opened`, `reopened`,",
        "brightpath-conformance/v3",
        "provenance-preserving two-parent",
        "ADR-004-PROTECTED-BRANCH-GRAPH-PRESERVATION.md",
    ):
        if marker not in branching:
            failures.append(
                f"BRANCHING_STRATEGY.md: missing credential rule {marker!r}"
            )
    if "freshly minted GitHub App token" in branching:
        failures.append(
            "BRANCHING_STRATEGY.md: treats an expiring App token as a stored secret"
        )

    contract_workflow = read(".github/workflows/pr-spec-contract.yml")
    for error in trusted_pr_workflow_errors(contract_workflow):
        failures.append(f"pr-spec-contract.yml: {error}")
    head_checkout = contract_workflow.replace(
        "ref: ${{ github.workflow_sha }}",
        "ref: ${{ github.event.pull_request.head.sha }}",
        1,
    )
    if not trusted_pr_workflow_errors(head_checkout):
        failures.append(
            "pr-spec-contract.yml: hostile head-checkout mutation passed"
        )
    ordinary_pr = contract_workflow.replace(
        "pull_request_target:", "pull_request:", 1
    )
    if not trusted_pr_workflow_errors(ordinary_pr):
        failures.append(
            "pr-spec-contract.yml: self-authorizing pull_request mutation passed"
        )
    privileged_mutations = {
        "mutable checkout ref": contract_workflow.replace(
            f"actions/checkout@{APPROVED_PRIVILEGED_ACTIONS['actions/checkout']}",
            "actions/checkout@v4",
            1,
        ),
        "mutable github-script ref": contract_workflow.replace(
            f"actions/github-script@{APPROVED_PRIVILEGED_ACTIONS['actions/github-script']}",
            "actions/github-script@main",
            1,
        ),
        "mutable App-token action ref": contract_workflow.replace(
            "actions/create-github-app-token@"
            + APPROVED_PRIVILEGED_ACTIONS["actions/create-github-app-token"],
            "actions/create-github-app-token@v3",
            1,
        ),
        "permission expansion": contract_workflow.replace(
            "pull-requests: read", "pull-requests: read\n  statuses: write", 1
        ),
        "GITHUB_TOKEN status publisher": contract_workflow.replace(
            "github-token: ${{ steps.app-token.outputs.token }}",
            "github-token: ${{ github.token }}",
            1,
        ),
        "dedicated environment removal": contract_workflow.replace(
            "    environment: pr-spec-contract\n", "", 1
        ),
        "eval injection": contract_workflow.replace(
            "await github.rest.repos.createCommitStatus({",
            "eval(context.payload.pull_request.title);\n            await github.rest.repos.createCommitStatus({",
            1,
        ),
        "Function injection": contract_workflow.replace(
            "await github.rest.repos.createCommitStatus({",
            "Function(context.payload.pull_request.body)();\n            await github.rest.repos.createCommitStatus({",
            1,
        ),
        "dynamic import injection": contract_workflow.replace(
            "await github.rest.repos.createCommitStatus({",
            "await import(context.payload.pull_request.body);\n            await github.rest.repos.createCommitStatus({",
            1,
        ),
        "API-loaded head code": contract_workflow.replace(
            "await github.rest.repos.createCommitStatus({",
            "await github.rest.repos.getContent({ref: context.payload.pull_request.head.sha});\n            await github.rest.repos.createCommitStatus({",
            1,
        ),
        "extra privileged write": contract_workflow.replace(
            "await github.rest.repos.createCommitStatus({",
            "await github.rest.issues.create({...context.repo, title: 'x'});\n            await github.rest.repos.createCommitStatus({",
            1,
        ),
        "extra shell step": contract_workflow.replace(
            "      - name: Publish head attestation result",
            "      - name: Unexpected\n        run: echo unexpected\n\n      - name: Publish head attestation result",
            1,
        ),
    }
    for label, mutation in privileged_mutations.items():
        if not trusted_pr_workflow_errors(mutation):
            failures.append(
                f"pr-spec-contract.yml: hostile {label} mutation passed"
            )

    template = read(".github/pull_request_template.md")
    for heading in (
        "## Specification clauses",
        "## Committed conformance manifest",
        '"schema": "brightpath-conformance/v3"',
        '"lifecycle"',
        '"acceptance_criterion"',
        '"rollback_containment_or_forward_recovery"',
        '"workflow_blob_sha"',
        '"test_blob_sha"',
        '"expected_failure_sha256"',
        '"run_id"',
        '"job_id"',
        '"check_suite_id"',
    ):
        if heading not in template:
            failures.append(f"pull_request_template.md: missing {heading}")

    contract_test = subprocess.run(
        [
            "node",
            "--test",
            "--test-reporter=tap",
            "scripts/check-pr-spec-contract.test.mjs",
        ],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
    )
    if not node_suite_meets(contract_test, 105):
        failures.append(
            "pr-spec-contract.yml: behavioral contract suite is not 105/105 green"
        )

    maintenance_test = subprocess.run(
        [
            "node",
            "--test",
            "--test-reporter=tap",
            "scripts/branch-governance-maintenance.test.mjs",
        ],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
    )
    if not node_suite_meets(maintenance_test, 25):
        failures.append(
            "branch-governance-maintenance.mjs: behavioral suite is not 25/25 green"
        )


def privileged_action_pin_errors(
    workflow: str, job_id: str
) -> list[str]:
    parsed = parse_workflow_yaml(workflow)
    job = parsed.get("jobs", {}).get(job_id, {})
    steps = job.get("steps", []) if isinstance(job, dict) else []
    errors: list[str] = []
    if not isinstance(steps, list):
        return [f"privileged job {job_id} steps are missing"]
    for step in steps:
        uses = step.get("uses") if isinstance(step, dict) else None
        if not isinstance(uses, str):
            continue
        action, separator, ref = uses.rpartition("@")
        if (
            not separator
            or action not in APPROVED_PRIVILEGED_ACTIONS
            or ref != APPROVED_PRIVILEGED_ACTIONS[action]
            or not re.fullmatch(r"[0-9a-f]{40}", ref)
        ):
            errors.append(f"unapproved or mutable privileged action: {uses}")
    return errors


def trusted_branch_workflow_errors(workflow: str) -> list[str]:
    """Bind the Administration-token workflow to one default-root-only shape."""
    try:
        parsed = parse_workflow_yaml(workflow)
    except (ValueError, json.JSONDecodeError) as error:
        return [f"invalid YAML: {error}"]
    errors: list[str] = []
    normalized = json.dumps(parsed, sort_keys=True, separators=(",", ":"))
    if hashlib.sha256(normalized.encode("utf-8")).hexdigest() != (
        TRUSTED_BRANCH_WORKFLOW_DIGEST
    ):
        errors.append("normalized privileged verifier digest is not reviewed")
    if parsed.get("on") != {
        "schedule": [{"cron": "0 9 * * 1"}],
        "push": {"branches": ["main"]},
        "repository_dispatch": {"types": ["branch_governance_verify"]},
    }:
        errors.append(
            "privileged verifier triggers must be exact weekly schedule, "
            "push-to-main and default-root repository_dispatch only"
        )
    if parsed.get("permissions") != {"contents": "read", "issues": "write"}:
        errors.append("privileged verifier permissions are not exact")
    jobs = parsed.get("jobs")
    if not isinstance(jobs, dict) or set(jobs) != {"check-protection"}:
        return errors + ["privileged verifier must contain exactly one job"]
    job = jobs.get("check-protection")
    if not isinstance(job, dict) or job.get("environment") != "branch-governance":
        errors.append("privileged verifier must use the main-only branch-governance environment")
    return errors


def check_branch_protection_workflow() -> None:
    workflow_name = "branch-protection-check.yml"
    workflow = read(f".github/workflows/{workflow_name}")
    for error in trusted_branch_workflow_errors(workflow):
        failures.append(f"{workflow_name}: {error}")
    for label, mutation in {
        "selectable feature-ref dispatch": workflow.replace(
            "repository_dispatch:\n    types: [branch_governance_verify]",
            "workflow_dispatch:",
            1,
        ),
        "pull-request secret exposure": workflow.replace(
            "  push:\n", "  pull_request:\n  push:\n", 1
        ),
        "schedule removal": workflow.replace(
            "  schedule:\n    - cron: '0 9 * * 1'\n", "", 1
        ),
        "altered schedule": workflow.replace(
            "cron: '0 9 * * 1'", "cron: '* * * * *'", 1
        ),
        "non-main push": workflow.replace(
            "    branches: [main]\n", "    branches: [main, dev]\n", 1
        ),
        "environment removal": workflow.replace(
            "    environment: branch-governance\n", "", 1
        ),
    }.items():
        if not trusted_branch_workflow_errors(mutation):
            failures.append(f"{workflow_name}: hostile {label} mutation passed")
    expected_script_action = (
        "actions/github-script@"
        + APPROVED_PRIVILEGED_ACTIONS["actions/github-script"]
    )
    if privileged_action_pin_errors(workflow, "check-protection"):
        failures.append(
            f"{workflow_name}: privileged verifier action is not pinned to "
            "the approved full commit SHA"
        )
    mutable_action = workflow.replace(expected_script_action, "actions/github-script@v9", 1)
    if not privileged_action_pin_errors(mutable_action, "check-protection"):
        failures.append(f"{workflow_name}: mutable privileged action mutation passed")

    governance_root = json.loads(read(".github/branch-governance-root.json"))
    if governance_root.get("approved_privileged_actions") != APPROVED_PRIVILEGED_ACTIONS:
        failures.append(
            ".github/branch-governance-root.json: privileged action pins drifted"
        )
    if (
        governance_root.get("governance_environment") != "branch-governance"
        or governance_root.get("governance_secret")
        != "BRANCH_GOVERNANCE_TOKEN"
    ):
        failures.append(
            ".github/branch-governance-root.json: environment-secret isolation drifted"
        )
    if governance_root.get("pr_attestation") != {
        "activation_status": "BLOCKED_PENDING_OWNER_CONFIGURATION",
        "environment": "pr-spec-contract",
        "app_id_variable": "PR_SPEC_APP_ID",
        "app_slug_variable": "PR_SPEC_APP_SLUG",
        "private_key_secret": "PR_SPEC_APP_PRIVATE_KEY",
        "forbidden_app_ids": [GITHUB_ACTIONS_APP_ID],
        "required_permissions": {
            "contents": "read",
            "metadata": "read",
            "pull_requests": "read",
            "statuses": "write",
        },
        "required_events": [],
    }:
        failures.append(
            ".github/branch-governance-root.json: dedicated PR App activation template drifted"
        )
    for protected in (
        "scripts/check-pr-spec-contract.mjs",
        "scripts/check-pr-spec-contract.test.mjs",
        "scripts/spec-clause-grammar.mjs",
        "scripts/test-verification-workflow-guards.py",
        ".github/workflows/",
        ".cursor/rules/brightpath-masterpiece.mdc",
        "docs/architecture/ADR/ADR-004-PROTECTED-BRANCH-GRAPH-PRESERVATION.md",
    ):
        if protected not in governance_root.get("protected_paths", []):
            failures.append(
                ".github/branch-governance-root.json: protected closure is "
                f"missing {protected}"
            )
    ruleset_provenance = read(
        "scripts/fixtures/github-ruleset-response.provenance.md"
    )
    for marker in (
        "GET /repos/github/docs/rulesets/19633356",
        "API version: `2022-11-28`",
        "`ignore_approvals_from_contributors`",
        "`require_extra_approval_for_unattributed_changes`",
    ):
        if marker not in ruleset_provenance:
            failures.append(
                "github-ruleset-response.provenance.md: missing live REST "
                f"calibration marker {marker!r}"
            )
    for credential_marker in (
        "HAS_GOVERNANCE_TOKEN: ${{ secrets.BRANCH_GOVERNANCE_TOKEN != '' }}",
        "github-token: ${{ secrets.BRANCH_GOVERNANCE_TOKEN }}",
    ):
        if credential_marker not in workflow:
            failures.append(
                f"{workflow_name}: missing fail-closed credential contract "
                f"{credential_marker}"
            )
    if "BRANCH_GOVERNANCE_TOKEN ||" in workflow:
        failures.append(
            f"{workflow_name}: governance reads fall back to a non-Administration token"
        )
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
        workflow, "      - name: Verify canonical branch governance", 6
    )
    script = literal_block(step, "script")
    if not script:
        failures.append(f"{workflow_name}: github-script body is missing")
        return

    check_declared_check_reachability(script)
    check_branch_topology_wiring()
    if "labels:" in script:
        failures.append(
            f"{workflow_name}: issue upsert assumes repository labels exist"
        )

    valid_solo = valid_governance_scenario()
    valid_team = valid_governance_scenario(team=True)

    missing_dev = clone_scenario(valid_solo)
    del missing_dev["branches"]["dev"]  # type: ignore[index]

    permanent_feature = clone_scenario(valid_solo)
    permanent_feature["branches"]["feature"] = {"name": "feature"}  # type: ignore[index]

    bypass = clone_scenario(valid_solo)
    bypass["rulesetDetails"]["91"]["bypass_actors"] = [  # type: ignore[index]
        {"actor_id": 5, "actor_type": "RepositoryRole", "bypass_mode": "always"}
    ]

    absent_governance_token = clone_scenario(valid_solo)
    absent_governance_token["hasGovernanceToken"] = False
    del absent_governance_token["rulesetDetails"]["91"]["bypass_actors"]  # type: ignore[index]
    absent_governance_token["classicStatus"] = {"main": 403, "dev": 403}

    omitted_bypass_field = clone_scenario(valid_solo)
    del omitted_bypass_field["rulesetDetails"]["91"]["bypass_actors"]  # type: ignore[index]

    classic_protection = clone_scenario(valid_solo)
    classic_protection["classicStatus"]["main"] = 200  # type: ignore[index]

    classic_api_error = clone_scenario(valid_solo)
    classic_api_error["classicStatus"]["dev"] = 503  # type: ignore[index]
    classic_api_error["classicErrors"] = {
        "dev": {"status": 503, "message": "classic API unavailable"}
    }

    wrong_app = clone_scenario(valid_solo)
    scenario_rule(wrong_app, "required_status_checks")["parameters"][  # type: ignore[index]
        "required_status_checks"
    ][0]["integration_id"] = 1  # type: ignore[index]

    wrong_approval = clone_scenario(valid_team)
    scenario_rule(wrong_approval, "pull_request")["parameters"][  # type: ignore[index]
        "required_approving_review_count"
    ] = 0

    missing_check = clone_scenario(valid_solo)
    scenario_rule(missing_check, "required_status_checks")["parameters"][  # type: ignore[index]
        "required_status_checks"
    ].pop()

    unexpected_rule = clone_scenario(valid_solo)
    unexpected_rule["rulesetDetails"]["91"]["rules"].append(  # type: ignore[index]
        {"type": "required_signatures"}
    )

    linear_history_deadlock = clone_scenario(valid_solo)
    linear_history_deadlock["rulesetDetails"]["91"]["rules"].append(  # type: ignore[index]
        {"type": "required_linear_history"}
    )

    unexpected_pull_parameter = clone_scenario(valid_solo)
    scenario_rule(unexpected_pull_parameter, "pull_request")["parameters"][  # type: ignore[index]
        "unreviewed_default"
    ] = True

    missing_pull_parameter = clone_scenario(valid_solo)
    del scenario_rule(missing_pull_parameter, "pull_request")["parameters"][  # type: ignore[index]
        "require_last_push_approval"
    ]

    unexpected_pull_rule_field = clone_scenario(valid_solo)
    scenario_rule(unexpected_pull_rule_field, "pull_request")["enforcement"] = (
        "active"
    )

    code_owner_deadlock = clone_scenario(valid_solo)
    scenario_rule(code_owner_deadlock, "pull_request")["parameters"][  # type: ignore[index]
        "require_code_owner_review"
    ] = True

    last_push_deadlock = clone_scenario(valid_solo)
    scenario_rule(last_push_deadlock, "pull_request")["parameters"][  # type: ignore[index]
        "require_last_push_approval"
    ] = True

    ignored_contributor_approvals = clone_scenario(valid_solo)
    scenario_rule(ignored_contributor_approvals, "pull_request")["parameters"][  # type: ignore[index]
        "ignore_approvals_from_contributors"
    ] = True

    unattributed_deadlock = clone_scenario(valid_solo)
    scenario_rule(unattributed_deadlock, "pull_request")["parameters"][  # type: ignore[index]
        "require_extra_approval_for_unattributed_changes"
    ] = True

    required_reviewer = clone_scenario(valid_solo)
    scenario_rule(required_reviewer, "pull_request")["parameters"][  # type: ignore[index]
        "required_reviewers"
    ] = [{"reviewer": {"id": 7, "type": "Team"}, "minimum_approvals": 1}]

    restricted_dismissal = clone_scenario(valid_solo)
    scenario_rule(restricted_dismissal, "pull_request")["parameters"][  # type: ignore[index]
        "dismissal_restriction"
    ] = {"allowed_actors": [{"id": 7, "type": "User"}], "enabled": True}

    merge_method_missing = clone_scenario(valid_solo)
    scenario_rule(merge_method_missing, "pull_request")["parameters"][  # type: ignore[index]
        "allowed_merge_methods"
    ] = ["squash", "rebase"]

    stale_reviews_retained = clone_scenario(valid_solo)
    scenario_rule(stale_reviews_retained, "pull_request")["parameters"][  # type: ignore[index]
        "dismiss_stale_reviews_on_push"
    ] = False

    creation_check_bypass = clone_scenario(valid_solo)
    scenario_rule(creation_check_bypass, "required_status_checks")["parameters"][  # type: ignore[index]
        "do_not_enforce_on_create"
    ] = True

    unexpected_status_parameter = clone_scenario(valid_solo)
    scenario_rule(
        unexpected_status_parameter, "required_status_checks"
    )["parameters"]["future_default"] = True  # type: ignore[index]

    unexpected_status_check_field = clone_scenario(valid_solo)
    scenario_rule(
        unexpected_status_check_field, "required_status_checks"
    )["parameters"]["required_status_checks"][0]["app_slug"] = "actions"  # type: ignore[index]

    parameterized_deletion = clone_scenario(valid_solo)
    scenario_rule(parameterized_deletion, "deletion")["parameters"] = {}

    unexpected_condition = clone_scenario(valid_solo)
    unexpected_condition["rulesetDetails"]["91"]["conditions"][  # type: ignore[index]
        "repository_name"
    ] = {"include": ["BrightPath"], "exclude": []}

    wrong_refs = clone_scenario(valid_solo)
    wrong_refs["rulesetDetails"]["91"]["conditions"]["ref_name"][  # type: ignore[index]
        "include"
    ] = ["refs/heads/main"]

    duplicate_rulesets = clone_scenario(valid_solo)
    duplicate_rulesets["rulesetSummaries"].append(  # type: ignore[union-attr]
        {"id": 92, "name": "shadow", "target": "branch", "enforcement": "active"}
    )

    unrelated_tag_ruleset = clone_scenario(valid_solo)
    unrelated_tag_ruleset["rulesetSummaries"].append(  # type: ignore[union-attr]
        {"id": 93, "name": "release tags", "target": "tag", "enforcement": "active"}
    )

    active_push_ruleset = clone_scenario(valid_solo)
    active_push_ruleset["rulesetSummaries"].append(  # type: ignore[union-attr]
        {"id": 94, "name": "network push", "target": "push", "enforcement": "active"}
    )

    inherited_canonical = clone_scenario(valid_solo)
    inherited_canonical["rulesetDetails"]["91"]["source_type"] = "Organization"  # type: ignore[index]
    inherited_canonical["rulesetDetails"]["91"]["source"] = "brightpath"  # type: ignore[index]

    bypass_capable_reader = clone_scenario(valid_solo)
    bypass_capable_reader["rulesetDetails"]["91"][  # type: ignore[index]
        "current_user_can_bypass"
    ] = "always"

    wrong_default = clone_scenario(valid_solo)
    wrong_default["repository"]["default_branch"] = "dev"  # type: ignore[index]

    wrong_merge_policy = clone_scenario(valid_solo)
    wrong_merge_policy["repository"]["allow_merge_commit"] = False  # type: ignore[index]

    forks_enabled = clone_scenario(valid_solo)
    forks_enabled["repository"]["allow_forking"] = True  # type: ignore[index]

    fork_workflows_enabled = clone_scenario(valid_solo)
    fork_workflows_enabled["forkPolicy"][  # type: ignore[index]
        "run_workflows_from_fork_pull_requests"
    ] = True

    fork_approval_enabled = clone_scenario(valid_solo)
    fork_approval_enabled["forkPolicy"][  # type: ignore[index]
        "require_approval_for_fork_pr_workflows"
    ] = True

    unrestricted_governance_environment = clone_scenario(valid_solo)
    unrestricted_governance_environment["governanceEnvironment"][  # type: ignore[index]
        "deployment_branch_policy"
    ] = {"protected_branches": True, "custom_branch_policies": False}

    wrong_governance_environment_branch = clone_scenario(valid_solo)
    wrong_governance_environment_branch["governanceBranchPolicies"][  # type: ignore[index]
        "branch_policies"
    ][0]["name"] = "feature/*"  # type: ignore[index]

    repository_governance_secret = clone_scenario(valid_solo)
    repository_governance_secret["repositorySecrets"] = {
        "total_count": 1,
        "secrets": [{"name": "BRANCH_GOVERNANCE_TOKEN"}],
    }

    missing_environment_governance_secret = clone_scenario(valid_solo)
    missing_environment_governance_secret["governanceEnvironmentSecrets"] = {
        "total_count": 0,
        "secrets": [],
    }

    missing_pr_app_config = clone_scenario(valid_solo)
    missing_pr_app_config["prSpecAppId"] = ""
    missing_pr_app_config["prSpecAppSlug"] = ""

    actions_app_spoof = clone_scenario(valid_solo)
    actions_app_spoof["prSpecAppId"] = str(GITHUB_ACTIONS_APP_ID)
    actions_app_spoof["prSpecAppSlug"] = "github-actions"
    actions_app_spoof["repositoryVariables"]["PR_SPEC_APP_ID"]["value"] = str(  # type: ignore[index]
        GITHUB_ACTIONS_APP_ID
    )
    actions_app_spoof["repositoryVariables"]["PR_SPEC_APP_SLUG"][  # type: ignore[index]
        "value"
    ] = "github-actions"
    actions_app_spoof["prAttestationApp"].update(  # type: ignore[union-attr]
        {"id": GITHUB_ACTIONS_APP_ID, "slug": "github-actions"}
    )
    next(
        check
        for check in scenario_rule(actions_app_spoof, "required_status_checks")[
            "parameters"
        ]["required_status_checks"]
        if check["context"] == "PR specification contract"
    )["integration_id"] = GITHUB_ACTIONS_APP_ID

    pat_status_source = clone_scenario(valid_solo)
    pat_status_source["prSpecAppId"] = ""
    next(
        check
        for check in scenario_rule(pat_status_source, "required_status_checks")[
            "parameters"
        ]["required_status_checks"]
        if check["context"] == "PR specification contract"
    )["integration_id"] = -1

    broad_pr_attestation_environment = clone_scenario(valid_solo)
    broad_pr_attestation_environment["prAttestationEnvironment"][  # type: ignore[index]
        "deployment_branch_policy"
    ] = {"protected_branches": True, "custom_branch_policies": False}

    wrong_pr_attestation_environment_branch = clone_scenario(valid_solo)
    wrong_pr_attestation_environment_branch["prAttestationBranchPolicies"][  # type: ignore[index]
        "branch_policies"
    ][0]["name"] = "feature/*"  # type: ignore[index]

    missing_pr_private_key = clone_scenario(valid_solo)
    missing_pr_private_key["prAttestationEnvironmentSecrets"] = {
        "total_count": 0,
        "secrets": [],
    }

    repository_pr_private_key = clone_scenario(valid_solo)
    repository_pr_private_key["repositorySecrets"] = {
        "total_count": 1,
        "secrets": [{"name": "PR_SPEC_APP_PRIVATE_KEY"}],
    }

    mismatched_pr_app_variable = clone_scenario(valid_solo)
    mismatched_pr_app_variable["repositoryVariables"]["PR_SPEC_APP_ID"][  # type: ignore[index]
        "value"
    ] = "7654322"

    overprivileged_pr_app = clone_scenario(valid_solo)
    overprivileged_pr_app["prAttestationApp"]["permissions"][  # type: ignore[index]
        "contents"
    ] = "write"

    inactive_workflow = clone_scenario(valid_solo)
    inactive_workflow["workflowStates"][  # type: ignore[index]
        ".github/workflows/pr-spec-contract.yml"
    ]["state"] = "disabled_manually"

    reconciled_promotion = clone_scenario(valid_solo)
    reconciled_promotion["branches"] = {
        "main": {"name": "main", "commit": {"sha": "b" * 40}},
        "dev": {"name": "dev", "commit": {"sha": "c" * 40}},
    }
    reconciled_promotion["mainAdvancePulls"] = [
        {
            "merged_at": "2026-09-01T10:00:00Z",
            "merge_commit_sha": "d" * 40,
            "base": {"sha": "a" * 40},
            "head": {
                "ref": "dev",
                "sha": "e" * 40,
                "repo": {"full_name": "brightpath/brightpath"},
            },
        }
    ]
    reconciled_promotion["commits"] = {
        "d" * 40: {
            "sha": "d" * 40,
            "parents": [{"sha": "a" * 40}, {"sha": "e" * 40}],
        }
    }
    reconciled_promotion["reconciliationPulls"] = [
        {
            "state": "open",
            "created_at": "2026-09-01T10:01:00Z",
            "base": {"ref": "dev", "sha": "c" * 40},
            "head": {
                "ref": "main",
                "sha": "b" * 40,
                "repo": {"full_name": "brightpath/brightpath"},
            },
        }
    ]
    reconciled_promotion["comparisons"] = {
        f"{'d' * 40}...{'b' * 40}": {"status": "ahead"},
        f"{'b' * 40}...{'c' * 40}": {"status": "diverged"},
    }

    unreconciled_promotion = clone_scenario(reconciled_promotion)
    unreconciled_promotion["reconciliationPulls"] = []

    # The hotfix/* route is retired (owner decision 2026-09-29): an urgent fix
    # is a feature/* branch promoted through dev. A legacy hotfix merge is not
    # a canonical main advance and must not be counted as one.
    retired_hotfix_route = clone_scenario(valid_solo)
    retired_hotfix_route["mainAdvancePulls"] = [
        {
            "merged_at": "2026-09-01T10:00:00Z",
            "merge_commit_sha": "d" * 40,
            "base": {"sha": "a" * 40},
            "head": {
                "ref": "hotfix/auth",
                "sha": "e" * 40,
                "repo": {"full_name": "brightpath/brightpath"},
            },
        }
    ]
    retired_hotfix_route["commits"] = {
        "d" * 40: {
            "sha": "d" * 40,
            "parents": [{"sha": "a" * 40}, {"sha": "e" * 40}],
        }
    }

    maintenance_main_advance = clone_scenario(valid_solo)
    maintenance_head = "f" * 40
    prior_dev = "a" * 40
    maintenance_main_advance["branches"] = {
        "main": {"name": "main", "commit": {"sha": maintenance_head}},
        "dev": {"name": "dev", "commit": {"sha": prior_dev}},
    }
    maintenance_main_advance["comparisons"] = {
        f"{maintenance_head}...{prior_dev}": {"status": "diverged"},
    }
    maintenance_main_advance["reconciliationPulls"] = [{
        "state": "open",
        "created_at": "2026-09-04T12:10:00Z",
        "base": {"ref": "dev", "sha": prior_dev},
        "head": {
            "ref": "main",
            "sha": maintenance_head,
            "repo": {"full_name": "brightpath/brightpath"},
        },
    }]
    unreconciled_maintenance_advance = clone_scenario(maintenance_main_advance)
    unreconciled_maintenance_advance["reconciliationPulls"] = []

    two_cycle_graph = clone_scenario(valid_solo)
    m0, d1, m1, d2, d3, m2, d4 = (character * 40 for character in "1234567")
    two_cycle_graph["branches"] = {
        "main": {"name": "main", "commit": {"sha": m2}},
        "dev": {"name": "dev", "commit": {"sha": d4}},
    }
    two_cycle_graph["mainAdvancePulls"] = [
        {
            "merged_at": "2026-09-03T10:00:00Z",
            "merge_commit_sha": m2,
            "base": {"sha": m1},
            "head": {"ref": "dev", "sha": d3, "repo": {"full_name": "brightpath/brightpath"}},
        },
        {
            "merged_at": "2026-09-01T10:00:00Z",
            "merge_commit_sha": m1,
            "base": {"sha": m0},
            "head": {"ref": "dev", "sha": d1, "repo": {"full_name": "brightpath/brightpath"}},
        },
    ]
    two_cycle_graph["reconciliationPulls"] = [
        {
            "state": "closed", "merged_at": "2026-09-03T10:02:00Z", "created_at": "2026-09-03T10:01:00Z",
            "merge_commit_sha": d4,
            "base": {"ref": "dev", "sha": d3},
            "head": {"ref": "main", "sha": m2, "repo": {"full_name": "brightpath/brightpath"}},
        },
        {
            "state": "closed", "merged_at": "2026-09-01T10:02:00Z", "created_at": "2026-09-01T10:01:00Z",
            "merge_commit_sha": d2,
            "base": {"ref": "dev", "sha": d1},
            "head": {"ref": "main", "sha": m1, "repo": {"full_name": "brightpath/brightpath"}},
        },
    ]
    two_cycle_graph["commits"] = {
        m1: {"sha": m1, "parents": [{"sha": m0}, {"sha": d1}]},
        d2: {"sha": d2, "parents": [{"sha": d1}, {"sha": m1}]},
        m2: {"sha": m2, "parents": [{"sha": m1}, {"sha": d3}]},
        d4: {"sha": d4, "parents": [{"sha": d3}, {"sha": m2}]},
    }
    two_cycle_graph["comparisons"] = {
        f"{m1}...{m1}": {"status": "identical"},
        f"{m2}...{m2}": {"status": "identical"},
        f"{d2}...{d4}": {"status": "ahead"},
        f"{d4}...{d4}": {"status": "identical"},
        f"{m2}...{d4}": {"status": "ahead"},
    }

    squash_second_cycle = clone_scenario(two_cycle_graph)
    squash_second_cycle["commits"][m2]["parents"] = [{"sha": m1}]  # type: ignore[index]

    skipped_first_reconciliation = clone_scenario(two_cycle_graph)
    skipped_first_reconciliation["reconciliationPulls"] = [  # type: ignore[index]
        skipped_first_reconciliation["reconciliationPulls"][0]  # type: ignore[index]
    ]

    branch_api_error = clone_scenario(valid_solo)
    branch_api_error["branchErrors"] = {
        "dev": {"status": 503, "message": "branch service unavailable"}
    }

    collaborator_api_error = clone_scenario(valid_solo)
    collaborator_api_error["collaboratorsError"] = {
        "status": 403,
        "message": "collaborators forbidden",
    }

    ruleset_api_error = clone_scenario(valid_solo)
    ruleset_api_error["rulesetsError"] = {
        "status": 502,
        "message": "rulesets unavailable",
    }

    scenarios: tuple[
        tuple[str, dict[str, object], bool, str | None], ...
    ] = (
        (
            "valid solo-maintainer governance",
            valid_solo,
            False,
            None,
        ),
        (
            "valid team governance",
            valid_team,
            False,
            None,
        ),
        (
            "absent dev ref",
            missing_dev,
            True,
            "Required branch ref dev does not exist",
        ),
        (
            "permanent literal feature branch",
            permanent_feature,
            True,
            "A permanent branch named feature exists",
        ),
        (
            "ruleset bypass actor",
            bypass,
            True,
            "must have no bypass actors",
        ),
        (
            "absent administration credential",
            absent_governance_token,
            True,
            "BRANCH_GOVERNANCE_TOKEN is absent",
        ),
        (
            "bypass field omitted despite credential declaration",
            omitted_bypass_field,
            True,
            "response omitted bypass_actors",
        ),
        (
            "classic protection coexists on main",
            classic_protection,
            True,
            "Classic branch protection exists on main",
        ),
        (
            "classic protection API failure",
            classic_api_error,
            True,
            "Could not prove classic protection is absent on dev",
        ),
        (
            "wrong GitHub Actions App ID",
            wrong_app,
            True,
            "source-bound to App ID 15368",
        ),
        (
            "wrong collaborator-derived approvals",
            wrong_approval,
            True,
            "approval count must be 1",
        ),
        (
            "missing required check",
            missing_check,
            True,
            "must appear exactly once",
        ),
        (
            "unexpected ruleset rule type",
            unexpected_rule,
            True,
            "rule types must be exactly",
        ),
        (
            "linear-history recurrence deadlock",
            linear_history_deadlock,
            True,
            "rule types must be exactly",
        ),
        (
            "unexpected pull-request parameter",
            unexpected_pull_parameter,
            True,
            "Pull-request rule parameters must have exactly",
        ),
        (
            "missing pull-request parameter",
            missing_pull_parameter,
            True,
            "Pull-request rule parameters must have exactly",
        ),
        (
            "unexpected pull-request rule field",
            unexpected_pull_rule_field,
            True,
            "Pull-request rule must have exactly",
        ),
        (
            "solo code-owner-review deadlock",
            code_owner_deadlock,
            True,
            "canonical solo-safe value for require_code_owner_review is false",
        ),
        (
            "solo last-push-review deadlock",
            last_push_deadlock,
            True,
            "canonical solo-safe value for require_last_push_approval is false",
        ),
        (
            "ignored contributor approvals",
            ignored_contributor_approvals,
            True,
            "Contributor approvals are ignored; the canonical solo-safe value for ignore_approvals_from_contributors is false.",
        ),
        (
            "solo unattributed-change approval deadlock",
            unattributed_deadlock,
            True,
            "require_extra_approval_for_unattributed_changes is false",
        ),
        (
            "hidden required reviewer",
            required_reviewer,
            True,
            "Pull-request rule must have no required reviewers",
        ),
        (
            "review dismissal actor restriction",
            restricted_dismissal,
            True,
            "Review dismissal must have no actor restriction",
        ),
        (
            "merge method omitted from pull-request rule",
            merge_method_missing,
            True,
            "allow exactly merge, squash, and rebase methods",
        ),
        (
            "stale reviews survive new commits",
            stale_reviews_retained,
            True,
            "Stale approvals are not dismissed",
        ),
        (
            "status checks bypass branch creation",
            creation_check_bypass,
            True,
            "must also be enforced when refs are created",
        ),
        (
            "unexpected status-check parameter",
            unexpected_status_parameter,
            True,
            "Required-status-checks parameters must have exactly",
        ),
        (
            "unexpected status-check declaration field",
            unexpected_status_check_field,
            True,
            "status-check declaration must have exactly",
        ),
        (
            "parameterless rule grows parameters",
            parameterized_deletion,
            True,
            "deletion rule must have exactly",
        ),
        (
            "unexpected ruleset condition",
            unexpected_condition,
            True,
            "Ruleset conditions must have exactly",
        ),
        (
            "wrong exact ref coverage",
            wrong_refs,
            True,
            "must include exactly refs/heads/main and refs/heads/dev",
        ),
        (
            "multiple active branch rulesets",
            duplicate_rulesets,
            True,
            "Expected exactly one active effective branch ruleset; found 2",
        ),
        (
            "unrelated active tag ruleset",
            unrelated_tag_ruleset,
            False,
            None,
        ),
        (
            "active push ruleset",
            active_push_ruleset,
            True,
            "Active push rulesets conflict",
        ),
        (
            "inherited canonical ruleset",
            inherited_canonical,
            True,
            "must be owned by this repository",
        ),
        (
            "credential can bypass canonical ruleset",
            bypass_capable_reader,
            True,
            "current_user_can_bypass must be never",
        ),
        (
            "wrong repository default branch",
            wrong_default,
            True,
            "default_branch must be main",
        ),
        (
            "repository disables provenance-preserving merge commits",
            wrong_merge_policy,
            True,
            "must enable merge, squash, and rebase",
        ),
        (
            "private repository permits forks",
            forks_enabled,
            True,
            "forking must be disabled",
        ),
        (
            "private-fork workflows enabled",
            fork_workflows_enabled,
            True,
            "disable runs, approval, write tokens, and secrets",
        ),
        (
            "private-fork approval route enabled",
            fork_approval_enabled,
            True,
            "disable runs, approval, write tokens, and secrets",
        ),
        (
            "governance environment permits protected branches broadly",
            unrestricted_governance_environment,
            True,
            "one custom main-only deployment branch policy",
        ),
        (
            "governance environment permits feature refs",
            wrong_governance_environment_branch,
            True,
            "deployment policy must contain exactly branch main",
        ),
        (
            "administration token leaked into repository secrets",
            repository_governance_secret,
            True,
            "must not exist as a repository Actions secret",
        ),
        (
            "governance environment token absent",
            missing_environment_governance_secret,
            True,
            "must contain exactly the BRANCH_GOVERNANCE_TOKEN secret",
        ),
        (
            "dedicated attestation App configuration absent",
            missing_pr_app_config,
            True,
            "PR_SPEC_APP_ID and PR_SPEC_APP_SLUG must identify a dedicated GitHub App",
        ),
        (
            "GitHub Actions App attempts to self-attest",
            actions_app_spoof,
            True,
            "must not use GitHub Actions App ID 15368",
        ),
        (
            "PAT status has no App-bound source",
            pat_status_source,
            True,
            "must identify a dedicated GitHub App",
        ),
        (
            "attestation environment permits protected branches broadly",
            broad_pr_attestation_environment,
            True,
            "PR attestation environment must use one custom main-only deployment branch policy",
        ),
        (
            "attestation environment permits feature refs",
            wrong_pr_attestation_environment_branch,
            True,
            "PR attestation environment deployment policy must contain exactly branch main",
        ),
        (
            "attestation private key absent",
            missing_pr_private_key,
            True,
            "must contain exactly the PR_SPEC_APP_PRIVATE_KEY secret",
        ),
        (
            "attestation private key leaked into repository secrets",
            repository_pr_private_key,
            True,
            "must not exist as a repository Actions secret",
        ),
        (
            "attestation App variable differs from workflow input",
            mismatched_pr_app_variable,
            True,
            "Repository variables differ from the attestation App runtime binding",
        ),
        (
            "attestation App has content write access",
            overprivileged_pr_app,
            True,
            "Dedicated PR attestation App identity, owner, permissions/events are not exact",
        ),
        (
            "required workflow inactive",
            inactive_workflow,
            True,
            "must resolve to an active canonical workflow",
        ),
        (
            "dev promotion tracked by exact reconciliation PR",
            reconciled_promotion,
            False,
            None,
        ),
        (
            "unreconciled dev promotion",
            unreconciled_promotion,
            True,
            "lacks exactly one current open or incorporated provenance-preserving main-to-dev reconciliation PR",
        ),
        (
            "retired hotfix route is not a canonical main advance",
            retired_hotfix_route,
            False,
            None,
        ),
        (
            "maintenance main advance has exact open reconciliation",
            maintenance_main_advance,
            False,
            None,
        ),
        (
            "maintenance main advance is unreconciled",
            unreconciled_maintenance_advance,
            True,
            "Current main is not incorporated into dev and lacks exactly one open reconciliation",
        ),
        (
            "two full release/reconciliation graph cycles",
            two_cycle_graph,
            False,
            None,
        ),
        (
            "second cycle squash loses exact parent provenance",
            squash_second_cycle,
            True,
            "is not a provenance-preserving two-parent merge",
        ),
        (
            "second main advance occurs before first reconciliation",
            skipped_first_reconciliation,
            True,
            "Main advance lacks exactly one reconciliation before the next main advance",
        ),
        (
            "branch API failure",
            branch_api_error,
            True,
            "Could not verify branch ref dev",
        ),
        (
            "collaborator API failure",
            collaborator_api_error,
            True,
            "Could not derive the approval minimum",
        ),
        (
            "ruleset API failure",
            ruleset_api_error,
            True,
            "Could not list repository rulesets",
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
        created = outcome.get("created", [])
        if should_fail and not created:
            failures.append(
                f"{workflow_name}: {label} did not create the remediation issue"
            )
        if not should_fail and created:
            failures.append(
                f"{workflow_name}: {label} created a false remediation issue"
            )
        if any("labels" in issue for issue in created):
            failures.append(
                f"{workflow_name}: {label} created an issue with assumed labels"
            )
        if not should_fail and not outcome.get("info"):
            failures.append(
                f"{workflow_name}: {label} did not report verified protection"
            )

    # Mutation proof: one missing base in the executable declaration must turn
    # an otherwise-valid repository red.
    unreachable_script = script.replace(
        "pull_request_bases: ['main', 'dev']",
        "pull_request_bases: ['main']",
        1,
    )
    if unreachable_script == script:
        failures.append(f"{workflow_name}: reachability mutation did not apply")
    unreachable_outcome, error = run_branch_protection_script(
        unreachable_script, valid_solo
    )
    if error:
        failures.append(f"{workflow_name}: missing reachability mutation: {error}")
    elif unreachable_outcome is not None:
        joined = " ".join(str(item) for item in unreachable_outcome.get("failed", []))
        if "does not declare pull-request reachability" not in joined:
            failures.append(
                f"{workflow_name}: missing reachability declaration passed"
            )

    # Upsert proof: an existing issue is updated, a duplicate is closed, and no
    # new issue (or nonexistent label reference) is introduced.
    repeat_failure = clone_scenario(missing_dev)
    repeat_failure["issues"] = [
        {"number": 4, "title": BRANCH_GOVERNANCE_ISSUE},
        {"number": 9, "title": BRANCH_GOVERNANCE_ISSUE},
        {"number": 10, "title": "unrelated"},
    ]
    repeat_outcome, error = run_branch_protection_script(script, repeat_failure)
    if error:
        failures.append(f"{workflow_name}: issue upsert scenario: {error}")
    elif repeat_outcome is not None:
        if repeat_outcome.get("created"):
            failures.append(f"{workflow_name}: repeat failure created a duplicate issue")
        updates = repeat_outcome.get("updated", [])
        if not isinstance(updates, list) or len(updates) != 2:
            failures.append(
                f"{workflow_name}: repeat failure did not update/close duplicate issues"
            )
        elif (
            updates[0].get("issue_number") != 4
            or updates[0].get("state") != "open"
            or updates[1].get("issue_number") != 9
            or updates[1].get("state") != "closed"
        ):
            failures.append(f"{workflow_name}: issue upsert targeted wrong issues")
        if any("labels" in issue for issue in updates):
            failures.append(f"{workflow_name}: issue upsert assumes labels exist")

    issue_api_error = clone_scenario(missing_dev)
    issue_api_error["issueListError"] = {
        "status": 503,
        "message": "issues unavailable",
    }
    issue_outcome, error = run_branch_protection_script(script, issue_api_error)
    if error:
        failures.append(f"{workflow_name}: issue API failure scenario: {error}")
    elif issue_outcome is not None:
        joined = " ".join(str(item) for item in issue_outcome.get("failed", []))
        if "Could not reconcile the governance issue" not in joined:
            failures.append(f"{workflow_name}: issue API failure did not fail closed")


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
        "src/tests/lib/web-vitals-reporting.test.ts",
        "src/tests/performance/web-vitals.test.ts",
        "src/tests/security/telemetry-off.test.ts",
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
    # Feature 81 FR-007 / US-81.3: `-I` must never stand alone; the parsed
    # result gate binds target, true outcome and a non-empty parsed report.
    verdict_step = indented_block(workflow, "      - name: Evaluate parsed ZAP result", 6)
    if "if: always()" not in verdict_step:
        failures.append("zap-scan.yml: parsed-result gate can be skipped after a scan failure")
    if "python3 scripts/evaluate-scan-result.py" not in verdict_step:
        failures.append("zap-scan.yml: scan verdict is not bound to a parsed result")
    if "ZAP_OUTCOME: ${{ steps.zap.outcome }}" not in verdict_step:
        failures.append("zap-scan.yml: scan verdict ignores the scanner's true outcome")
    if "continue-on-error" in workflow:
        failures.append("zap-scan.yml: continue-on-error suppresses the scanner exit")
    # FR-007 / US-81.3: the verdict script itself must refuse empty, unparsed
    # and off-allowlist results; run its row-named cases, not just its name.
    verdict_selftest = subprocess.run(
        [sys.executable, str(REPO_ROOT / "scripts/test-evaluate-scan-result.py")],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    if verdict_selftest.returncode != 0:
        failures.append(
            "evaluate-scan-result.py: self-test failed: "
            + (verdict_selftest.stdout + verdict_selftest.stderr).strip()[-400:]
        )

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
        failures.append("zap-scan.yml: non-dispatch (push-to-main) target fallback is broken")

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
            f"(table-driven governance scenarios, real-YAML hostile "
            f"reachability mutations, 105 PR-contract cases, and 25 "
            f"maintenance-transaction cases over "
            f"{len(scanned_files)} files)"
        )
        return 0

    check_ts2304_guard()
    check_portal_web_vitals_command()
    check_trigger_contracts()
    check_scan_workflow_triggers()
    check_marketing_claims_gate()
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
