# BrightPath — Phase 4 Frontend Surface Findings (Portal)

> Auditor: frontend-surface-auditor (Phase 4 charter: `.claude/agents/frontend-surface-auditor.md`)
> Date: 2026-06-10
> Targets: portal @ localhost:8080 (live, logged in as admin@brightpathdemo.school), backend @ localhost:3000
> Method: Playwright probes (scripts under OS temp dir, NOT in repo; login flow mirrored from `apps/portal/scripts/crawl-v2.mjs`) + axe-core 4.11.4 injection + source tracing
> Mode: READ-ONLY on source. No source file modified. Nothing marked resolved (verification-gatekeeper re-verifies).
> Raw probe artifacts: `%TEMP%\fe-audit-phase4-results.json`, `...phase4b/4c/4d-results.json`

---

## Summary

Logout sensitive-data flush is **partial**: the Supabase token is removed and post-logout route access correctly bounces to `/auth`, but the React Query in-memory cache, a per-user roles cache in sessionStorage, the offline-queue IndexedDB, and the analytics session id all survive logout — and the query-cache gap is deterministic cross-account leakage given `staleTime: 5min` + `refetchOnMount: false` + user-unscoped query keys. Separately, the probes uncovered a live functional break: the canonical Student Management page (`/students`) **always renders "No students found"** against a backend that returns 18 students (hook/consumer contract mismatch), and that route — along with the entire `shared.routes.tsx` family — is missing from `.crawl-routes.txt`, so prior "all routes clean" crawls never visited it. Accessibility is in decent shape (0 axe-critical on all 6 scanned routes; 5 serious nodes across 2 rules), and the forced-500 check passed: friendly error, no raw stack, no blank screen.

**Counts: 2 HIGH, 2 MEDIUM, 4 LOW. Clean checks: 8.**

---

## Findings

### FE-1 — HIGH — `/students` Student Management list is always empty (hook/consumer data-shape mismatch)

- **route/file**: `/students` → `apps/portal/src/pages/Students.tsx:58-59`, `apps/portal/src/hooks/queries/useStudents.ts:14-21` (re-exported via `apps/portal/src/hooks/useStudents/index.ts:7`)
- **evidence**:
  - Runtime (Playwright, SW blocked, no interception): `GET /api/v1/students?page=1` → **200** with 18 student records (`{"success":true,"data":{"data":[{"id":"74231011-...","first_name":"Amani",...}` ); `GET /api/v1/students/stats` → 200 `{"total":18,"active":18,...}`. Rendered page: stats cards show "Total Students 18 / Active 18" while the table area shows **"No students found. Add your first student"**.
  - Source: `useStudents` queryFn returns the **array directly** — `return result.students;` (useStudents.ts:20, with a comment explicitly stating "Return the students array directly. Every consumer treats the result as an array"). But `Students.tsx:59` does `const students = studentsResponse?.data || [];` — `.data` on an array is `undefined`, so the list is `[]` unconditionally.
- **root_cause**: When the hook's return shape was changed from `{ data, meta }` to a bare array, the page consumer `Students.tsx` was not updated; `studentsResponse?.data` silently coerces to `[]`. Secondary defect on the same line: `useStudents({ searchQuery })` passes an invalid param key — `fetchStudents` reads `params.search` (`apps/portal/src/lib/api/students/core.ts:87-95`), so server-side search can never be applied either.
- **proposed_fix**: In `Students.tsx`: `const students = studentsResponse ?? [];` and call `useStudents({ search: searchQuery })`. Add a vitest asserting the page renders rows from a mocked array-shaped hook result.

### FE-2 — HIGH — Logout does not clear the React Query cache; cached tenant data is served to the next account in the same tab

- **route/file**: logout path — `apps/portal/src/contexts/AuthContext.tsx:89-96` (`signOut`), `apps/portal/src/contexts/auth-helpers.ts:173-189` (`signOutUser`), `apps/portal/src/App.tsx:24-43` (QueryClient defaults)
- **evidence**:
  - `signOut()` clears React state (`setUser/setSession/setProfile/setRoles`) and `signOutUser` clears the CSRF token + calls `supabase.auth.signOut()` — but **no `queryClient.clear()` / `removeQueries()` anywhere in the logout path**. Repo-wide grep: `queryClient.clear()` appears only in `src/tests/**`.
  - QueryClient defaults make the leak deterministic: `staleTime: 300000` (5 min), `gcTime: 600000` (10 min), `refetchOnMount: false` (App.tsx:27-30) — cached data is "fresh" for 5 minutes and is NOT refetched on remount.
  - Query keys are not user/tenant-scoped, e.g. `['students', params]` (`hooks/queries/useStudents.ts:13`), so a different account logging in afterwards hits the same cache entries.
  - Logout is SPA navigation (no full page reload — `navigate("/", { replace: true })` AuthContext.tsx:95), so the same JS heap/QueryClient survives into the next login.
