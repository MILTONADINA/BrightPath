# Secret history scan record

Scope: roadmap item 46, security programme. Status: internally verified, not
independently verified. This is one scan by one tool run by the maintainers; no
third party has reviewed it.

## Run

| Field | Value |
| --- | --- |
| Tool | gitleaks 8.30.1 |
| Date | 2026-12-12 |
| Source | checkout at `a764672677` (the `dev` head this branch started from); the tool's default log options cover every ref in this repository |
| Command | `gitleaks git --redact --no-banner --report-format json --report-path <scratch>/gitleaks-history-i46.json` |
| Config | the committed `.gitleaks.toml` (default rules plus its existing allowlists). Its allowlists hide some paths and regex shapes, so the totals below are the post-allowlist figure. This record adds no ignore entry. |
| Commits scanned | 11,188 as the tool reports it. `git rev-list --count --no-merges --all` is 11,257; the 69-commit gap was not investigated. |
| Tool warning | exhaustive rename detection was skipped because the history has too many files (`diff.renameLimit`); content moved by renames may be scanned less completely |
| Report | redacted JSON kept outside the repository. No secret value was printed, copied or committed here. |

Classification used only the file path, the rule id, the variable or key name,
and non-secret facts about the match shape (for a JWT, its public `role` and
`iss` claims; for a database URL, whether the host is a pooler host and the
password is a literal). It did not test any credential against any service.

## Totals

| Rule | Findings |
| --- | ---: |
| aws-access-token | 1 |
| database-uri-with-password | 28 |
| generic-api-key | 46 |
| jwt | 22 |
| stripe-access-token | 2 |
| Total | 99 |

| Classification | Findings | Meaning |
| --- | ---: | --- |
| REAL | 35 | real credential: a go-live rotation item (34 are in SEC-094) |
| FIXTURE | 34 | test or CI value, decided by path and variable name |
| PUBLIC | 22 | public by design (anon or publishable key, public key fingerprint) |
| PLACEHOLDER | 4 | placeholder or local-development stack value |
| NOT-A-SECRET | 4 | false positive (content hash, prose, badge URL) |
| Total | 99 | |

## Real credentials

35 findings are classed REAL:

- 28 `database-uri-with-password` findings (pooler host, literal password) in old debug and one-off scripts under `backend/` and `scripts/`, and in a tracked copy of `.claude/settings.local.json`. Authored 2026-02-24 to 2026-06-03.
- 6 `jwt` findings that are `service_role` tokens carrying a project reference, in these files: `backend/fix_user_roles.mjs`, `scripts/fix_user_roles.ts`, `scripts/manual_apply_lite.mjs`, `scripts/query-logs.mjs`, `scripts/setup_admin_dashboard.mjs`, `scripts/verify_rpc.mjs`.
- 1 `generic-api-key` finding for an `sb_secret_` key in `docs/archive/ENV-LOCAL-UPDATE.md`.

These are, by file context, credentials of the paused hosted project. The security-ledger finding SEC-094 (not
clause INV-SEC-094, which is an unrelated email-verification budget) tracks the first 34 (the ledger lives in the security lab, outside
this repository: `security-lab/findings/FINDINGS-LEDGER.md`, row SEC-094:
"OPEN, deployment-only", go-live uses a fresh managed project and fresh keys).
The `sb_secret_` key is not in the SEC-094 row; it is recorded in `docs/security/SECRET_HISTORY_PURGE.md`
(2026-06-04) as already disabled. Nothing in this run re-tested its status.

Owner ruling for item 46: no history rewrite. This record does not rewrite
history, and none of these credentials is claimed to be rotated by this
document. Rotation or replacement is a go-live item under SEC-094.
Three of the files that held them (`backend/fix_user_roles.mjs`,
`scripts/setup_admin_dashboard.mjs`, `scripts/verify_rpc.mjs`) are still in the
tree as files; whether the current text still holds a credential was not
re-checked here.

