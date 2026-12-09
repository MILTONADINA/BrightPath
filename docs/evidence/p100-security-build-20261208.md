# P100 security-build — repository-only evidence

Task: roadmap item 53, Start-now 12/13/23. This record establishes only the
repository controls described below. It does not mark a preflight, register,
requirement or roadmap row MET, establish convergence, or approve a release.

## Source binding and scope

`git rev-parse HEAD` before the change returned:

    744c0648c6eae4f773729a9765290713aed15eec

The candidate consists of that source commit plus this commit's diff. The
unchanged workflows, Compose models, proxy configurations, existing proof
helpers and fixtures are bound by the source commit. `shasum -a 256` on the
changed executable inputs returned:

    d3dcd9a1391b8e25f9fad10d0ca1394e218f837261f9d922c377944c480ac7a4  scripts/privileged-runner-rule.mjs
    c48aa621443ef57335d9d6aa797e2beac6897374e9cfa93d1566c73752c3a9c2  scripts/privileged-runner-rule.test.mjs
    b5f393d2651a9c478a24fc7fd8a89f11f7290fec0688104ca96bf61137c2d1e8  scripts/security-build-posture.py
    822d5b1ca631805292ed4f14badff434cafd89a2e2c23fb30ffdd620d281de3a  deploy/selfhost/tests/regression.sh

No workflow, shared gate, catalogue, OpenAPI or generated client was edited. No
account settings were inspected or changed. No stack was started, migration
applied or hosted service contacted. Compose rendering uses
`--env-file /dev/null --no-interpolate --no-env-resolution` with only PATH/HOME
supplied; Caddy adaptation uses the cached `caddy:2.10.2-alpine` image with
`--pull=never`, `--network none` and read-only mounts. Existing selected
selfhost regression checks use the checked-in non-secret example template, not a
real `.env`.

## Premise check and bounded change

Already present at the source commit:

- INV-SEC-084: `.github/scripts/test-workflow-supply-chain.py:85` checks
  immutable action references, explicit token permissions, ten hostile canaries
  and a closed exception inventory. Its three `gate-integrity.yml`
  floating-reference exceptions remain: checkout v4, pnpm/action-setup v6,
  setup-node v7. They are not newly introduced exceptions and are not a claim
  that every action is pinned.
- INV-VERIFY-050: the shipped branch governance verifier rejects enabled private
  forking and fork workflow/approval/token/secret forwarding at
  `.github/workflows/branch-protection-check.yml:243-264`; it confines the two
  governance credentials to protected environments at lines 319-323.
- The runner classifier already kept secret-bearing/environment/OIDC jobs off
  shared runners and followed privileged reusable-workflow calls. Its old
  permission classifier, however, treated `contents: write` as non-privileged.
- The selfhost source already has no base host ports, an internal database
  network, loopback Envoy administration and disabled Caddy administration. The
  new proof checks effective base/staging/practice models, including all
  optional profiles, rather than changing already-contained deployments.

Changed behavior:

- Every effective write-token scope now requires a GitHub-hosted runner. A
  job-level permission mapping replaces its workflow mapping; `{}` grants no
  permissions. Privilege carries through reusable calls. Existing hosted jobs
  and secret-free read-only jobs remain admitted by their original boundaries.
- The new workflow proof checks all 28 workflow files using the existing action
  guard and real runner classifier, then runs the actual shipped governance JS
  against one legitimate fixture and eight hostile API scenarios. Each denial
  must include its own expected diagnostic, not merely any error.
- The new network proof renders three effective Compose models; forbids DB,
  REST, proxy or optional-function host publications; restricts local staging
  publications to loopback; rejects host networking, privileged/socket access,
  DB-edge adjacency and lost internal-network flags; checks PostgREST/Envoy
  administration and the two Caddy-adapted configurations and upstream sets.
- Workflow proof is invoked by the existing registered runner test. Network
  proof is invoked by `regression.sh network` and `regression.sh all`, already
  reached through local gate [71]. Existing INV-SEC-087/INV-VERIFY-050 prose and
  the runner runbook name these exact boundaries; no new clause ID was added.

Authorized insecure assertion replacement:

`scripts/privileged-runner-rule.test.mjs:381` previously included
`{ contents: 'write' }` in the zero-refusals loop. That case is now exercised at
lines 387-400 with one shared-runner refusal at both job and workflow level and
an explicit GitHub-hosted admission. The existing zero-refusal assertions remain
for genuinely non-write scopes; no assertion was deleted or skipped.

## Test-first results

1. `node --test --test-concurrency=3 scripts/privileged-runner-rule.test.mjs`
   before the classifier fix: exit 1, 45 tests, 42 pass, 3 fail.

       ✖ privileged: every write-scoped token stays off the shared runner
       runner_test_first_exit=1

   Failures covered ordinary write scope, job mapping replacement and reusable
   privilege propagation. After the fix the same command returned 45 pass, zero
   fail and `runner_fixed_exit=0`. A later corpus test raises the final file
   population to 46.

