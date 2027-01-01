# b0101 operator-actions: What a platform operator does with releases, trials and suspensions (J028 J029 J030 J031 J032 J034)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101.
> Deliver ONE new branch `feature/cloud-b0101-operator-actions`. Report `docs/evidence/cloud-reports/b0101-operator-actions-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
`origin/feature/cloud-b1231-operator-release-finish` holds an older attempt. Carry what fits by hand; do NOT merge it.
1. Release control (J028, J029): `apps/portal/src/pages/platform/cohort-profiles/ReleaseControlPage.tsx:5` only reads. Add the forms that draft and admit a manifest (`POST /api/v1/control/manifests`) and that move it on (`POST /api/v1/control/manifests/:id/transitions`), each offering only what the server says is possible next. Nothing is activated by the build itself.
2. The page `/platform-admin/release-control` has no menu entry (J028 to J031): add it to the platform menu, bound to the operations the page calls.
3. Trial start (J032) and suspension with lift (J034): `TrialStartDialog.tsx:79` and `EntitlementSuspensionDialog.tsx:109` in `apps/portal/src/pages/tenancy-lifecycle/platform` post without offering the second factor the server asks for (LIFECYCLE.STEP_UP.REQUIRED). Use the portal's shared step-up and retry under the same intent. The suspension dialog takes a typed subscription id: replace it with a list from the server.
4. `backend/src/tenancy-lifecycle/tenant-subscription-terms.controller.ts:126-127` still asks for the PLATFORM_ADMIN label, which no product path writes: the live operator grant and the signed roster duty decide alone.
5. The trial, suspension and lift operations get their own catalogue rows with their own pending requirement ids, on no release list (`backend/release-catalogue-unmapped.baseline:2515-2517` loses those three lines).
AC1: one HTTP journey over the real guard chain from an empty school to the finished act, by people who hold only the stored grant. AC2: for each write, a refusal test for: a role label only, another school's grant, another tenant, a missing second factor, a grant ended while waiting for the lock, the author approving their own, the same intent from another person. AC3: a repeated request with the same key gets the stored answer from the response envelope (`storedAnswer`, or read `data` from it) and only after the same live read. AC4: a portal test that the person who holds only the grant reaches the page from the menu and completes the act, and a person without it sees no entry.
Look first: `git grep` the tables, routes and screens named here on the base. What exists is used, never built a second time. If the whole item is already there, report DONE with file:line and build nothing.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished point, so that a stop loses nothing.
