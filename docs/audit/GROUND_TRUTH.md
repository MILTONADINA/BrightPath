# BrightPath — Ground Truth (Phase 0b)

> Every number on this page was **measured** by running the stated command on
> the stated commit — nothing is inherited from prior docs. Where a register
> claims something else, the discrepancy table flags it for `docs-reconciler`.
> Re-derive with the commands in `docs/audit/VERIFICATION.md`.

**MEASURED 2026-06-10** · branch `feat/native-launch-readiness-2026-06-08` @ `38b97a00` (PR #158)

---

## 1. Stack facts (corrections to documented state)

| Documented | Measured reality | Evidence |
|---|---|---|
| Backend on Render (Docker) | **Vercel** (`brightpath-backend-delta.vercel.app`); `render.yaml` absent | `ls render.yaml` → No such file; Vercel deploy checks on every PR |
| Prisma 6 | **Prisma 7.8.0** | `backend/package.json`: `"@prisma/client": "^7.8.0"` |
| NestJS 11 | NestJS **11.1.25** ✓ | `backend/package.json` |
| Flutter 3.41.x | Flutter **3.41.5** ✓ | `flutter --version` |
| ~56 portal routes | **~360 crawlable routes** (53 route defs + dynamic) | `.crawl-routes.txt` inventory; crawl-v2 runs |
| `path-to-regexp` CVE = the only residual | Resolves to **8.4.2** (patched line) — claim stale; `npm audit` triage owed in Phase 1 | `npm ls path-to-regexp` → 8.4.2 (×2 deduped) |
| Role hierarchy incl. `vice_principal`, `security_guard` | **Neither exists**; canonical set in `backend/src/auth/app-roles.ts` (security = `'security'`; portal legacy `'security_officer'`) | `grep -c vice_principal\|security_guard app-roles.ts` → 0 |
| pgTAP "already in stack" | **Not in the repo** (only a vendored pglite artifact) | `grep -rln pgtap supabase/ backend/` → node_modules only |
| `DEVELOPER_HANDOVER.md`, `docs/DISASTER_RECOVERY.md` | **Do not exist** (DR doc is itself SG-4 work) | `ls` → No such file |

## 2. Measured inventory

| Metric | Value | Command (see VERIFICATION.md) |
|---|---|---|
| Backend source files | 959 TS (+504 spec files) | `find backend/src -name '*.ts' …` |
| Backend controllers | 264 | `find … '*.controller.ts'` |
| Endpoint decorators | **1,154** | `grep -rhE '@(Get|Post|Patch|Put|Delete)\('` |
| OpenAPI paths | **895** | `python -c … openapi.json` — gap vs 1,154 decorators is a Phase-3 lead (multi-method paths + undocumented endpoints) |
| Portal source files | 2,572 (+2,228 test files) | `find apps/portal/src …` |
| Marketing source files | 21 | |
| Flutter lib files | 153 (+185 test files) | |

## 3. Zero-list baselines (calibrated greps — see VERIFICATION.md §5)

| Check | Baseline | Target | Notes |
|---|---|---|---|
| `supabase.from(` actual calls in apps/ | **0** ✅ | 0 | 6 grep hits are all comments/doc-examples — architectural law #1 HOLDS |
| `Navigator.push` in Flutter | **0** ✅ | 0 | |
| TODO/FIXME (source) | 3 | 0 | convert to register entries |
| `as any` (non-test, unjustified) | 12 | 0 | |
| `console.log` (portal src) | 18 | 0 | |
| Direct fetch/axios in portal | **44** | 0 or justified | TECH_DEBT ARCH-1 claims 32 — drifted |
| Hardcoded http(s):// in portal src | 95 raw hits | triage | needs classification (many may be config/constants) |
| God files (CI gate, 4 steps) | **PASS** ✅ | PASS | verified locally + CI on PR #158 |
| Unbounded findMany | gate [5] PASS | PASS | 478 findMany total; allow-marked list audited in Phase 3 |

## 4. Register drift (documented vs measured)

| Register claim | Measured | Verdict |
|---|---|---|
| ARCH-1: 32 direct fetch/axios in portal | **44** | WORSE — re-triage in Phase 1 |
| AUD-2: god components >500 lines (StaffImport, SchoolSettings, …) | **0** files >500 | RESOLVED since — close with evidence |
| AUD-3: 101 inline styles | **9** `style={{` | mostly resolved — sweep the 9 |
| AUD-4: 221 DOM accesses | **75** | improved — re-triage remainder |
| STACK_GAPS.md "Last updated 2026-04-03" | 2 months / ~60 PRs stale | full SG walk needed (Phase 6) |

## 5. Tests & coverage (measured)

| Surface | Tests | Coverage (MEASURED 2026-06-10) | Gate |
|---|---|---|---|
| Backend | **10,515 / 504 suites** (sync suite now 93 after PR-158 fixes) | **99.56 / 81.35 / 99.54 / 99.66** (stmts/branch/funcs/lines) | 99/99/99/80 ENFORCED ✓ |
| Portal | 2,228 test files; full sharded run green (PR #158 CI ×16) | **59.86 / 46.15 / 54.14 / 62.24** (stmts/branch/funcs/lines; full instrumented run) | **DEAD-LETTER**: vitest config demands 90/80/90/90 and always fails, but CI shards run `--no-coverage` so it never gates → reset to measured baseline + ratchet (owner decision) |
| Flutter | 1,709 pass (+2 known isolation flakes in image_picker only) | **66.68% raw lines** (4,709/7,062); **83.44% testable-code** per the CI floor calc (excl. generated+platform) | **90% testable floor ENFORCED in flutter-ci.yml** — discovered via PR #158 failure; new feature tests being added to clear it |
| Marketing | build ✓ | n/a | |

### Additional measured findings (2026-06-10)

| Finding | Evidence | Severity |
|---|---|---|
| `pnpm.overrides` (13 security pins incl. path-to-regexp, axios, dompurify) **silently ignored** by pnpm 9.15.4+ — pinned `@isaacs/brace-expansion >=5.0.1` still flagged vulnerable, proving pins inactive | `pnpm audit` WARN banner + brace-expansion advisory present | HIGH (config) |
| Workspace CVEs: **6 moderate, 0 high/critical** (hono/node-server, postcss, uuid, qs, brace-expansion) | `pnpm audit --prod` | MODERATE |
| Backend CVEs: **12 moderate, 0 high/critical** (transitive @hono/node-server, uuid via @google-cloud/storage) | `npm audit --omit=dev` | MODERATE |
| "path-to-regexp is the only residual" claim | **REFUTED two ways**: path-to-regexp resolves 8.4.2 (fixed), AND 6/12 moderate CVEs exist elsewhere | — |
| Local Supabase staging blocked by broken migration `20260207000003_assign_role_to_test_user.sql` (uses `app_metadata`/`user_metadata`; real columns `raw_app_meta_data`/`raw_user_meta_data`) | `npx supabase start` abort log | GUARDED-ZONE fix queued for owner approval |

## 6. Coverage policy (owner decision 2026-06-10)

Backend keeps the enforced 99/99/99/80 (may only ratchet up). Portal + Flutter
get gates set at their measured baselines, ratcheted upward with each
improvement, never lowered. The engagement-prompt's "100% or finding" demand was
explicitly superseded by this owner decision.

## 7. Open leads for the phase audits

1. 1,154 endpoint decorators vs 895 OpenAPI paths → documentation/coverage gap (Phase 3).
2. `npm audit` non-empty output (backend) → full triage (Phase 1).
3. 44 direct fetch/axios → classify + route through API client (Phase 1 / ARCH-1).
4. 95 hardcoded-URL hits → classify config vs violation (Phase 1/2).
5. STACK_GAPS SG-1…SG-24 statuses all unverified since 2026-04-03 (Phase 6).
6. Hook-deny proof (Phase 0a gate): captured — god-files-guard refused a
   growing Edit on an over-limit file with exit-2 deny ("Refusing Edit:
   …home_screen.dart is already 235 lines… Shrinking edits are allowed.").
