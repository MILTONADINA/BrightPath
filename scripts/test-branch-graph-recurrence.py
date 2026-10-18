#!/usr/bin/env python3
"""Exercise the shipped branch verifier against two complete graph cycles."""
from __future__ import annotations
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

REPO_ROOT = Path(__file__).resolve().parents[1]
PRE_472C6BE50_WORKFLOW_SHA256 = 'ca065b0bbcc7a18dad7afc4df20b89e8a5e49bb77d4a965edb04a2f3c7a93a75'
RULESET_REST_FIXTURE = json.loads((REPO_ROOT / 'scripts/fixtures/github-ruleset-response.json').read_text())
GITHUB_ACTIONS_APP_ID = 15368
DEDICATED_PR_APP_ID = 7_654_321
DEDICATED_PR_APP_SLUG = 'brightpath-pr-spec-attestor'
EXPECTED_BRANCH_CHECK_SOURCES = (
    ('Local gates (mirror of scripts/ci-local-gates.sh)', '.github/workflows/code-quality-gates.yml', 'local-gates-mirror', 'Local gates (mirror of scripts/ci-local-gates.sh)'),
    ('Edge functions (Deno)', '.github/workflows/code-quality-gates.yml', 'edge-function-tests', 'Edge functions (Deno)'),
    ('OpenAPI spec freshness', '.github/workflows/code-quality-gates.yml', 'openapi-freshness', 'OpenAPI spec freshness'),
    ('God-file line limits', '.github/workflows/code-quality-gates.yml', 'god-files', 'God-file line limits'),
    ('No unbounded Prisma queries', '.github/workflows/code-quality-gates.yml', 'unbounded-queries', 'No unbounded Prisma queries'),
    ('sast-semgrep', '.github/workflows/security.yml', 'sast-semgrep', 'sast-semgrep'),
    ('Secret & Credential Scanning', '.github/workflows/security-scan.yml', 'secret-scan', 'Secret & Credential Scanning'),
    ('Scan for secrets', '.github/workflows/gitleaks.yml', 'gitleaks', 'Scan for secrets'),
    ('Enforcement machinery', '.github/workflows/gate-integrity.yml', 'gate-integrity', 'Enforcement machinery'),
    ('PR specification contract', '.github/workflows/pr-spec-contract.yml', 'pr-spec-contract', 'PR specification contract executor'),
)
EXPECTED_BRANCH_CHECKS = tuple(source[0] for source in EXPECTED_BRANCH_CHECK_SOURCES)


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
        "hotfixPulls": [],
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


def pull_request_parameters(scenario: dict[str, object]) -> dict[str, object]:
    rules = scenario['rulesetDetails']['91']['rules']
    return next(rule['parameters'] for rule in rules if rule['type'] == 'pull_request')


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
        ? (scenario.hotfixPulls ?? [])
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

def verifier_script(source: str | None = None) -> str:
    parser = "require 'json'; require 'psych'; value = Psych.safe_load(STDIN.read, aliases: false); STDOUT.write(JSON.generate(value))"
    workflow_source = source if source is not None else (REPO_ROOT / '.github/workflows/branch-protection-check.yml').read_text()
    result = subprocess.run(['ruby', '-e', parser], input=workflow_source, text=True, capture_output=True)
    if result.returncode:
        raise AssertionError(f'verifier YAML did not parse: {result.stderr}')
    workflow = json.loads(result.stdout)
    steps = workflow['jobs']['check-protection']['steps']
    script = next(step['with']['script'] for step in steps if step.get('name') == 'Verify canonical branch governance')
    if 'Main advance lacks exactly one reconciliation before the next main advance' not in script:
        raise AssertionError('shipped verifier recurrence logic is absent')
    return script


