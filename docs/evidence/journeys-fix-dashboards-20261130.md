# P7 journeys: fix dashboard and admin-screen failures (2026-11-30)

Source record: `~/Projects/BrightPath-runtime/evidence/listA-20261123/REBUILD-20261130.md`
(staging stack built from dev 62479e1f99). Logs read: run-212219.log, run-213145.log,
run-201630.log, and the error-context.md files under their artifacts-<stamp> folders
(no trace.zip opened). Branch `feature/journeys-fix-dashboards-20261130`.

Scope note: the Playwright journeys need the staging stack, which was not started or
re-run in this task. Every e2e change below is therefore UNVERIFIED by a browser run. The
verification here is the vitest test, eslint, tsc and the repository gates listed at the end.

## 1. multi-role-dashboard.spec.ts:93 (admin dashboard heading)

Failure: `getByRole('heading', { name: /admin dashboard/i })` not found for the `admin` session
(run-212219.log: "Error: element(s) not found", at authenticated-view.ts:22).

Observed server/screen state (artifacts-212219 error-context.md): the admin session landed on
`/admin/role-grants`, heading "People · School access". Its navigation lists only "School access".

Cause (test defect, principal choice): `auth.fixture.ts` `adminPage` is the `admin` principal, which
`auth-principals.ts` sets to `E2E_ADMIN_*` when present (auth-principals.ts:179, runner exports
E2E_ADMIN_EMAIL). That account is the invited step-up administrator, a grant-only principal with no
`admin` user_roles row. Its home is the first bound admitted route
(`grantRouting.ts:37` grantHomeRoute, used by `useAuthRedirect.ts:75`), which is /admin/role-grants
under feature 21 FR-019 / OWNER-GRANT-001 Option A. The product behaves as specified; the assertion
used the wrong principal. The spec's own note (auth-principals.ts:208-211) says the same thing:
"a denial observed with it would prove nothing".

The role-holding seeded administrator (`synthetic-seed.sql:52` label `admin`, `:355-359` user_roles
insert) reaches /admin/dashboard through `roles-admin.ts:48` (ADMIN_ROLES.admin routes).

Fix (spec only): multi-role-dashboard.spec.ts:90-99 uses `seededAdminPage` and
`authRequirements.seededAdmin`.

Proof: `apps/portal/src/tests/lib/e2e-admin-principal-landing.test.ts` (new). It pins that the
`admin` label reaches the four admin screens, and that the grant-only `school_administrator`
reaches none of them and lands on /admin/role-grants. Result: see section 5.

Why no failing test before the fix: the server answered correctly and the portal route table is
correct. The failure is in which principal the journey used, so there is no server-side defect to
reproduce with a failing test. The run log is the reproduction.

## 2. student-enrollment.spec.ts:37, :49, :90, :131 (admin headings)

Failure: the three admin-screen tests, by the line numbers in run-213145.log (lines 17-19): `enrollment
manager` at student-enrollment.spec.ts:37, `admin enrollment` at :41, `student bulk import` at :45, each
"element(s) not found". The REBUILD note cites :49, :90, :131 for these; the run log's line numbers are the
ones used here. artifacts-213145 error-context.md shows the same grant-only landing (/admin/role-grants,
"People · School access").

Cause: the same principal defect as section 1. `/admin/enrollments`, `/admin/enrollment` and
`/admin/student-import` are admitted by the `admin` label (roles-admin.ts:58-60, admin routes) and not
by `school_administrator` (roles-admin.ts:287-291, routes are only role-grants, identity/invitations,
students/onboard).