- **root_cause**: No cache-flush hook in `signOut`; combined with aggressive cache defaults and identity-unscoped query keys, User B logging in on the same tab within 5 minutes is served User A's cached lists (students, finance, messages…) without any network request. On BrightPath's explicitly-targeted shared/low-end devices (school computer labs) this is a client-side tenant-isolation breach (CLAUDE.md Rule 8).
- **proposed_fix**: Export the `queryClient` from a module (or pass it into AuthProvider) and call `queryClient.clear()` inside `signOut()` before navigation. Defense-in-depth: include `profile.tenant_id` (or user id) in query keys via a shared key factory.

### FE-3 — MEDIUM — IndexedDB offline queue is never flushed at logout (`clearAll` has zero logout callers)

- **route/file**: `apps/portal/src/lib/offline/offlineQueue/manager.ts:163-174`, `apps/portal/src/contexts/auth-helpers.ts:173-189`
- **evidence**:
  - `OfflineQueueManager.clearAll()` is documented "*Clear all operations (useful for logout)*" (manager.ts:164) but the only caller is a manual action in `useOfflineSync.ts:258` — nothing in the logout path calls it.
  - Runtime probe: IndexedDB `BrightPathOfflineQueue@v1` (store `operations`) persists after UI logout (counts: `{"operations":0}` in this session — empty only because no offline mutations were queued during the test).
  - Queue records carry tenant payloads by design: object store has a `metadata.tenant_id` index (manager.ts:72) and ops contain full mutation `data`.
- **root_cause**: Logout flushes auth state but not the offline persistence layer. If a user queues offline mutations (attendance, grades — Rule 6 workflows) and logs out, the payloads remain readable on the device, and `useOfflineSync` would sync the prior user's pending ops once a same-tenant user logs back in (ops are fetched by `profile?.tenant_id`, not by the user who created them — useOfflineSync.ts:90).
- **proposed_fix**: Call `await offlineQueue.clearAll()` in `signOutUser()` (alongside `clearCSRFToken`). Longer term, stamp queued ops with `created_by` and have sync skip ops not created by the current user.

### FE-4 — MEDIUM — Route inventory gap: entire `shared.routes.tsx` family missing from `.crawl-routes.txt` (prior "all-routes-clean" crawls never visited them)

- **route/file**: `apps/portal/.crawl-routes.txt` (360 lines) vs `apps/portal/src/routes/shared.routes.tsx:51-147`
- **evidence**: Exact-match check — all 10 shared paths are absent from the crawl list: `/monitoring`, `/dashboard`, `/messages/:messageId`, `/students`, `/students/:id/details`, `/communication`, `/communication/hub`, `/scheduling`, `/scheduling/create`, `/scheduling/advanced` (each grep `-qxF` → MISSING). `/admin/dashboard`, `/messaging/inbox` etc. are present.
- **root_cause**: The crawl route list was generated before (or without) the shared-routes registry, so PR #156's "all 360 routes clean" claim has a blind spot — FE-1 lives exactly in that blind spot and shipped invisible to the crawler.
- **proposed_fix**: Regenerate `.crawl-routes.txt` from the route registries (including `shared.routes.tsx`) or generate it at crawl time from `src/routes/*.routes.tsx`; re-run crawl-v2 to re-baseline.

### FE-5 — LOW — sessionStorage `authContext_roles_<userId>` survives logout (user id + roles disclosed; stale-roles window)

- **route/file**: `apps/portal/src/contexts/useProfileManager.ts:57-71,129` (write/read), `apps/portal/src/contexts/auth-helpers.ts:173-189` (no removal)
- **evidence**: Runtime probe — after UI logout, sessionStorage still contains `authContext_roles_2c0ce546-ca03-41b1-8050-a2604061c39b` = `{"roles":[{"role":"admin"},{"role":"admin"}],"timestamp":1781103083975}` (captured in `%TEMP%\fe-audit-phase4-results.json`).
- **root_cause**: The roles cache (5-min TTL, useProfileManager.ts:66) is written per-userId but never removed at logout. Impact: previous user's UUID + role assignments readable post-logout on a shared tab; on re-login within 5 min, roles are served from cache (useProfileManager.ts:61-69), so a server-side role revocation isn't reflected client-side for up to 5 minutes (backend RolesGuard still enforces, UI-only impact).
- **proposed_fix**: In `signOutUser()`, iterate sessionStorage and remove all `authContext_roles_*` keys.

### FE-6 — LOW — `analytics_session_id` survives logout (cross-user analytics correlation)

