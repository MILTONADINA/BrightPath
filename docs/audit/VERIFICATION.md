# BrightPath — Canonical Verification Battery

> **The single re-runnable source of truth for "is the platform healthy?"**
> Every claim of "passing / 0 findings / CLOSED" in any register or report must
> cite a command from this file plus its raw output. Run the whole battery or a
> single domain at any time. Expected results are stated per check — anything
> else is a finding.
>
> Conventions: run from the repo root in **bash** (Git Bash on Windows). Flutter
> commands need `FLUTTER_SUPPRESS_ANALYTICS=true` on this machine. Heavy suites
> are marked ⏱.

Before running the gates, put the Deno version pinned in `.deno-version` first on PATH; for example, `export PATH="/opt/homebrew/Cellar/deno/2.9.0/bin:$PATH"` on this Homebrew host.

Contract reviewed: 2026-09-04. This file defines current commands and objective
expectations; it is not evidence that they passed. Volatile file, test, route,
finding, and coverage counts are read from the named machine source or retained
in a content-addressed run receipt, never inherited from a historical branch.

---

Work selection follows the CTO roadmap and mission board (outside the repository).

## 1. Backend (NestJS)

| # | Check | Command | Expected |
|---|-------|---------|----------|
| B1 | Typecheck | `cd backend && npx tsc --noEmit -p tsconfig.build.json` | exit 0, no `error TS` |
| B2 | Lint (zero-warning) | `cd backend && npm run lint:ci` | exit 0 |
| B3 | Full unit suite + coverage ⏱ | `node scripts/canonical-backend-verification.mjs run` | owned clean Docker environment; 0 failed/skipped suites/tests; lines ≥99%, statements ≥99%, functions ≥99%, branches ≥81%; writes a receipt bound to HEAD, tracked state, and non-ignored untracked backend inputs |
| B4 | Receipt still current | `node scripts/canonical-backend-verification.mjs check` immediately before reporting, after all tracked edits/commits | `CANONICAL_BACKEND_RECEIPT CURRENT`; otherwise rerun B3 |
| B5 | Local CI mirror | `bash scripts/ci-local-gates.sh` | every currently declared section runs and the final line is `GATES: ALL PASS`; derive the section/source count with `node scripts/check-gate-floors.mjs`, never copy a historical count |
| B6 | Build | `cd backend && npm run build` | exit 0, `dist/main.js` exists |
| B7 | Prisma schema valid | `cd backend && npx prisma validate` | "schema … is valid" |
| B8 | OpenAPI freshness | `node scripts/check-openapi-freshness.mjs` | tracked `backend/openapi.json` is byte-identical to an isolated fresh deterministic export; if it fails, regenerate with `cd backend && npm run swagger:export`, review the diff, then rerun the check |
| B9 | Generated Dart contracts ⏱ | `bash scripts/mobile-dart-sdk.sh --check && node --test packages/dart-sdk/tool/contract_surface.test.mjs && bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check` | both declared SDK surfaces match `backend/openapi.json`; legacy output reports every API tag and the complete generated model/source counts |

ADR-005 BFF session storage also requires the real PostgreSQL leg owned by
gate `[17]`: `bash scripts/run-r124-finance-postgres-regression.sh`. Its BFF
component must pass the declared floor (28 database cases plus one no-network
admission case). Generic Jest without the owned database checks admission only;
it is not session-state, concurrency or privilege evidence. See
`R124_BFF_SESSION_STORE_20260906.md` for component results and still-open browser,
provider, routing and runtime-activation requirements.

For the ordinary BFF HTTP request boundary, run the focused
`src/auth/bff-http-policy.helper.spec.ts` and
`src/auth/bff-request-intake.http.spec.ts` with the existing crypto, authenticator,
store, SupabaseGuard and SupabaseStrategy suites. The HTTP fixture uses real
Nest/Express/Passport and existing policy guards, but doubles account/store
databases. It must not be described as a provider/browser journey, actual
AppModule activation, or a substitute for B3/B4. See
`R124_BFF_HTTP_BOUNDARY_20260906.md` for commands, mutations and scope limits.