2. `python3 -B scripts/security-build-posture.py --network --selftest` before
   regression wiring: exit 1.

       FAIL: security-build posture: regression.sh does not dispatch network posture proof
       network_test_first_exit=1

   After wiring it returned `network_fixed_exit=0` and rejected 20 hostile
   network/proxy fixtures.

3. An initial draft wrongly assumed the governance verifier rejects arbitrary
   deployment secrets at repository scope. It does not; this is not its
   contract. The draft run returned exit 1:

       FAIL: security-build posture: hostile governance accepted: repository credential PROD_DATABASE_URL: None

   The corrected proof tests the actual protected governance credential names.
   Production-credential exclusion from shared jobs is a runner source-policy
   claim, not a cloud credential-inventory claim. Real account inventory remains
   G/H. This corrects the premise rather than weakening an existing assertion.

## Guard-removal mutations

All runs below are expected failures (exit 1), not passing checks. In-memory
mutants exist only in that Python process; subsequent fresh processes reload
unaltered disk source. The runner mutant was an actual local source edit and was
restored through a targeted patch before passing verification.

- Action pin guard removed:

      python3 -B -c 'import runpy; m=runpy.run_path(".github/scripts/test-workflow-supply-chain.py"); m["main"].__globals__["pin_errors"]=lambda *args: []; raise SystemExit(m["main"]())'

  Output: `FAIL: canary accepted: floating tag` and
  `FAIL: workflow supply-chain contract (7 violations)`; exit 1.

- Permission guard removed: same command with `permission_errors` replacing
  `pin_errors`. Output: `FAIL: canary accepted: missing top-level permissions`
  and `FAIL: workflow supply-chain contract (3 violations)`; exit 1.

- Network guard removed:

      python3 -B -c 'import runpy; m=runpy.run_path("scripts/security-build-posture.py"); m["network_proof"].__globals__["network_problems"]=lambda *args: []; m["network_proof"](True)'

  Output: `AssertionError: network guard accepted mutant: published db`; exit 1.

- Proxy administration guard removed: same command with `proxy_problems`
  replacing `network_problems`. Output:
  `AssertionError: network guard accepted mutant: volumes/api/envoy/envoy.yaml`;
  exit 1.

- Fork denial removed from the shipped verifier JS, without editing a workflow:

      python3 -B -c 'import runpy; m=runpy.run_path("scripts/security-build-posture.py"); f=m["workflow_proof"]; g=f.__globals__; original=g["load"]
      def load(name,path):
       mod=original(name,path)
       if name=="branch":
        get=mod.verifier_script
        mod.verifier_script=lambda: get().replace("data?.allow_forking !== false","false")
       return mod
      g["load"]=load
      f()'

  Output: `AssertionError: hostile governance accepted: forking enabled: None`;
  exit 1.

- Runner write-scope guard restricted back to `id-token` only at
  `writePermissionIn` (the other write scopes again escape):

      node --test --test-concurrency=3 --test-reporter=tap scripts/privileged-runner-rule.test.mjs

  Output: `# tests 46`, `# pass 43`, `# fail 3`, `runner_mutation_exit=1`.
  Restored the full write-scope check afterward.

## Fresh passing component verification

Each row below was executed in this session and exited 0. These are scoped
component results, not the canonical backend receipt or an all-gates result.