- **route/file**: `apps/portal/src/lib/analytics/AnalyticsService.ts:21`
- **evidence**: Runtime probe — post-logout sessionStorage retains `analytics_session_id` = `8e49cb80-59c1-4bb4-8dfc-13c5ad6fa6c3` (same value as pre-logout).
- **root_cause**: Session id is generated once per browser session and never rotated at auth boundaries, so a subsequent different user's events are stitched onto the previous user's analytics session.
- **proposed_fix**: Remove/rotate `analytics_session_id` in `signOut` (and ideally on sign-in).

### FE-7 — LOW — WCAG 2.1 AA: 2 serious axe rules across 3 of 6 scanned routes (0 critical anywhere)

- **route/file**: see per-route table below; components: MUI `LinearProgress` instances without accessible names; low-contrast `Link`/`caption` text
- **evidence** (axe-core 4.11.4 injected post-settle, critical+serious only):

| Route | Critical | Serious | Rules (selector samples) |
|---|---|---|---|
| `/auth` | 0 | 1 | `color-contrast` (`.css-1kw0yqc-MuiTypography-root-MuiLink-root`) |
| `/admin/dashboard` | 0 | 2 | `aria-progressbar-name` (`.MuiLinearProgress-root`); `color-contrast` (`.css-4tlza9:nth-child(3) > .css-1fjtzvx > .MuiTypography-caption`) |
| `/students` | 0 | 1 | `aria-progressbar-name` (`:root`) |
| `/finance/dashboard` | 0 | 0 | — |
| `/settings` | 0 | 1 | `aria-progressbar-name` (`.MuiLinearProgress-root`) |
| `/messaging/inbox` | 0 | 0 | — |

  Note: the task's `/admin/students` is not a registered route (renders the 404 page); the canonical student route `/students` was scanned instead. `/messages` does not exist; nearest is `/messaging/inbox`.
- **root_cause**: `LinearProgress` rendered without `aria-label`/`aria-labelledby` (axe `aria-progressbar-name`, WCAG 4.1.2); link/caption colors below the 4.5:1 contrast ratio (WCAG 1.4.3) — charter requires WCAG 2.1 AA.
- **proposed_fix**: Add `aria-label` to the shared loading/progress components (covers all three routes); darken the `/auth` link color and the dashboard caption tone to meet 4.5:1.

### FE-8 — LOW — Stats cards render misleading "0" when the stats API fails

- **route/file**: `/students` → `apps/portal/src/pages/Students.tsx:68-73`
- **evidence**: Forced-500 probe (all `GET */api/v1/*student*` fulfilled with 500): page renders "Total Students 0 / Active 0 / Suspended 0 / New This Month 0" — indistinguishable from a genuinely empty school. Source: `value: stats?.total || 0` etc.
- **root_cause**: Error state of `useStudentStats` is swallowed by the `|| 0` fallback; no error affordance on the stat cards.
- **proposed_fix**: When the stats query has `error`, render an em-dash/skeleton (or a small error chip) instead of `0`.

---

## Clean checks (verified, with evidence)

1. **Supabase auth token flushed at logout** — `sb-*-auth-token` present in localStorage pre-logout, absent post-logout (storage probe diff). Only `i18nextLng: "en"` survives in localStorage (acceptable locale pref).
2. **Post-logout route protection** — after UI logout: history `goBack()` ×2 → lands on `/auth`; direct `goto /admin/dashboard` → redirected to `/auth`; no cached tenant render in either body snapshot.
3. **Logout control reachable & functional** — header avatar menu → "Sign Out" (`apps/portal/src/components/layout/AppHeader.tsx:188-237`); click path executed headless, landed on `/auth`.
4. **Forced API 500 shows a friendly error, no raw stack, no blank screen** — `/students` with `GET */api/v1/*student*` → 500: after React Query's 3 retries (~10s), UI renders "Error loading students: Request failed with status code 500" (`Students.tsx:176-178`). `rawStackVisible: false`, `blank: false`. (During the ~10s retry window the list area shows only the skeleton — acceptable.)
5. **axe critical violations: 0** on all 6 scanned routes; `/finance/dashboard` and `/messaging/inbox` fully clean (0 critical, 0 serious).
6. **Unregistered-route handling** — `/admin/students` (not in any route registry) renders the dedicated NotFound page (`pages/NotFound.tsx`) with recovery actions, not a crash.
7. **Offline queue contents in this session** — `BrightPathOfflineQueue.operations` count = 0 both logged-in and post-logout (no payload was at rest during the test; FE-3 is about the missing flush, proven from code).
8. **`page-has-been-force-refreshed`** survives logout but is a benign chunk-reload flag (`utils/lazyWithRetry.tsx:26`), not sensitive.

### Methodology note

The portal registers a Service Worker even in dev (`src/main.tsx:132+`); it transparently serves `/api/v1` GETs, so Playwright `page.route` interception silently sees **zero** API requests unless the browser context is created with `serviceWorkers: 'block'`. Initial forced-500 results without this flag were invalid and were re-run. Future portal probes (and any crawl-v2 interception work) must account for this.
