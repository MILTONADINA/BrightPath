REPAIR b9: 0 blockers fixed, 1 should-fix fixed, 1 left (finding 2: the canary needs the self-hosted runners; exact commands committed); decisions needed: run the canary before merging B9; accept the hosted advisor-gate run that a schema-validation dispatch also starts

BASE: feature/b80-cloud6-b9-20261218 at b57669d9e. DELIVER: feature/b80-cloud7-repair-b9-20261218 (head: see `git log`;
this file is in the last commit). Verdict: origin/feature/b80-cloud3-verdict-b9-20261217 docs/evidence/verdicts/b9.md.

Findings:
1. should-fix, missing report and canary -> FIXED. Reproduced: `ls docs/evidence/cloud-reports | grep -i b9` was empty.
   Added docs/evidence/cloud-reports/b80-cloud6-b9-20261218.md (reconstructed from the commit and the verdict, marked so)
   and b80-cloud6-b9-20261218-canary.md (exact coordinator commands: routing variable, image rebuild, psql 16, docker CLI,
   job-started hook, two same-kind jobs at once per workflow, then one of each, per-run evidence greps, daemon cleanup).
2. should-fix, neither routed job has run -> LEFT. No Docker daemon or runner host in the cloud. Safe default kept:
   the code routing stays, the claim stays NOT_PROVEN, and the canary file says do not merge before it passes.
5. note, PORT_LINE would rewrite a future [auth.email.smtp] port -> FIXED (commit c4b75a0f5). rewriteConfig rewrites port
   keys only in LOCAL_BIND_SECTIONS (analytics, api, db, db.pooler, edge_runtime, inbucket, studio) and refuses any other,
   sectionless included, naming it. INV-VERIFY-225 normative and Falsified-by text extended (same clause id).
   The refusal test's fixtures now put their port keys under [db]; all assertions and messages unchanged.
   New test also proves every port key of the committed config.toml sits in a local-bind section. Floor 12 -> 13
   (ci-local-gates.sh and workflow-guard-tests.yml), each floor line still followed by its own status line.
5b. note, freePorts release race -> listed, not changed: fails closed (bind error), per the verdict.
6. note, psql -f per file vs one transaction -> no divergence found by the reviewer; nothing to repair.
7. note, INV-VERIFY-226 tests psql only -> listed. The docker CLI comes from the base image; adding it to the hook is a
   runner behaviour change I cannot test here. The canary now checks `docker --version` in the image.
Clause ids: no new ids; INV-VERIFY-225 edited in place, no collision (verdict checked 224..226).

Commands (exit, last line):
- node --test scripts/ci/shared-daemon-ci-jobs.test.mjs -> 0, `# pass 13` (floor 13 = real)
- node --test scripts/privileged-runner-rule.test.mjs -> 0, `# pass 53`
- python3 scripts/test-verification-workflow-guards.py --selftest -> 0, `PASS: branch-protection verifier selftest (...)`
- python3 .github/scripts/test-workflow-supply-chain.py -> 0, `PASS: workflow supply-chain contract (28 workflows, ...)`
- python3 scripts/test-schema-validation-guards.py -> 0, `PASS: migration-derived Supabase types are a failing freshness gate`
- node --test workflow-node-pin (17), script-tests-registered (12), check-governance-bootstrap-source (34),
  ci/install-playwright-chromium (16), agent-runner-permissions (20), g62-schema-validation (1) -> all exit 0
- node scripts/check-agent-runner-permissions.mjs -> 0, `PASS: agent/runner inventory (42 sources, ...)`
- node scripts/check-spec-traceability.mjs -> 0, `PASS`; bash -n scripts/ci-local-gates.sh -> 0

Mutation proofs (restored by copying the saved file back; tests pass again, exit 0, `# pass 13`):
- R1 delete the `unclassified.length` throw -> exit 1, `not ok 3 - rewriteConfig refuses a port key outside the local-bind sections`
- R2 drop 'db' from LOCAL_BIND_SECTIONS -> exit 1, tests 1, 2, 3 and 5 fail

Could not run in the cloud: both routed jobs, the 734-migration replay, seed.ts on PostgreSQL 17, the image build,
the Supabase CLI stack, scripts/local-actions-runner.test.mjs (needs Docker), python3 scripts/test-verification-workflow-guards.py
without --selftest (gitleaks/semgrep absent, per the verdict).

Decisions for the CTO:
- Merge gate: run docs/evidence/cloud-reports/b80-cloud6-b9-20261218-canary.md on the runner host before merging B9.
- A schema-validation.yml dispatch also starts advisor-gate on ubuntu-latest with SUPABASE_ACCESS_TOKEN (read-only advisor
  query against the hosted project; it already runs on every push to dev/main). Accept, or skip that workflow's dispatch.

LESSONS:
- port rewrite keyed on the key name, not its meaning | closed LOCAL_BIND_SECTIONS, refuse the rest | supabase-job-stack.mjs
  PORT_LINE matched any `*port` key in any section | committed-config walk test: every port key must be a classified local
  bind, so a new key fails CI before it is rewritten | R1, R2
- pnpm deps absent in a fresh cloud checkout made check-spec-traceability.mjs fail with ERR_MODULE_NOT_FOUND (typescript) |
  ran the RULES.md install line | environment, not a repo defect | none: RULES.md already names the install step | n/a