def two_cycle_scenario() -> dict[str, object]:
    scenario = valid_governance_scenario()
    m0, d1, m1, d2, d3, m2, d4 = (character * 40 for character in '1234567')
    scenario['branches'] = {
        'main': {'name': 'main', 'commit': {'sha': m2}},
        'dev': {'name': 'dev', 'commit': {'sha': d4}},
    }
    repo = {'full_name': 'brightpath/brightpath'}
    scenario['hotfixPulls'] = [
        {'merged_at': '2026-09-03T10:00:00Z', 'merge_commit_sha': m2, 'base': {'sha': m1}, 'head': {'ref': 'dev', 'sha': d3, 'repo': repo}},
        {'merged_at': '2026-09-01T10:00:00Z', 'merge_commit_sha': m1, 'base': {'sha': m0}, 'head': {'ref': 'dev', 'sha': d1, 'repo': repo}},
    ]
    scenario['reconciliationPulls'] = [
        {'state': 'closed', 'merged_at': '2026-09-03T10:02:00Z', 'created_at': '2026-09-03T10:01:00Z', 'merge_commit_sha': d4, 'base': {'ref': 'dev', 'sha': d3}, 'head': {'ref': 'main', 'sha': m2, 'repo': repo}},
        {'state': 'closed', 'merged_at': '2026-09-01T10:02:00Z', 'created_at': '2026-09-01T10:01:00Z', 'merge_commit_sha': d2, 'base': {'ref': 'dev', 'sha': d1}, 'head': {'ref': 'main', 'sha': m1, 'repo': repo}},
    ]
    scenario['commits'] = {
        m1: {'sha': m1, 'parents': [{'sha': m0}, {'sha': d1}]},
        d2: {'sha': d2, 'parents': [{'sha': d1}, {'sha': m1}]},
        m2: {'sha': m2, 'parents': [{'sha': m1}, {'sha': d3}]},
        d4: {'sha': d4, 'parents': [{'sha': d3}, {'sha': m2}]},
    }
    scenario['comparisons'] = {
        f'{m1}...{m1}': {'status': 'identical'},
        f'{m2}...{m2}': {'status': 'identical'},
        f'{d2}...{d4}': {'status': 'ahead'},
        f'{d4}...{d4}': {'status': 'identical'},
        f'{m2}...{d4}': {'status': 'ahead'},
    }
    return scenario


