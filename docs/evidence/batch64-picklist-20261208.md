# Batch 64 picklist — 2026-12-08

Baseline: `origin/dev` / `HEAD` = `36043c8b9b05448af8c8dd752eaf3ccffccd4adc` after `git fetch origin`.
Assigned branch: `fix/batch64-20261208` (retained as explicitly assigned; not a new branch).

## Phase 1 — no commits

Triage command per ref: `git merge-tree --write-tree --messages origin/dev origin/<branch>`, followed by `git diff --name-only origin/dev <result-tree>`. This computes the squash result without modifying the index/worktree or using the prohibited reset/checkout/restore commands. A result tree equal to dev means ALREADY-ON-DEV; an absent ref means MISSING. All eleven refs exist and all eleven result trees differ from dev (PICK). A conflicted result remains PICK pending the conflict rules.

| Order | Remote branch | Accepted remote SHA | Triage | Phase 2 disposition |
| --- | --- | --- | --- | --- |
| 1 | `origin/docs/def-p08-pqc-assessment-20261207` | `aa74e4f6de3d8af68edf733e7a8fa37fe6a34ce1` | PICK | Pending |
| 2 | `origin/feature/def-t14-mobsf-20261207` | `231472dbc80a0afbc8da7555a1aabfef834ca200` | PICK | Pending |
| 3 | `origin/test/g62-selftest-edge-control-plane-20261204` | `ce6c7396beba94c18ae30533af57db750dd9f994` | PICK | Pending |
| 4 | `origin/test/g62-selftest-deploy-security-guards-20261204` | `f68ab90575a89192af6ca802e61cff889ebe1549` | PICK | Pending |
| 5 | `origin/feature/p47-outcome-claim-scan-20261206` | `8b4207a4b511675c29aeb18aae123d5ae2078424` | PICK | Pending |
| 6 | `origin/ops/def-strix-qwen-20261207` | `5cf18e1f43ed810108e77cc6d72236b42a95618e` | PICK | Pending |
| 7 | `origin/docs/def-p05-gap-items-status-20261207` | `de7ffc2bdb9ea4cc92a3ada5967215598e9230d6` | PICK | Pending |
| 8 | `origin/feature/def-t16-crowdsec-20261207` | `8eb8801b4aeb80986ad5c2c8c4124570be63b455` | PICK | SKIPPED: required `deploy/**` changes are outside the job's allowed path globs. No partial branch import. |
| 9 | `origin/salvage/pf-g5-8-unsaved-input-20261206` | `a3ec0e064c5f49ca422754ee2b25767018bd5f42` | PICK | Pending: preview reports `CONFLICT (content): Merge conflict in docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`; preserve the union of clauses. |
| 10 | `origin/ops/def-artex-qwen-20261207` | `df74b335a1c3ecde4d1022185564859865cb1696` | PICK | Pending |
| 11 | `origin/fix/sec-016-agent-config-20261206` | `cf9b71cff3e352341cc3d772b47a303272145ad6` | PICK | SKIPPED: required `.codex/config.toml`, `.codex/hooks.json`, `.mcp.json` changes are outside the job's allowed path globs. Preview also reports `CONFLICT (content): Merge conflict in docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`; branch not imported. |

## Verification boundary

Only bounded, local assembly verification is authorized. No full backend/portal/Flutter suite, Docker-dependent proof, deployment, migration apply, live provider access, secrets access, push or GitHub write. Historical evidence imported with a branch is not a test run in this assembly session. Every third squash and the final assembled tree receive the requested local checks; results and any assembly repairs will be recorded below.
