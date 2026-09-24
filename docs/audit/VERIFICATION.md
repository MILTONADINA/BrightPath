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

Last calibrated: 2026-06-11 (measured on `audit/launch-final` @ c0de1682; supersedes the 2026-06-10 `feat/native-launch-readiness` @ bf5b8d02 calibration, which predated Waves B/C/D and 0f5b3297)

---

## 1. Backend (NestJS)

| # | Check | Command | Expected |
|---|-------|---------|----------|
| B1 | Typecheck | `cd backend && npx tsc --noEmit -p tsconfig.build.json` | exit 0, no `error TS` |
| B2 | Lint (zero-warning) | `cd backend && npm run lint:ci` | exit 0 |
| B3 | Full unit suite + coverage ⏱ | `node scripts/canonical-backend-verification.mjs run` | owned clean Docker environment; 0 failed/skipped suites/tests; ≥99/99/99/80; writes a receipt bound to HEAD, tracked state, and non-ignored untracked backend inputs |
| B4 | Receipt still current | `node scripts/canonical-backend-verification.mjs check` immediately before reporting, after all tracked edits/commits | `CANONICAL_BACKEND_RECEIPT CURRENT`; otherwise rerun B3 |
| B5 | Local CI gates (28) | `bash scripts/ci-local-gates.sh` | `GATES: ALL PASS` |
| B6 | Build | `cd backend && npm run build` | exit 0, `dist/main.js` exists |
| B7 | Prisma schema valid | `cd backend && npx prisma validate` | "schema … is valid" |
| B8 | OpenAPI freshness | `cd backend && npm run swagger:export && git diff --stat backend/openapi.json` | no unexpected drift after regen |

## 2. Portal (React/Vite)

| # | Check | Command | Expected |
|---|-------|---------|----------|
| P1 | Typecheck | `cd apps/portal && npx tsc --noEmit` | exit 0 |
| P2 | Lint (zero-warning) | `cd apps/portal && npm run lint:ci` | exit 0 (`--max-warnings=0`) |
| P3 | Full vitest ⏱ (sharded ×4 locally) | `cd apps/portal && for s in 1 2 3 4; do npx vitest run --no-coverage --reporter=dot --shard=$s/4 & done; wait` | every shard: 0 failed |
| P4 | Coverage ⏱ | `cd apps/portal && npx vitest run --coverage --reporter=dot` | record %; ratchet gate must hold (see §9) |
| P5 | Build | `cd apps/portal && npm run build` | exit 0 |

## 3. Flutter (native)

| # | Check | Command | Expected |
|---|-------|---------|----------|
| F1 | Analyze | `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter analyze` | "No issues found!" — 0 errors, 0 warnings, 0 info (F-070 baseline recorded in GROUND_TRUTH §3; never regress above 0) |
| F2 | Full test suite ⏱ | `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test` | all pass (baseline 1,709; known isolation-flake: `image_picker_widget_test.dart` under full-suite concurrency — passes alone; failure of any OTHER file is a regression) |
| F3 | Coverage ⏱ | `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test --coverage` then the lcov summary script in §10 | record %; ratchet gate (baseline 66.68% lines) |
| F4 | Integration flows | `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test test/integration/` | all pass (baseline 18) |
| F5 | **Testable-code coverage floor (CI gate — run before every push)** | after F3, run the floor calc below | **≥ 90%** on testable code (the flutter-ci.yml "Enforce coverage floor" step) |

```bash
# F5 — EXACT mirror of .github/workflows/flutter-ci.yml "Enforce coverage floor".
# Excludes generated (*.g.dart, *.freezed.dart, l10n, *.config.dart, *.gr.dart)
# and the unreachable platform/bootstrap set (main, app_bootstrap, app_root,
# tray_service, push_notification_service, certificate_pinner, sentry_service,
# tables, auth_service).
cd apps/flutter && awk '
  /^SF:/ {
    gen = ($0 ~ /\.g\.dart$/ || $0 ~ /\.freezed\.dart$/ || $0 ~ /l10n/ || $0 ~ /\.config\.dart$/ || $0 ~ /\.gr\.dart$/);
    unreach = ($0 ~ /[\/\\](main|app_bootstrap|app_root|tray_service|push_notification_service|certificate_pinner|sentry_service|tables|auth_service)\.dart$/);
    skip = (gen || unreach); next
  }
  /^LF:/ { if (!skip) { split($0,a,":"); found += a[2] }; next }
  /^LH:/ { if (!skip) { split($0,a,":"); hit  += a[2] }; next }
  END { pct = found ? hit*100/found : 0; printf "testable coverage: %.2f%% (%d/%d)\n", pct, hit, found; exit (pct < 90) }
' coverage/lcov.info                                                            # expect ≥90, exit 0
```