## 2. Portal (React/Vite)

| # | Check | Command | Expected |
|---|-------|---------|----------|
| P1 | Typecheck ratchet | `pnpm --filter @brightpath/portal typecheck` | every surface named by the current ratchet runs; diagnostics remain within their checked-in content-addressed shrink-only identities, and any zero-error sub-contract is still zero |
| P2 | Lint (zero-warning) | `cd apps/portal && npm run lint:ci` | exit 0 (`--max-warnings=0`) |
| P3 | Full Vitest ⏱ | `bash scripts/ci-local-gates.sh` | the portal-suite section aggregates every isolated shard's exit status and current test floor, reports `PASS: portal Vitest`, and the script ends `GATES: ALL PASS`; a background loop followed by bare `wait` is not valid aggregate evidence |
| P4 | Coverage ⏱ | `pnpm --filter @brightpath/portal exec vitest run --coverage --reporter=dot && node scripts/check-portal-coverage-surface.mjs apps/portal/coverage/coverage-final.json` | Vitest thresholds pass and the production coverage denominator contains every source admitted by the current coverage-surface checker |
| P5 | Build | `pnpm --filter @brightpath/portal build` | exit 0; no missing-export or unresolved-import diagnostic |

## 3. Flutter (native)

Before any local Flutter analyze, test, coverage or build consumer, regenerate
the current ignored sources in dependency order:
`(cd packages/dart-sdk && dart run build_runner build) && (cd apps/flutter && dart run build_runner build)`.
Generation must succeed before the consumer starts; an existing ignored file is
not evidence that it matches the current source. Do not suppress conflicting
outputs with `--delete-conflicting-outputs`.

| # | Check | Command | Expected |
|---|-------|---------|----------|
| F1 | Analyze | `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter analyze` | `No issues found!` — zero errors, warnings, and information diagnostics |
| F2 | Full test suite ⏱ | `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test` | exit 0, every discovered test passes, and the current non-vacuity floor in `scripts/ci-local-gates.sh` holds; a suspected flake is a failure until independently reproduced and dispositioned |
| F3 | Complete-surface coverage ⏱ | run the exact `Generate the coverage surface (real denominator)`, `Test with coverage`, and `Enforce coverage floor (no-regression guard)` steps from `.github/workflows/flutter-ci.yml` in one clean ephemeral checkout | every importable `lib/` library is admitted before coverage, tests exit 0, and the workflow's current floor passes; plain `flutter test --coverage` alone is not equivalent because untouched libraries disappear from its denominator |
| F4 | Integration flows | `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test test/integration/` | exit 0, every currently discovered integration test passes, and no test is skipped or ignored without a governed disposition |
| F5 | **Testable-code coverage floor** | the final step of F3 | the current workflow-owned floor passes over the complete F3 denominator; the workflow is the source of the exclusion set and threshold |

## 4. Marketing (Next.js)

| # | Check | Command | Expected |
|---|-------|---------|----------|
| M1 | Build | `cd apps/marketing && npm run build` | exit 0 |
| M2 | Typecheck | `pnpm --filter marketing typecheck` | exit 0 |

## 5. Static absence and shrink-only claims

Raw `grep | wc -l` recipes are diagnostic only: a missing root, parser error,
comment, renamed syntax, or failed left-hand command can turn them into a false
zero. Canonical absence/ratchet evidence comes from the repository-owned,
mutation-tested checks below.

| # | Check | Command | Expected |
|---|-------|---------|----------|
| Z1 | Client business-data boundary | `node scripts/check-direct-db-calls.mjs --selftest && node scripts/check-direct-db-calls.mjs` | positive and negative detector fixtures pass; no client business-data/privileged Supabase bypass is admitted |
| Z2 | Architecture, security, source, and debt ratchets | `bash scripts/ci-local-gates.sh` | every active checker proves its corpus floor and objective expectation, then the script ends `GATES: ALL PASS` |
| Z3 | God-file caps | `python3 scripts/code-quality-subgates.py god-files` | every required surface exceeds its corpus floor and no admitted file exceeds its role-specific cap |
| Z4 | Secret scan of current tree | `gitleaks detect --source . --no-banner` | exit 0 with no leak; any allowlisted fixture is independently reviewed and narrowly scoped |

