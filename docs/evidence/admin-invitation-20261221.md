# First school administrator invitation — bounded build evidence

Verdict: PARTIAL (in-lane implementation complete; owner-controlled integration updates remain).
Base: 63fd42fbbc. Branch: feature/portal-admin-invitation-20261221.

## Confirmed gap and authority

One part: the platform operator's first-school administrator invitation screen.
On the launch checkout, apps/portal/src/routes/identity.routes.tsx:51-56 mounted
only the staff invitation page and self/relationship pages. The staff page at
apps/portal/src/pages/identity/IdentityInvitationsPage.tsx:33-49 uses the caller's
authorized schools; invite-ceiling-options.ts:16-26 only offers teacher,
finance_preparer and finance_approver. useInviteStaff.ts:49-56 posts to the
school-scoped endpoint. PlatformTenantLifecyclePage.tsx:98-119 had lifecycle
actions but no administrator-invitation entry.

The existing backend controller at
backend/src/identity/platform-administrator-invitations.controller.ts:59-91
already implements the operator path. Its DTO accepts only intent_id,
leaf_school_id and contact_email; the tenant comes from the path and the server
fixes the role (dto/platform-administrator-invitation.dto.ts:4-30).
INV-AUTHZ-044 (current lines 5225 onward) specifies this first-administrator
path; INV-SEC-268 requires invitation-bound elevation. The exact binding is
implemented at backend/src/auth/web-credentials/invitation-elevation.helper.ts:40-52.
No new invariant clause, backend contract, migration or activation is proposed.

## Implemented boundary

/ platform-admin / administrator-invitations (without spaces) is an RBAC route
bound to BP-INVITATION-ISSUE-001. The tenant lifecycle actions link to it.
The MUI page accepts provisioning's tenant and leaf-school references and an
administrator email. These references are operator inputs, not authorization;
the backend validates their relationship and live platform authority.

The API client uses the existing backend/BFF transport. It sends exactly the
validated DTO fields and one intent as both intent_id and Idempotency-Key.
PLATFORM_ROLE_GRANT step-up receives digests matching the existing server's
field order, operation domain, target, contact and intent. It does not request
an unrelated tenant ROLE_GRANT elevation or allow a caller-selected ceiling.

Only an answered issuance displays success. Link and receipt live only in
component state, not React Query, durable storage or a replay queue. Link hiding
scrubs it from state; replay without a link displays the existing link-unavailable
panel. Unknown outcomes (lost response, 408, 429 or 5xx) freeze the exact request
and offer an explicit same-intent retry. A definitive refusal enables a new
intent. An in-flight ref suppresses duplicate submissions. Offline submits and
submits after a step-up that finishes offline send nothing.

This does not implement platform invitation revocation or link reissue; the task
is first-administrator issuance. It does not depend on SEC-113.

## Executed checks (commands and final lines)

Dependency prerequisite:
  CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
  Done in 35.7s

The brief's shorthand `pnpm --filter @brightpath/portal test ... --maxWorkers=2`
was rejected by pnpm before Vitest started:
  ERROR  Unknown option: 'maxWorkers'
Use the explicit `run test` form below so the worker cap reaches Vitest.

Failing first, page absent:
  nice -n 10 pnpm --filter @brightpath/portal run test src/tests/receipts/admin-invitation.g52.test.tsx --maxWorkers=2; result=$?; printf 'ADMIN_INVITATION_BEFORE_FIX exit=%s\n' "$result"; exit "$result"
  ADMIN_INVITATION_BEFORE_FIX exit=1
  Error: Failed to resolve import "@/pages/identity/AdministratorInvitationPage" from "src/tests/receipts/admin-invitation.g52.test.tsx". Does the file exist?

Mutation: changed `if (uncertain(error))` to `if (uncertain(error) && false)`.
The lost-answer, 503 and 408 receipt tests failed because unknown-outcome copy
and retry were missing. The run also exposed a test-fixture URL issue (jsdom's
URL is not the node:fs URL); the test now imports node:url's URL explicitly.
  nice -n 10 pnpm --filter @brightpath/portal run test src/tests/receipts/admin-invitation.g52.test.tsx --maxWorkers=2; result=$?; printf 'ADMIN_INVITATION_MUTATION exit=%s\n' "$result"; exit "$result"
  ADMIN_INVITATION_MUTATION exit=1
  Tests  4 failed | 3 passed (7)

Restored guard, explicit Node URL, and expanded receipt cases; no repeated
passing run of these suites:
  nice -n 10 pnpm --filter @brightpath/portal run test src/tests/receipts/admin-invitation.g52.test.tsx src/tests/receipts/g52-receipt-census.test.ts --maxWorkers=2; result=$?; printf 'ADMIN_INVITATION_RESTORED_AND_CENSUS exit=%s\n' "$result"; exit "$result"
  ADMIN_INVITATION_RESTORED_AND_CENSUS exit=0
  Tests  21 passed (21)

The transport-stub test drives the real page and API client and asserts exact
path, DTO, idempotency header, elevation purpose and both server-compatible
digests. The step-up broker is mocked at its invocation boundary; this is not
a real browser/BFF/backend or MFA-provider receipt.