## 4. Marketing (Next.js)

| # | Check | Command | Expected |
|---|-------|---------|----------|
| M1 | Build | `cd apps/marketing && npm run build` | exit 0 |
| M2 | Typecheck | `cd apps/marketing && npx tsc --noEmit` | exit 0 |

## 5. Zero-lists (each must output **0**)

> These greps are calibrated to exclude comments/tests/generated code. If a
> count is non-zero, every hit must be either fixed or carry an inline
> justification (`// justified:` / register entry).

```bash
# Z1 — raw supabase.from( CALLS in client code (architectural law #1)
grep -rE 'supabase\.from\(' apps/portal/src apps/marketing/src apps/flutter/lib \
  | grep -vE '^\s*//|^[^:]+:\s*(//|\*|/\*)|tests?/' | wc -l                    # expect 0

# Z2 — Navigator.push in Flutter (go_router only)
grep -rE 'Navigator\.push' apps/flutter/lib | wc -l                            # expect 0

# Z3 — TODO/FIXME in source (convert to register/issues)
grep -rEn 'TODO|FIXME' backend/src apps/portal/src apps/flutter/lib \
  --include='*.ts' --include='*.tsx' --include='*.dart' \
  | grep -vE 'spec|test' | wc -l                                               # target 0 (baseline 3)

# Z4 — unjustified `as any` (non-test)
# F-069: word-boundary `\bas any\b` excludes prose like "has any"; also exclude
# the tests/ tree. The prior bare `as any` grep was 92% comment false-positives
# and missed the one real production cast (realtime.ts), now `// justified:`-marked.
grep -rE '\bas any\b' backend/src apps/portal/src --include='*.ts' --include='*.tsx' \
  | grep -vE '\.spec\.|\.test\.|tests/' | grep -v 'justified:' | wc -l          # target 0 (baseline 0 after F-069)

# Z5 — unguarded console.log in portal source
grep -rE 'console\.log' apps/portal/src | grep -vE '\.test\.|tests/' | wc -l   # target 0 (baseline 18)

# Z6 — God files (run the CI gate verbatim — the `god-files` job in
#   .github/workflows/code-quality-gates.yml, steps at L40/L46/L52/L64).
#   backend services ≤200, controllers ≤150, portal ≤300 (skip_list per the
#   workflow), flutter lib ≤200. There is NO python extractor in scripts/ —
#   run the four awk/grep steps below (mirrors the workflow) or push and
#   observe the gate.                                                          # expect: 4/4 steps pass (empty output)
#   Backend services ≤200:
#     find backend/src -name '*.service.ts' -not -name '*.spec.ts' -exec wc -l {} \; | awk '$1 > 200 {print}'
#   Backend controllers ≤150:
#     find backend/src -name '*.controller.ts' -not -name '*.spec.ts' -exec wc -l {} \; | awk '$1 > 150 {print}'
#   Portal ≤300 (skip_list = generated types / constants / role maps — see workflow L55):
#     find apps/portal/src -name '*.ts' -o -name '*.tsx' | grep -vE 'test|spec' | xargs wc -l \
#       | awk '$1 > 300 {print $2}' | grep -Ev "$skip_list"
#   Flutter lib ≤200:
#     find apps/flutter/lib -name '*.dart' -not -name '*.g.dart' -not -name '*.freezed.dart' -exec wc -l {} \; | awk '$1 > 200 {print}'

# Z7 — secrets in tree
gitleaks detect --source . --no-banner 2>&1 | tail -2                          # expect "no leaks found"