def main() -> None:
    script = verifier_script()
    good = two_cycle_scenario()
    cases = [
        ('two complete release/reconciliation cycles', good, None),
    ]
    for label, sha, expected in [
        ('first main advance squashed', '3' * 40, 'provenance-preserving'),
        ('first reconciliation squashed', '4' * 40, 'Main advance lacks exactly one reconciliation before the next main advance'),
        ('second main advance squashed', '6' * 40, 'provenance-preserving'),
        ('second reconciliation squashed', '7' * 40, 'Latest merged main advance lacks exactly one current open or incorporated provenance-preserving'),
    ]:
        bad = clone_scenario(good)
        bad['commits'][sha]['parents'] = bad['commits'][sha]['parents'][:1]
        cases.append((label, bad, expected))
    skipped = clone_scenario(good)
    skipped['reconciliationPulls'] = skipped['reconciliationPulls'][:1]
    cases.append(('first reconciliation skipped', skipped, 'Main advance lacks exactly one reconciliation before the next main advance'))
    for label, scenario, expected in cases:
        outcome, error = run_branch_protection_script(script, scenario)
        if error:
            raise AssertionError(f'{label}: {error}')
        failures = outcome['failed']
        if expected is None and failures:
            raise AssertionError(f'{label}: expected pass, got {failures}')
        if expected is not None and not any(expected in message for message in failures):
            raise AssertionError(f'{label}: expected refusal containing {expected}, got {failures}')
        print(f'PASS: {label}')

    # The fixture retains GitHub's explicit REST shape. Exercise the two
    # observed omissions without weakening exact keys or the approval floor.
    team = clone_scenario(good)
    team['collaborators'].append({
        'login': 'reviewer', 'type': 'User', 'permissions': {'push': True},
    })
    pull_request_parameters(team)['required_approving_review_count'] = 1

    def check_parameters(label, baseline, change, expected):
        scenario = clone_scenario(baseline)
        change(pull_request_parameters(scenario))
        outcome, error = run_branch_protection_script(script, scenario)
        if error:
            raise AssertionError(f'{label}: {error}')
        failures = outcome['failed']
        if expected is None and failures:
            raise AssertionError(f'{label}: expected pass, got {failures}')
        if expected is not None and not any(expected in message for message in failures):
            raise AssertionError(f'{label}: expected refusal containing {expected}, got {failures}')

    check_parameters('solo omitted dismissal', good,
                     lambda p: p.pop('dismissal_restriction'), None)
    check_parameters('solo omitted contributor setting', good,
                     lambda p: p.pop('ignore_approvals_from_contributors'), None)
    check_parameters('solo omitted both optional fields', good,
                     lambda p: (p.pop('dismissal_restriction'),
                                p.pop('ignore_approvals_from_contributors')), None)
    check_parameters('team omitted dismissal with explicit contributor false', team,
                     lambda p: p.pop('dismissal_restriction'), None)
    check_parameters('team omitted contributor setting', team,
                     lambda p: p.pop('ignore_approvals_from_contributors'),
                     'Omitted contributor-approval setting')
    check_parameters('solo live approval count is not zero', good,
                     lambda p: (p.pop('ignore_approvals_from_contributors'),
                                p.update(required_approving_review_count=1)),
                     'Omitted contributor-approval setting')

    for value in (True, None, 'false', {}):
        check_parameters(f'bad explicit contributor setting {value!r}', good,
                         lambda p, v=value: p.update(ignore_approvals_from_contributors=v),
                         'Contributor approvals are ignored; the canonical solo-safe value for ignore_approvals_from_contributors is false.')
    for value, expected in (
        (None, 'Review-dismissal restriction'),
        (True, 'Review-dismissal restriction'),
        ({}, 'Review-dismissal restriction'),
        ({'enabled': True, 'allowed_actors': []}, 'Review dismissal must have no actor restriction'),
        ({'enabled': False, 'allowed_actors': [{'actor_id': 7}]}, 'Review dismissal must have no actor restriction'),
        ({'enabled': False, 'allowed_actors': [], 'unknown': False}, 'Review-dismissal restriction'),
    ):
        check_parameters(f'bad explicit dismissal {value!r}', good,
                         lambda p, v=value: p.update(dismissal_restriction=v), expected)
    for value in (True, None, 'false'):
        check_parameters(f'bad explicit unattributed approval {value!r}', good,
                         lambda p, v=value: p.update(require_extra_approval_for_unattributed_changes=v),
                         'require_extra_approval_for_unattributed_changes')
    check_parameters('missing unattributed approval setting', good,
                     lambda p: p.pop('require_extra_approval_for_unattributed_changes'),
                     'require_extra_approval_for_unattributed_changes')
    check_parameters('unknown pull-request rule parameter', good,
                     lambda p: p.update(unknown_policy=False),
                     'Pull-request rule parameters must have exactly')

    # Prove the source regression: before 472c6be50 the live GitHub response
    # omitted this disabled field, while the verifier still required it.
    old_workflow = (REPO_ROOT / 'scripts/fixtures/branch-protection-check.pre-472c6be50.yml').read_bytes()
    if hashlib.sha256(old_workflow).hexdigest() != PRE_472C6BE50_WORKFLOW_SHA256:
        raise AssertionError('historical branch-protection fixture SHA-256 mismatch')
    old_script = verifier_script(old_workflow.decode('utf-8'))
    omitted_dismissal = clone_scenario(good)
    pull_request_parameters(omitted_dismissal).pop('dismissal_restriction')
    old_outcome, error = run_branch_protection_script(old_script, omitted_dismissal)
    if error:
        raise AssertionError(f'old verifier harness failed: {error}')
    old_failures = old_outcome['failed']
    if not any('Pull-request rule parameters must have exactly' in message for message in old_failures):
        raise AssertionError(f'old verifier did not reject the omitted field: {old_failures}')
    print(f'EXPECTED FAILURE (472c6be50^ verifier): {old_failures[0]}')
    current_outcome, error = run_branch_protection_script(script, omitted_dismissal)
    if error:
        raise AssertionError(f'current verifier harness failed: {error}')
    if current_outcome['failed']:
        raise AssertionError(
            f"current verifier rejected the omitted field: {current_outcome['failed']}"
        )
    print('PASS: current verifier accepts the same omitted GitHub field')


if __name__ == '__main__':
    main()