Sibling lifecycle and exact navigation snapshot:
  nice -n 10 pnpm --filter @brightpath/portal run test src/pages/tenancy-lifecycle/platform/__tests__/PlatformTenantLifecycle.US-36.3.test.tsx src/components/navigation/capability-projection/FR-010.prototypeModulesAbsent.test.ts --maxWorkers=2; result=$?; printf 'ADMIN_INVITATION_LIFECYCLE_NAV exit=%s\n' "$result"; exit "$result"
  ADMIN_INVITATION_LIFECYCLE_NAV exit=1
  Tests  1 failed | 11 passed (12)
The failure is caused by this change: the exact snapshot needs the appended
/platform-admin/administrator-invitations -> BP-INVITATION-ISSUE-001 pair.
It is not claimed as inherited or passing. The lifecycle suite's five cases passed.

ESLint (from apps/portal):
  pnpm exec eslint src/pages/identity/AdministratorInvitationPage.tsx src/lib/api/identity/administrator-invitation-api.ts src/routes/identity.routes.tsx src/components/navigation/capability-projection/navOperationBindings.ts src/tests/receipts/admin-invitation.g52.test.tsx src/pages/tenancy-lifecycle/platform/PlatformTenantLifecyclePage.tsx --no-warn-ignored --max-warnings=0; result=$?; printf 'ADMIN_INVITATION_ESLINT exit=%s\n' "$result"; exit "$result"
  ADMIN_INVITATION_ESLINT exit=0

  nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest && nice -n 10 node scripts/check-tenancy-invariants.mjs; result=$?; printf 'ADMIN_INVITATION_TENANCY exit=%s\n' "$result"; exit "$result"
  ADMIN_INVITATION_TENANCY exit=0
  selftest OK: 38 probe and ratchet cases hold

  nice -n 10 node scripts/security-inventories.mjs --check; result=$?; printf 'ADMIN_INVITATION_SECURITY_INVENTORY exit=%s\n' "$result"; exit "$result"
  ADMIN_INVITATION_SECURITY_INVENTORY exit=1
  docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write

One portal typecheck, after all source/test edits:
  python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter @brightpath/portal run typecheck; result=$?; printf 'ADMIN_INVITATION_TYPECHECK exit=%s\n' "$result"; exit "$result"
  ADMIN_INVITATION_TYPECHECK exit=0
  portal typecheck: 0 errors (baseline 0, syntax-class 0)

  python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node scripts/check-backend-jest-mount-scope.mjs && nice -n 10 node --test scripts/script-tests-registered.test.mjs; result=$?; printf 'ADMIN_INVITATION_GATE84_REGISTRATION exit=%s\n' "$result"; exit "$result"
  ADMIN_INVITATION_GATE84_REGISTRATION exit=0
  PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)
  ℹ pass 15

## Owner handoff

catalogue_entries_needed: []
The existing POST /api/v1/platform/tenants/:tenantId/administrator-invitations
already belongs to BP-INVITATION-ISSUE-001. No backend endpoint was added.

regen_needed:
- docs/security/inventories/crypto-inventory.json, through the canonical generator:
  node scripts/security-inventories.mjs --write
  Then node scripts/security-inventories.mjs --check and its owning inventory gate.
  Reason: the new page/client mint UUIDs and the client uses SHA-256 for the
  existing operation-bound step-up. Generated inventory files are owner-held.

baseline_changes_needed:
- file: apps/portal/src/components/navigation/capability-projection/FR-010.prototypeModulesAbsent.test.ts:58
  direction: append the one reviewed binding to the exact expected array
  reason: new operator invitation route maps to the existing operation.
  This is a snapshot maintenance handoff, not a floor/ratchet increase.
No baseline, pin, allowlist, inventory, release catalogue or generated file was edited.
The receipt census gains only two suite-covered units, not residue.

follow_ups:
- Owner applies the two out-of-lane updates above and reruns their checks.
- Browser/BFF/backend integration, accessibility and adverse-network acceptance
  remain unproved. Operator authority and MFA must be exercised in an approved
  local browser environment; nothing here establishes release activation.
- Evaluate a tenant/school picker only when an operator-scoped, authorized read
  projection is available; this build uses provisioning references and the
  existing server validation, without adding endpoints or unbounded lists.

unrun:
- Browser/device/real database/Docker checks: prohibited by this bounded job;
  no new browser test or claim of browser conformance is supplied.
- Canonical backend receipt: backend unchanged, Docker prohibited.
- Production build: not a substitute for the owner-held integration gates;
  typecheck and focused tests were run instead.

## LESSONS

pnpm shorthand rejects the worker option | explicit `run test` | task recipe's
implicit pnpm command at prompt.md:71 | Vitest startup logs show --maxWorkers=2
reaches the runner | rejected invocation followed by the real failing-first run.

jsdom URL passed to node:fs | explicit node:url URL | test runtime's browser URL
is not node:fs's URL contract | route-discovery assertion | mutation run exposed
Invalid URL; restored combined suite passed its route assertion.

New route makes exact navigation snapshot stale | handoff, not an out-of-lane
edit | FR-010.prototypeModulesAbsent.test.ts:58 exact array | owning test | one
failure shows precisely the added pair; owner must restore that gate.

New crypto sites make generated inventory stale | canonical regeneration
handoff | security-inventories.mjs:50-52 freshness comparison | --check |
checker reports the exact owner-held file; no stale generated file was rewritten.

## Completion boundary

Reversible local implementation only. No deployment, hosted provider access,
migration, signing, activation or production approval. Rollback is the ordinary
reviewed revert of this bounded commit; no persisted schema/data change exists.