# Z8 — direct fetch/axios in portal bypassing the API client (ARCH-1)
# F-069: drop comment/annotation lines (content after `path:line:` starting with
# `//` or `*`) so the count reflects real call sites, not prose mentioning fetch.
grep -rEn '\bfetch\(|axios\.' apps/portal/src --include='*.ts' --include='*.tsx' \
  | grep -vE 'tests/|\.test\.|apiFetch|createFetch' \
  | grep -vE ':[0-9]+:\s*(//|\*)' | wc -l                                      # target 0 (real call sites only; baseline measured 2026-06-11 @ c0de1682 — TECH_DEBT ARCH-1; triage in Phase 1)
```

## 6. Security

| # | Check | Command | Expected |
|---|-------|---------|----------|
| S1 | Secret scan (history) ⏱ | `gitleaks detect --source . --log-opts="--all" --no-banner` | no leaks |
| S2 | Dependency CVEs | `cd backend && npm audit --omit=dev` and `cd apps/portal && npm audit --omit=dev` | 0 high/critical (document triage for low/moderate) |
| S3 | Flutter deps | `cd apps/flutter && flutter pub outdated` | no security-flagged majors unaddressed |
| S4 | semgrep invariants | `bash scripts/semgrep-invariants-ratchet.sh` | count must not exceed `.semgrep-baseline` (54) |
| S5 | Supabase advisor | Supabase MCP `get_advisors(security)` | 0 ERROR-level |
| S6 | Semgrep CE SAST | Exact-head GitHub `sast-semgrep` check and both retained reports; see `docs/security/SEMGREP_SAST_POLICY.md` | registry ERROR findings 0, no new warning identity or scan error, backend/portal corpus complete; if graph source exists, every supported graph file scanned with 0 findings/errors. An absent graph source is recorded as N/A, not a graph pass |

## 7. Live-system probes (local backend + remote or staging DB)

| # | Check | Command | Expected |
|---|-------|---------|----------|
| L1 | Health | `curl -s localhost:3000/api/v1/health` | `{"success":true,...status":"ok"}` |
| L2 | Full-route crawl ⏱ | `cd apps/portal && node scripts/crawl-v2.mjs --load-only` (backend + portal running; creds in script) | `CRASH:0 PAGE404:0 JS_ERR:0 CLICK_CRASH:0` across **370 routes** (`wc -l apps/portal/.crawl-routes.txt` = 370 on `audit/launch-final` @ c0de1682 — 0f5b3297 registered 14 new routes). **Expected API_FAILs: the owner/platform routes** (`/org`, `/org/dashboard`, `/org/network-analytics`, `/platform/principal-transfer`, `/platform/tenants`) 403 because the crawl user is school-admin; that is the fail-closed RBAC working (verified 2026-06-10). Re-derive the exact expected-fail set on a fresh crawl after the post-0f5b3297 RBAC re-scoping; any API_FAIL outside the owner/platform set is a regression |
| L3 | AuthZ probe | unauthenticated `curl` against 5 admin endpoints | all 401 |
| L4 | Cross-tenant IDOR probe | tenant-B JWT reading tenant-A object by id (seeded staging) | 403 / empty |

## 8. CI parity (the merge bar)

Before any push: B1–B7, P1–P3, F1–F2, M1, Z1–Z8 locally green.
After push: **every** GitHub Actions check must pass — `gh pr checks <PR> | grep -c fail` → 0. No merge while any check is red (owner mandate).

## 9. Coverage ratchet policy (decided 2026-06-10)

- **Backend:** enforced gate **99/99/99/80** (jest config) — may only go up.
- **Portal:** baseline measured in GROUND_TRUTH; gate set at baseline, ratcheted upward with each improvement. Never lowered.
- **Flutter:** baseline **66.68% lines**; same ratchet rule.

## 10. Helper — lcov summary

```bash
python3 - <<'EOF'
lf=lh=0
for line in open('apps/flutter/coverage/lcov.info', encoding='utf-8', errors='ignore'):
    if line.startswith('LF:'): lf += int(line[3:])
    elif line.startswith('LH:'): lh += int(line[3:])
print(f"lines: {lh}/{lf} = {lh/lf*100:.2f}%")
EOF
```