| Command                                                                                                                                            | Exact output line / count                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node --test --test-concurrency=3 --test-reporter=tap scripts/privileged-runner-rule.test.mjs scripts/check-governance-bootstrap-source.test.mjs`  | `# tests 76`; `# pass 76`; `# fail 0`; `runner_restored_exit=0`                                                                                                                                                                           |
| `python3 -B .github/scripts/test-workflow-supply-chain.py`                                                                                         | `PASS: workflow supply-chain contract (28 workflows, 10 hostile canaries rejected)`                                                                                                                                                       |
| `python3 -B scripts/security-build-posture.py --workflows --network --selftest`                                                                    | `PASS: workflow posture (28 workflows; 8 governance denials; cloud settings NOT verified)`; `PASS: network hostile fixtures (20 rejected)`; `security_build_posture_exit=0` (initial passing tree, before exact-diagnostic strengthening) |
| `bash deploy/selfhost/tests/regression.sh 'test_network_posture test_l3_db_isolated_from_edge test_b3_postgrest_not_public test_b5_images_pinned'` | `regression: 4 passed, 0 failed`; `selfhost_selected_exit=0`                                                                                                                                                                              |
| `python3 -B scripts/test-security-workflow-guards.py`                                                                                              | `PASS: security workflow failure and input guards`; `existing_security_guards_exit=0`                                                                                                                                                     |
| `node scripts/check-governance-bootstrap-source.mjs`                                                                                               | `PASS: governance bootstrap source, unfiltered job, and required context`; `governance_source_exit=0`                                                                                                                                     |
| `node --test --test-concurrency=3 scripts/workflow-node-pin.test.mjs scripts/workflow-concurrency-policy.test.mjs`                                 | `ℹ tests 28`; `ℹ pass 28`; `ℹ fail 0`; `workflow_preservation_exit=0`                                                                                                                                                                     |
| `bash -n deploy/selfhost/tests/regression.sh && shellcheck -x deploy/selfhost/tests/regression.sh`                                                 | `shell_lint_exit=0`                                                                                                                                                                                                                       |
| ESLint Node API, existing installed `@eslint/js` recommended config plus Node globals, on the two changed MJS files                                | `JS ESLint: 2 files, 0 errors/warnings`; `js_lint_exit=0`                                                                                                                                                                                 |
| `node scripts/check-spec-traceability.mjs`                                                                                                         | `spec traceability: 413 clauses, 104 gates, 398 mechanical, 13 PROCESS, 0 UNENFORCED, 411 falsifiable / 0 not, 411 justified`; `PASS`; exit 0                                                                                             |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                        | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9237 tenant-scoped calls scanned`; exit 0 (not zero debt)    |
| `node scripts/check-openapi-breaking.mjs`                                                                                                          | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`; exit 0                                                                                                                             |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                  | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`; exit 0 (not zero omissions)                                                                                                              |

Prettier was run through
`npx --no-install prettier --write --range-start ... --range-end ...` on the
changed MJS regions before ESLint, retaining surrounding style. Python syntax
was checked by the file-edit checker. `node --check` on both MJS files and
`git diff --check` returned `syntax_and_diff_exit=0`.

An optional formatter probe returned `No module named black`; nothing was
installed. A later batched verification attempt hit the tool's 300-second kernel
timeout, losing that batch's results. No pass is inferred from that attempt; the
final tree is re-executed through tracked background commands.

The first tracked final-tree process passed the strengthened standalone posture
proof (`restored_posture_exit=0`), but its Node wrapper then failed with
`spawnSync python3 ETIMEDOUT`, `# pass 45`, `# fail 1`, `final_runner_exit=1`.
The scan had been starting Ruby twice per workflow. The correction batches the
unchanged canonical duplicate-key/alias-rejecting AST conversion in one Ruby
invocation and evaluates the existing supply-chain functions against those
parsed objects. It also preserves the exact-occurrence floating-exception check.
The 90-second wrapper deadline and every assertion are unchanged; the failure
was not hidden by raising a timeout or suppressing it.

Final executable tree, after batching, was exercised directly:

| Command                                                                                                | Exact output lines                                                                                                                                                                                                                                                                          | Exit |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `python3 -B scripts/security-build-posture.py --workflows --network --selftest`                        | `PASS: workflow posture (28 workflows; 8 governance denials; cloud settings NOT verified)`; `PASS: network hostile fixtures (20 rejected)`; `PASS: network posture (3 effective Compose models; 2 Envoy admins loopback; 2 Caddy admins disabled; repository-only)`; `final_posture_exit=0` | 0    |
| `node --test --test-concurrency=3 scripts/privileged-runner-rule.test.mjs`                             | `ℹ tests 46`; `ℹ pass 46`; `ℹ fail 0`; `ℹ skipped 0`; `final_runner_exit=0`                                                                                                                                                                                                                 | 0    |
| `node scripts/check-spec-traceability.mjs`                                                             | `PASS`; `final_traceability_exit=0`                                                                                                                                                                                                                                                         | 0    |
| `node scripts/check-openapi-freshness.mjs` (tracked background process, timeout parameter 900 seconds) | `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `openapi_freshness_exit=0`                                                                                                                                                                                       | 0    |

The fork and network guard-removal commands above were replayed on this final
tree. They again produced their expected assertion diagnostics and
`fork_mutation_exit=1` / `network_mutation_exit=1`. Subsequent clean-process
restoration verification follows in the session command log; no mutant was
written to the final tree.

## Remaining boundaries and integration ownership

- Actual repository/private-fork policy, cloud environment restrictions, secret
  custody, production credential inventory, runner VM egress/LAN access and
  deployed firewall/ingress behavior remain G/H. Fixture denials do not prove
  those settings are currently installed. No live configuration is claimed.
- The three existing floating-action exceptions require their coordinated
  protected-workflow/bootstrap-guard maintenance lane. This task does not edit
  `.github/**` and does not claim that residual eliminated.
- Integrator: raise the existing runner proof's declared floor from 42 to its
  actual 46 in shared CI registration. No floor was lowered or baseline raised
  here. Run the full canonical/local-gate battery on the integrated commit; the
  complete backend suite was not run by this worker.
- The existing documented no-new-privileges exception for the database is not
  changed. This proof is not a new general container-user/egress audit.