## 6. Security

| # | Check | Command | Expected |
|---|-------|---------|----------|
| S1 | Secret scan (history) ⏱ | `gitleaks detect --source . --log-opts="--all" --no-banner` | no leaks |
| S2 | Dependency CVEs | `cd backend && npm audit --omit=dev` and `cd apps/portal && npm audit --omit=dev` | 0 high/critical (document triage for low/moderate) |
| S3 | Flutter deps | `cd apps/flutter && flutter pub outdated` | no security-flagged majors unaddressed |
| S4 | semgrep invariants | `bash scripts/semgrep-invariants-ratchet.sh` | current findings and fingerprints must satisfy `.semgrep-baseline` and `scripts/semgrep-invariants-baseline.json`; parse the scalar with `python3 scripts/semgrep-baseline.py .semgrep-baseline`, never copy a historical value |
| S5 | Supabase advisor | Supabase MCP `get_advisors(security)` | 0 ERROR-level |
| S6 | CodeQL | GitHub → Security tab on the PR | 0 unresolved alerts |
| S7 | Edge Function behavior | `bash scripts/test-edge-functions.sh supabase/functions/` | exit 0, 0 failed/ignored; passing count at least `.deno-test-baseline` |
| S8 | No-profile release containment | `node scripts/check-release-authority-readiness.mjs --selftest && node scripts/check-release-authority-readiness.mjs` | hostile mutations rejected; the Nest global HTTP boundary and every current Edge `index.ts` serve entrypoint are source-contained; deployment/runtime-envelope evidence remains `OPEN` |

For an isolated Edge proof, use
`bash scripts/test-edge-functions.sh --junit-exact '<literal test name>' supabase/functions/<fn>/<test>.ts`.
This keeps the S7 security envelope and emits JUnit; it is not the full S7 suite.
The proof consumer must validate exactly one executed test and its reviewed
file/assertion. Exit zero or a report containing only skipped tests is not proof.

## 7. Live-system probes (disposable local or explicitly approved staging only)

| # | Check | Command | Expected |
|---|-------|---------|----------|
| L1 | Health | `curl -s localhost:3000/api/v1/health` | `{"success":true,...status":"ok"}` |
| L2 | Full-route crawl ⏱ | in an approved disposable local/staging fixture, set the crawler's required non-repository credentials and run `cd apps/portal && node scripts/crawl-v2.mjs --load-only` | the crawler processes exactly the current `.crawl-routes.txt` inventory and reports 0 crash, 404, JS, click-crash, and unexpected API-failure results; the expected authorization matrix is derived from the current release profile and seeded principal, never copied from a historical run |
| L3 | AuthZ probe | unauthenticated `curl` against 5 admin endpoints | all 401 |
| L4 | Cross-tenant IDOR probe | tenant-B JWT reading tenant-A object by id (seeded staging) | 403 / empty |

## 8. CI parity (the merge bar)

Before any push: all applicable local rows above pass on one source-bound tree.
After push: `gh pr checks <PR> --required` must exit 0 with every required check
complete and passing. A pending, missing, skipped, cancelled, neutralized, or
failed required check blocks merge.

## 9. Coverage ratchet policy (decided 2026-06-10)

- **Backend:** the checked-in Jest and canonical-runner floors are lines 99%,
  statements 99%, functions 99%, branches 81%; all may only go up and the two
  machine sources must agree.
- **Portal:** `apps/portal/vitest.config.ts` is the executable ratchet; its
  complete production-source denominator and each checked-in threshold may
  only tighten.
- **Flutter:** `.github/workflows/flutter-ci.yml` owns the complete-surface
  denominator, reviewed exclusions, and executable floor; each may only
  tighten.
