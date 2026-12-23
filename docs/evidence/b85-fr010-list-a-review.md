# Batch 85: FR-010 list A review of the administrator invitation binding (2026-12-22)

Verdict: PATH A is not clean. PATH B refused: review point (iv) fails, so the entry
`['/platform-admin/administrator-invitations', 'BP-INVITATION-ISSUE-001']` is not added to
the expected list. Repaired in the product instead (the smallest repair, widened task
order of the CTO): the binding is removed and the FR-010 expected list is unchanged.

Head reviewed: `c15cdd9c82`.

## Cause

- Commit `85a0dbd731` (2026-12-21 23:00:55 CST): "fix(portal): add missing operator
  administrator invitation page; receipt tests and typecheck prove wiring".
- Join `40dacc8e3c` (2026-12-22 00:52:53 CST): "merge(integration): retain teacher and
  administrator bindings; invitation and census tests pass".
- The builder's own record already named this red as a handoff
  (`docs/evidence/admin-invitation-20261221.md:87-93`, `:130-133`).

## Path A (take the join out): not clean

Trial: `git revert -m 1 --no-commit 40dacc8e3c` (no textual conflict), then
`git revert --abort`.

- `apps/portal/src/release/enabled-screens-census.test.ts:92` fails:
  `/platform-admin/administrator-invitations: expected null not to be null`. The row it
  reads was added on the batch after the join by `c36c1b1b20`
  (`apps/portal/src/release/enabled-screens.ts:26`, pinned by
  `apps/portal/src/release/enabled-screens.test.ts:14`).
- `node scripts/security-inventories.mjs --check`: `crypto-inventory.json is stale`. The
  generated inventory gained the screen's two files in `6260fbb9dd`, after the join.
  `scripts/masterpiece/reachable_files.json:2252` and `:3565` list them too.

The trial ran those checks and two sibling test files, not the portal type check.
A clean removal needs `40dacc8e3c` and `c36c1b1b20` out and then the regeneration owner's
run. The batch would lose the operator's first-administrator invitation screen
(OWNER-INVITE-002) and its button on the tenant lifecycle page.

## Path B: the five points

(i) Route and guard: the route exists.
`apps/portal/src/routes/identity.routes.tsx:56`; `components/RBACRoute.tsx:24-35` asks
`hooks/useCapabilities/useCapabilities.ts:66-70`, which admits by the build list, then by
role route ownership (`roles-admin.ts:6`, `/platform-admin` owns its children), then by
grant binding (`capability-projection/grantRouting.ts:73-84`). Backend:
`backend/src/identity/platform-administrator-invitations.controller.ts:65-75` (session,
release gate `:42-56`, recent reauthentication, MFA; live platform grant in the helper).

(ii) Catalogue: listed, not activated.
`backend/src/release-catalogue/release-catalogue.entries.ts:3104-3144`, id
`identity.platform_administrator.invitation_issue`, "listed, initially DISABLED"
(`:3105`); served only when the active manifest admits the id (`:3101-3103`). Binding
pinned at `release-catalogue-fr-007.spec.ts:66-67`. Nothing was changed.

(iii) Client: published operation, hand-written call.
`apps/portal/src/lib/api/identity/administrator-invitation-api.ts:39-40` posts a
hand-written path through `backendApi`, not the generated client. The operation is
published (`backend/openapi.json:208677`,
`packages/shared/src/api/generated/operations.ts:10813-10815`). The sibling
`identity-api.ts:88` does the same. The point does not hold as worded.

(iv) No unbound portal entry admitted: FAILS.
- `backend/src/auth/role-grants/first-school-role.catalogue.ts:196-198`:
  `school_administrator` holds `BP-INVITATION-ISSUE-001`.
- `:186-195`: `platform_operator` does not.
- `backend/src/ux-journeys/platform-operator-operations.helper.ts:33` and `:52-54`: the
  operator's projection is closed to the `platform_operator` list.
- `grantRouting.ts:82-84`: any holder of the bound id is admitted, with no scope test.

So the binding opens the platform operator screen to every school administrator and to no
operator. Proven: `routeAdmittedByGrant` returns `true` for a holder of only that id
(failing line `expected true to be false`, `admin-invitation.g52.test.tsx`). The backend
still refuses the call, so this is a screen exposure, not a data or effect exposure.

(v) Feature clause: silent on who may add; the review rule is not met.
`features/feature-41-ux-journeys.md:94-95` (FR-009, FR-010) name no approver. The test's
own rule (`FR-010.prototypeModulesAbsent.test.ts:55-57`) asks that page and backend guard
name the same school-catalogue operation; this route is a platform control-plane route.
Profile row 10 (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:97`) is the
school administrator's staff invitation (OWNER-INVITE-001), not this screen;
`OWNER-INVITE-002-PLATFORM-ADMIN-INVITATION.draft.md:9-10` says so.

## Repair

The two binding lines are removed from `navOperationBindings.ts`. No principal that could
legitimately open the page loses it: the binding never admitted an operator, and
`platform_admin` route ownership still does.

One expectation changed, and the CTO should accept or reject it knowingly. The joined
builder's receipt test asserted `toBe('BP-INVITATION-ISSUE-001')` for this binding, which
cannot hold together with the FR-010 exact list unless the binding is signed into the list.
It now asserts that a holder of that id is refused the operator page, that the binding is
absent, and that `platform_admin` route ownership still owns the page
(`admin-invitation.g52.test.tsx`). Red with the binding in place: `expected true to be
false`. Green without it: 10 passed. The FR-010 expected list and every gate are unchanged.

## Follow-up, not repaired here

A platform operator known only by a PLATFORM grant (no `platform_admin` role row) cannot
open this screen, with or without the binding. Admitting that operator means changing what
the operator grant holds or publishes, which is an owner decision.