## Limits of this record

- A value-level check of the FIXTURE rows was not made; they are classed from path and key name. The CI-workflow rows in particular are classed on the variable name (`VITE_STORAGE_ENCRYPTION_KEY`), which a reviewer should confirm against the value.
- The scan reads the refs of this local repository. Other clones and the hosted remote were not scanned.
- Findings hidden by the committed allowlist are not counted.
- Scanning the working tree (`gitleaks dir`) is a different check and was not part of this record.

## Findings

One row per finding. Commit is the first 10 characters of the commit id.

| Rule | File | Commit | Date | Class |
| --- | --- | --- | --- | --- |
| database-uri-with-password | `.claude/settings.local.json` | cc4b6ac8e2 | 2026-03-25 | REAL |
| database-uri-with-password | `.claude/settings.local.json` | a6f1089cd4 | 2026-06-03 | REAL |
| database-uri-with-password | `.claude/settings.local.json` | a6f1089cd4 | 2026-06-03 | REAL |
| database-uri-with-password | `backend/check_onboarding_db.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `backend/debug_admin_role.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `backend/debug_stats.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `backend/debug_user_profile.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `backend/raw_update_profile.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `backend/scripts/grant_admin_role.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `backend/verify_academic.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `backend/verify_students.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/assign_school_admin.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/check_profile_status_final.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/check_public_users.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/check_roles.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/check_schema.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/check_user_roles_db.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/create_school_data.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/debug_roles_logic.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/debug_stats.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/fix_admin_data.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/fix_profile_only.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/fix_roles_strict.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/kill_db_connections.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/link_organization.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/pg_apply.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/setup_admin_dashboard_pg.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| database-uri-with-password | `scripts/verify_users_query.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| generic-api-key | `docs/archive/ENV-LOCAL-UPDATE.md` | 03d276140e | 2025-12-04 | REAL |
| jwt | `backend/fix_user_roles.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| jwt | `scripts/fix_user_roles.ts` | a596ec9540 | 2025-12-10 | REAL |
| jwt | `scripts/manual_apply_lite.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| jwt | `scripts/query-logs.mjs` | 69f009266f | 2025-12-29 | REAL |
| jwt | `scripts/setup_admin_dashboard.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| jwt | `scripts/verify_rpc.mjs` | 07c45ab0f7 | 2026-02-24 | REAL |
| aws-access-token | `backend/src/common/graph-ict-support-policy-helper.spec.ts` | 678c80e3e7 | 2026-12-11 | FIXTURE |
| generic-api-key | `.github/workflows/03-test.yml` | e3b1acb431 | 2025-11-08 | FIXTURE |
| generic-api-key | `.github/workflows/05-a11y.yml` | e3b1acb431 | 2025-11-08 | FIXTURE |
| generic-api-key | `.github/workflows/05-a11y.yml` | e3b1acb431 | 2025-11-08 | FIXTURE |
| generic-api-key | `.github/workflows/07-build.yml` | e3b1acb431 | 2025-11-08 | FIXTURE |
| generic-api-key | `.github/workflows/accessibility.yml` | 2c0a1c2d81 | 2025-11-14 | FIXTURE |
| generic-api-key | `.github/workflows/accessibility.yml` | a6f1089cd4 | 2026-06-03 | FIXTURE |
| generic-api-key | `.github/workflows/ci-comprehensive.yml` | 2c7555737b | 2025-11-13 | FIXTURE |
| generic-api-key | `.github/workflows/ci-comprehensive.yml` | 2c7555737b | 2025-11-13 | FIXTURE |
| generic-api-key | `.github/workflows/ci-comprehensive.yml` | 2c7555737b | 2025-11-13 | FIXTURE |
| generic-api-key | `.github/workflows/ci-comprehensive.yml` | 2c0a1c2d81 | 2025-11-14 | FIXTURE |
| generic-api-key | `.github/workflows/ci-comprehensive.yml` | a6f1089cd4 | 2026-06-03 | FIXTURE |
| generic-api-key | `.github/workflows/ci-comprehensive.yml` | a6f1089cd4 | 2026-06-03 | FIXTURE |
| generic-api-key | `.github/workflows/ci-comprehensive.yml` | a6f1089cd4 | 2026-06-03 | FIXTURE |
| generic-api-key | `.github/workflows/ci.yml` | e3b1acb431 | 2025-11-08 | FIXTURE |
| generic-api-key | `.github/workflows/ci.yml` | e3b1acb431 | 2025-11-08 | FIXTURE |
| generic-api-key | `.github/workflows/ci.yml` | 2c7555737b | 2025-11-13 | FIXTURE |
| generic-api-key | `.github/workflows/ci.yml` | 2c7555737b | 2025-11-13 | FIXTURE |
| generic-api-key | `.github/workflows/performance.yml` | a4669f78c7 | 2026-07-31 | FIXTURE |
| generic-api-key | `.github/workflows/security-scan.yml` | 2c7555737b | 2025-11-13 | FIXTURE |
| generic-api-key | `.github/workflows/security-scan.yml` | a6f1089cd4 | 2026-06-03 | FIXTURE |
| generic-api-key | `.github/workflows/test.yml` | 9c583768c6 | 2025-12-29 | FIXTURE |
| generic-api-key | `.github/workflows/test.yml` | 0d1bc9862a | 2026-03-28 | PUBLIC |
| generic-api-key | `CI-FIXES-COMPLETE-WAIT-FOR-REBUILD.md` | 001a339550 | 2025-11-13 | PUBLIC |
| generic-api-key | `CI-FIXES-COMPLETE-WAIT-FOR-REBUILD.md` | 001a339550 | 2025-11-13 | FIXTURE |
| generic-api-key | `PRODUCTION_READY_FINAL.md` | be405f7b27 | 2025-11-04 | PUBLIC |
| generic-api-key | `apps/portal/src/tests/components/onboarding/steps/user/IdentityStep.test.tsx` | 4ce47f26e4 | 2026-06-23 | FIXTURE |
| generic-api-key | `apps/portal/src/tests/lib/env.test.ts` | a6f1089cd4 | 2026-06-03 | PUBLIC |
| generic-api-key | `apps/portal/src/tests/lib/env.test.ts` | a6f1089cd4 | 2026-06-03 | PUBLIC |
| generic-api-key | `apps/portal/src/tests/lib/integration-validation.test.ts` | a6f1089cd4 | 2026-06-03 | FIXTURE |
| generic-api-key | `apps/portal/src/tests/lib/payments/processors/airtel-money-types.test.ts` | a6f1089cd4 | 2026-06-03 | FIXTURE |
| generic-api-key | `apps/portal/src/tests/lib/payments/processors/mpesa-types.test.ts` | a6f1089cd4 | 2026-06-03 | FIXTURE |
| generic-api-key | `apps/portal/src/tests/lib/payments/processors/mtn-momo-types.test.ts` | a6f1089cd4 | 2026-06-03 | FIXTURE |
| generic-api-key | `apps/portal/src/tests/lib/services/edgeFunctionService.test.ts` | a6f1089cd4 | 2026-06-03 | FIXTURE |
| generic-api-key | `apps/portal/src/tests/setup/setup-tests.ts` | a6f1089cd4 | 2026-06-03 | FIXTURE |
| generic-api-key | `backend/README.md` | 69f009266f | 2025-12-29 | NOT-A-SECRET |
| generic-api-key | `backend/README.md` | a6f1089cd4 | 2026-06-03 | NOT-A-SECRET |
| generic-api-key | `backend/src/auth/web-credentials/fr-015-durable-bff-revocation.spec.ts` | 1d3a7786be | 2026-11-24 | FIXTURE |
| generic-api-key | `docs/archive/LOCAL-SETUP-COMPLETE.md` | 03d276140e | 2025-12-04 | PLACEHOLDER |
| generic-api-key | `docs/evidence/signing/SIGNING-READINESS-20261207.md` | 1264d25641 | 2026-12-08 | PUBLIC |
| generic-api-key | `docs/evidence/signing/SIGNING-READINESS-20261207.md` | 1264d25641 | 2026-12-08 | PUBLIC |
| generic-api-key | Historical product-study path (UTF-8 path SHA-256 `029ec9a37910f7725604aa5f7bd04a1f961922c9abfc39b8097c98611e3b26f2`; name omitted under INV-STRUCT-011) | 208231527e | 2026-10-10 | NOT-A-SECRET |
| generic-api-key | `k6/README.md` | a6f1089cd4 | 2026-06-03 | PLACEHOLDER |
| generic-api-key | `scripts/check-migration-rls.mjs` | 1df5d597ad | 2026-10-20 | NOT-A-SECRET |
| generic-api-key | `scripts/setup-local-supabase.sh` | a371afa54a | 2026-06-30 | PLACEHOLDER |
| generic-api-key | `src/tests/setup/setup-tests.ts` | be405f7b27 | 2025-11-04 | FIXTURE |
| jwt | `.github/workflows/ci-comprehensive.yml` | 970f3eb724 | 2026-03-29 | PUBLIC |
| jwt | `.github/workflows/ci-comprehensive.yml` | a6f1089cd4 | 2026-06-03 | PUBLIC |
| jwt | `.github/workflows/test.yml` | 7233a02fe0 | 2026-03-28 | PUBLIC |
| jwt | `VERCEL_DEPLOY.md` | 27d0006d01 | 2025-10-25 | PUBLIC |
| jwt | `scripts/archive/seed-local-database.js` | 03d276140e | 2025-12-04 | PLACEHOLDER |
| jwt | `supabase/COMPLETE_DATABASE_SETUP.sql` | bf2af6a3db | 2025-11-26 | PUBLIC |
| jwt | `supabase/COMPLETE_DATABASE_SETUP.sql` | bf2af6a3db | 2025-11-26 | PUBLIC |
| jwt | `supabase/COMPLETE_DATABASE_SETUP.sql` | bf2af6a3db | 2025-11-26 | PUBLIC |
| jwt | `supabase/COMPLETE_DATABASE_SETUP.sql` | bf2af6a3db | 2025-11-26 | PUBLIC |
| jwt | `supabase/COMPLETE_DATABASE_SETUP.sql` | bf2af6a3db | 2025-11-26 | PUBLIC |
| jwt | `supabase/migrations/20251002041520_90719326-68a0-4538-80dd-de7ae4eafd72.sql` | 82fd517faa | 2025-10-02 | PUBLIC |
| jwt | `supabase/migrations/20251002041520_90719326-68a0-4538-80dd-de7ae4eafd72.sql` | 82fd517faa | 2025-10-02 | PUBLIC |
| jwt | `supabase/migrations/20251005000925_2d8d175f-9d6a-48c8-b34a-dd3cac23f390.sql` | 2bd85f427f | 2025-10-05 | PUBLIC |
| jwt | `supabase/migrations/20251005004154_40072d23-9c7f-47a5-af62-b8c52d5d2d80.sql` | 30ebe8d422 | 2025-10-05 | PUBLIC |
| jwt | `supabase/migrations/20251005004154_40072d23-9c7f-47a5-af62-b8c52d5d2d80.sql` | 30ebe8d422 | 2025-10-05 | PUBLIC |
| jwt | `vite.config.ts` | fc3628ae3d | 2025-10-07 | PUBLIC |
| stripe-access-token | `backend/src/common/graph-ict-support-policy-helper.spec.ts` | 678c80e3e7 | 2026-12-11 | FIXTURE |
| stripe-access-token | `backend/src/it-support/it-support.service.spec.ts` | 678c80e3e7 | 2026-12-11 | FIXTURE |
