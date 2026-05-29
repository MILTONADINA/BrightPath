# Overnight Review — 2026-05-29

Autonomous run focused on: redeploy marketing, then make the 726 portal pages
fully and correctly wired + visually refined, with live Chrome screenshots.

## ⚠️ ONE THING NEEDS YOUR HAND (Vercel dashboard, 2 minutes)

The **brightpath-backend** Vercel project's GitHub auto-deploy was building the
**portal** onto the API domain (root `vercel.json` builds the portal, and the
backend project's Root Directory was the repo root, not `backend`). Every
`git push` overwrote the live API with the portal SPA — the single biggest bug
of the night, and why the app appeared "down."

I restored the backend (re-aliased to a correct CLI deploy) and **disconnected
the backend project's GitHub auto-deploy** so it can't happen again. To restore
proper Git CD for the backend:

1. Vercel → **brightpath-backend** → Settings → Build & Deployment → **Root
   Directory = `backend`** → Save.
2. Settings → Git → **Connect** the repo again.

Until then the backend deploys manually with: `cd backend && vercel deploy --prod`
(this correctly uses `backend/vercel.json`). The backend is **up and healthy now.**

(I could not do step 1 via API — the Vercel CLI's OAuth token is rejected for
project-settings PATCH with 403 `invalidToken`; it's a dashboard-only setting.)

## Bugs found and fixed (all committed + pushed to `main`)

| # | Severity | Bug | Fix |
|---|----------|-----|-----|
| 1 | **Critical** | Backend domain served the portal SPA for all routes (API down) | Re-aliased to working CLI deploy + `vercel git disconnect` on backend |
| 2 | **Critical** | CORS preflight returned 204 with no headers on Vercel → every authed request blocked | `serverless.ts` now owns CORS incl. OPTIONS; `configureApp(skipCors)` |
| 3 | **Critical** | School/group signup RPCs inserted into dropped `user_roles.school_id` | Migrations `20260529030000` / `…040000` (dropped the column) |
| 4 | **Critical** | Auth infinite loop froze the dashboard on "Loading…" (~1369 profile fetches/6s, `ERR_INSUFFICIENT_RESOURCES`) | `useProfileManager` reads `user` from a ref so `fetchUserData` is stable |
| 5 | **High** | `/admin/courses` crashed (`uploadMaterialMutation is not defined`) | Renamed the `useMutation` definition back from `_uploadMutation` |
| 6 | **High** | `/settings/notifications` crashed (`Cannot read … 'grades'`) | Merge fetched prefs against `DEFAULT_PREFS` |
| 7 | **Medium** | Analytics hammered an undeployed edge function → thousands of console/network errors (wastes mobile data) | Edge persistence opt-in via `VITE_ANALYTICS_EDGE_ENABLED` (default off) |
| 8 | **Medium** | Header showed permanent false "Backend Offline" badge | Health check now uses `VITE_API_URL` + `/api/v1/health` (was unset `VITE_BACKEND_URL`) |

Plus: **Vercel portal build now runs `tsc` before `vite build`** (root
`vercel.json`). The courses crash was a *type error* that shipped because the
Vercel build never type-checked (GitHub Actions does, but it's quota-blocked).
`tsc` is clean (0 errors), so the deploy gate is safe and stops this class of
regression.

## Verified working (live, headless Chrome, real authed session)
- `/admin/dashboard` — renders fully, **errs=0**, Fraunces headers, stat cards,
  7-step "Get Started" checklist, role-routing to `/admin/dashboard`.
- `/admin/classes`, `/admin/users-roles`, `/admin/school-settings`,
  `/admin/integrations` — render cleanly, on-brand, well-designed empty states +
  forms (African-context placeholders).
- Backend `/api/v1/health` → JSON; `/api/v1/users/me/profile` → correct profile
  JSON with the QA session; CORS preflight returns proper headers; disallowed
  origins get none.

## Full verification (comprehensive sweeps)
- **Crash sweep — 0 crashes across 334 routes.** Granted the QA user 16 roles
  (admin/teacher/principal/finance/bursar/parent/student/nurse/hod/counselor/
  security/registrar/instructor/professor/school_owner/owner) so it could reach
  nearly every role surface, then machine-loaded all 334 non-platform routes:
  **ok=331, crashes=0**, 3 redirects (all correct auth aliases: `/signin`→`/auth`,
  `/signup`→`/school-admin/signup`, `/verify-email`→`/school-admin/signup`). The
  entire authenticated page surface renders without crashing. (QA user reverted
  to admin-only afterward.)
- **Portal unit suite — 19,628 passed / 19,686.** The 5 "failures" had **zero
  assertion errors** and a "Worker exited unexpectedly" error over a
  resource-strained ~3h run (capped workers on this machine) — i.e. worker
  crashes, not logic regressions. Confirmed: a targeted re-run of the full blast
  radius of tonight's changes (analytics, auth context/profile manager, backend
  health, courses, notifications, pwa indicator) = **210/210 pass**, and each
  changed file's own suite passes (backend 14, analytics 31, auth 27, courses 5,
  notifications 3). Backend typecheck + portal typecheck both clean (0 errors).

## Notes / lower-priority findings (not blockers)
- A fast 80-route crash-sweep flagged many `/admin/*` routes "redirecting" to
  dashboard/onboarding/setup. On re-check at human speed this splits two ways:
  - **Timing artifacts** — e.g. `/admin/security` loads fine at human speed; the
    sweep's 1.8s settle was just too short for the auth bootstrap. The bootstrap's
    fallback profile (`onboarding_complete:false`, shown briefly while the profile
    fetch is in flight) is what produced the `/onboarding` / `/setup-required`
    bounces under rapid load. Worth hardening so a *slow* profile fetch never
    bounces a real user, but it doesn't reproduce at normal speed.
  - **Route duplication, not a real access block** — `/admin/usage` and
    `/admin/departments` redirect for the `admin` role because those exact paths
    aren't in the role's capability list. But the *feature* is reachable: there's
    a separate registered `/departments` route (shared.routes.tsx) that `admin`
    **can** access. So real admins navigating via the sidebar aren't blocked —
    these `/admin/*` paths are alternate/duplicate routes not mapped to `admin`.
    Low-priority cleanup: collapse the duplicate department/usage routes to one
    canonical path so direct links don't dead-end. Not user-facing.
- Several integration features have `useMutation`/`useQuery` hooks defined but
  never invoked (Zoom create-meeting, Teams create-channel, assign-instructor,
  platform tenant-directory query). Dead/incomplete wiring, not crashes.
- A few admin routes (announcements, calendar, audit-logs) are RBAC-gated away
  from the plain `admin` role — confirm that's intended vs a permission mapping.

## Test user to clean up
`qa-visual@brightpath.test` (tenant active, admin) was created for visual QA.
Remove via the "Cleanup Test Users" utility when convenient.