Fix (spec only): the three admin-screen tests move to a new describe at
student-enrollment.spec.ts:38-61, using `seededAdminPage` and `authRequirements.seededAdmin`. The
`/students` test stays on `adminPage` (it passed in run-213145.log: "student list renders for a real
admin session (405ms)"). The three admin-screen tests were not re-run.

Note for the owner: the BACKEND_AVAILABLE block (student-enrollment.spec.ts, "authenticated backend")
still uses `authRequirements.admin` and is out of scope here (not in the failure list).

## 3. full-commercial-platform.spec.ts:47 (sign-up path): OPEN QUESTION, NO CHANGE

Failure: `expect(pathname).toBe('/accept-invitation')` received `/identity/accept` (run-201630.log:
"Expected: \"/accept-invitation\" / Received: \"/identity/accept\"").

Facts from source:
- The sign-in button navigates to `/accept-invitation` (`apps/portal/src/pages/Auth.tsx:286`).
- The legacy route forwards to `/identity/accept` (`apps/portal/src/pages/AcceptInvitation.tsx:9,16`;
  `apps/portal/src/routes/public.routes.tsx:127-128`).
- Feature 96 O-96-3 (features/feature-96-workflow-identity-enrolment.md:302) decides the link form
  `/accept#t=<token>` and says "the legacy path route is removed at the cutover that cancels pending
  invitations". The cutover has not happened in this build.
- Feature 05 and US-21.3 name no destination path for the sign-in button.

The spec does not decide whether the button's destination path is /accept-invitation, /identity/accept,
or /accept. The rule is to stop and ask rather than guess. Options for the owner:
(a) keep /accept-invitation as the assertion (the button's current target, and the forward is kept);
(b) assert the forwarded /identity/accept (the page that accepts; the forward is documented in code only);
(c) change Auth.tsx:286 to the O-96-3 link form /accept (a product change, which needs a decision).
Not changed in this task.

## 4. ux-accessibility-critical-journeys.spec.ts and ux-deployed-journey-synthetics.spec.ts

Failure: run-212346.log / run-212845.log. The harness wait ran to the timeout (240000 ms at :78;
"Failed to fetch dynamically imported module .../src/lib/ux/ux-a11y-audit.ts" at :203). The
specs' gate is `E2E_SERVE_BUILD === 'true'`, which the v3 runner never exports, while the staging
portal is a built dist that answers the harness paths with the SPA index.

Cause (test defect, skip gate): `ux-harness-served.ts` already has `uxHarnessServed` and
`uxAuditModuleServed` (the probe), but no spec imported it.

Fix (spec only):
- ux-accessibility-critical-journeys.spec.ts:137-141 adds `test.beforeEach` that probes both paths and
  calls `testInfo.skip(!served, UX_HARNESS_NOT_SERVED)`; imports at :14.
- ux-deployed-journey-synthetics.spec.ts:56-58 adds the same probe for the harness path; import at :9.
- The existing E2E_SERVE_BUILD gate is kept.

Effect (owner-visible): on a built staging portal these journeys report NOT VERIFIED with a stated
reason instead of timing out. They do not pass. Coverage of these two UX journeys on a built artifact
is still open.

Not run: neither spec was run.

## 5. Verification (this session)

Results are quoted from commands run in this session.

- Proof of the new vitest file (`apps/portal/src/tests/lib/e2e-admin-principal-landing.test.ts`,
  10 cases): "Tests  10 passed (10)" from `npx vitest run src/tests/lib/e2e-admin-principal-landing.test.ts --maxWorkers=3`.
  The file was run from apps/portal. The vitest run passed; the process exit code was not captured for
  that run because of a pipe to tail (see the claims in the final report).
- eslint on the new vitest file: `eslint_src_exit=0` (`npx eslint --max-warnings=0 --no-warn-ignored src/tests/lib/e2e-admin-principal-landing.test.ts`).
- eslint on the e2e files: eslint's config ignores `e2e/`; without `--no-warn-ignored` it prints
  "File ignored because of a matching ignore pattern" for each e2e file and exits 1 because of those
  warnings. The e2e files were type-checked instead (below).
- tsc on the e2e surface: `tsc_e2e_exit=0` (`npx tsc -p tsconfig.e2e.json --noEmit`).
- Portal typecheck ratchet (`bash scripts/portal-typecheck-ratchet.sh`): output line
  "portal typecheck: 0 errors (baseline 0, syntax-class 0)" and final line "PASS". Exit code: see final report.
- Root gates, each with exit 0: check-release-catalogue (`release-catalogue: entries=102 failures=0`),
  check-tenancy-invariants, portal-vacuous-test-ratchet (`PASS`), ledger_integrity (`PASS: ledger integrity derivation holds`),
  check-cross-surface-source-proofs (`PASS`).

Not run: the backend checks in the brief (prisma generate, tsc -p tsconfig.build.json, jest on touched
folders, the contract-pattern jest run). No backend file was changed. The full Playwright e2e run was not
run (no staging stack in this task).

## 6. Files changed

- apps/portal/e2e/multi-role-dashboard.spec.ts (admin dashboard test uses seededAdminPage)
- apps/portal/e2e/student-enrollment.spec.ts (admin screens use seededAdminPage in a new describe)
- apps/portal/e2e/ux-accessibility-critical-journeys.spec.ts (probe-based skip)
- apps/portal/e2e/ux-deployed-journey-synthetics.spec.ts (probe-based skip)
- apps/portal/src/tests/lib/e2e-admin-principal-landing.test.ts (new, 10 cases)
- docs/evidence/journeys-fix-dashboards-20261130.md (this file)

No baseline, floor, ratchet, generated file or migration was changed.

## 7. Mutation (not run; per brief the CTO runs mutation proofs)

If the `admin` role route table lost `/admin/dashboard` (roles-admin.ts:48), the new
"reaches /admin/dashboard" case of the admin-label describe in e2e-admin-principal-landing.test.ts fails.
