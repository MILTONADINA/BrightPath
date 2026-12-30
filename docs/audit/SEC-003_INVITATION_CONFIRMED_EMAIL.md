# SEC-003 — invitation acceptance and confirmed provider addresses

## Boundary and provenance

SEC-003 concerns a subject accepting an addressed invitation using only the
email claim in its token. INV-AUTHZ-053 requires the live provider account's
confirmed address, read inside the acceptance transaction, to match the
invitation. The token claim remains only an early refusal hint.

The salvage uses `git cherry-pick -x --no-commit` from these reviewed source
commits, combined into one commit as required by the worker assignment:

- `f36de7e4c705200628c988cbf4e218e74cf3a634`: both acceptance paths and
  regressions.
- `6f6d122e8a973614c3460d7ff461185efc6acd8f`: admin-attach sibling path
  (INV-SEC-109).
- `92359bb5f641bf5b40696dcf72bb2034587d60f7`: first-administrator provider
  fixtures.
- `f61b3771d590a787bfb678083cb87987663c2adb`: tenancy proof-citation
  maintenance.

Conflict resolution retains current-dev clauses, exact email matching, the
304-row tenancy triage pin, invitation tenant binding, inviter-ceiling checks,
and the existing generic refusal/floor. Catalogue edits move citations only; no
allowance, floor, assertion threshold or debt baseline is added.

## Regression scope

The identity and legacy onboarding attack specs cover an unconfirmed account
with a matching token claim, a confirmed account with a different address, and
legitimate confirmed acceptance. Identity additionally covers tenant-less
subjects: neither rejected account may be bound, granted, consumed or mirrored.
Legacy onboarding's provider double is available only inside the transaction;
its refusal assertions cover consumption, profile, role, mirror and audit
writes. The new fixtures obtain PrismaService through Nest's typed testing
container, not `as never` casts or an unconstructed prototype assigned to a
service type.

The two original first-administrator failures were fixture omissions: their
in-memory provider had no confirmed-address query. The carried-forward fixture
models confirmed accounts keyed by subject. The same new read also requires
fixture-only additions in the tenant-provisioning, two-tenant/sibling-school,
and exact-identifier attack worlds; their existing assertions remain intact.

Existing assertion adjustment for an additional read:

- `backend/src/identity/f21-row-proofs-fr-025-fr-026.spec.ts`: before, every
  existing refusal asserted that no transaction opened; after, those refusals
  still assert no transaction and the new `unconfirmed_contact` refusal asserts
  exactly one transaction. The provider fact must be read there. The timing
  profile spec likewise expects one transaction only for this new reason.

Gate [41] rejected the imported clause's new UNENFORCED admission. The clause
now cites backend Jest gate [28] and its two suite-collected behavioral specs,
which enforce the actual transaction check. A token claim is not prohibited as
an early hint, so a proposed source rule banning all claim references would not
describe the contract. No traceability baseline is raised.

## INV-VERIFY-013 sibling sweep

The sweep searched provider-account reads, email confirmation flags, invitation
acceptance callers and contact-to-identity lookups, then inspected their
semantics rather than treating every address use as authority.

- `users-create-identity.helper.ts`: fixed. Admin attach now reads the shared
  confirmed-provider-address helper before matching a pending invitation or
  writing a profile. Its attack regression rejects an unconfirmed account.
- `identity-invitation-accept.helper.ts` and
  `onboarding-invitation-acceptance.service.ts`: fixed in their acceptance
  transactions. Guardian acceptance shares the identity transaction guard.
- `auth/web-ceremonies/invitation-setup.helper.ts`: setup does not accept an
  invitation or issue a grant. Existing subjects are not password-reset by
  address matching. The new-subject provider adapter in
  `gotrue-ceremony-provider.helper.ts` explicitly sends `email_confirm: true`
  under the approved mailed-link ceremony. Acceptance still independently checks
  the provider fact; a profile's `email_verified` flag is not authority.
- `users-profile.service.ts`: missing self-profile provisioning copies contact
  data for the authenticated subject id, without tenant membership or grants.
- `auth/username-resolution.helper.ts`: translates an already tenant-bound
  username for credential intake, not invitation redemption or mailbox proof.
- `auth/web-ceremonies/recovery-ceremony.helper.ts` and
  `communication/email/system-email/resolvers/ceremony-link-resolution.helper.ts`:
  resolve delivery recipients for single-use recovery/setup links; sending a
  challenge is not proof that its recipient has completed it.
- `misc/misc-staff-profile-provisioning.helper.ts`: authorized provider
  invitation and employment provisioning; explicitly writes no role, access
  grant or session and returns `access_granted: false`.
- `supabase/functions/_shared/provisioning-attempt.ts`: reconciles a dispatched
  creation using both address and the server provisioning-attempt marker;
  address alone cannot adopt an existing account.
- Portal's `ProtectedRoute.tsx` verification flag is presentation, not the
  authoritative acceptance boundary. Shared client types do not grant mailbox or
  tenant authority.

This is a bounded source review, not provider execution or a claim that all
identity workflows are code-converged.

## Verification limits

The worker rules prohibit running the whole backend suite and reserve it for the
canonical runner. That prohibition takes precedence over the task body's
conflicting whole-suite command and its `--maxWorkers=4`; local Jest consumers
are capped at three workers. Full-suite coverage and canonical receipts remain
for the orchestrator. No production service, database migration, deployment,
GitHub write or push is part of this change.

No DTO or controller changes, so OpenAPI regeneration is not needed. Freshness,
breaking-contract and response-schema checks remain applicable. Local evidence
must not be promoted to canonical finding closure or release approval.

## Local execution record

- Backend build typecheck: exit 0. Changed backend TypeScript ESLint: exit 0.
- Traceability check and its selftest: exit 0; duplicate-gate-label checks:
  exit 0. Tenancy invariant check and selftest: exit 0. OpenAPI breaking and
  response-schema checks: exit 0.
- Provider-guard mutation across both acceptance paths and admin attach:
  expected exit 1, 3 failing suites, 10 failing and 4 passing tests. The
  unconfirmed/mismatching accounts were accepted with the checks removed.
  Restoring the checks gave exit 0, 4 suites and 25 tests passing, including the
  first-administrator invitation flow.
- The broad identity/onboarding/auth/users diagnostic run returned exit 1: 460
  passing and 7 failing suites; 5,398 passing and 20 failing tests. It ran
  before the additional shared-world fixture repairs above. The restored
  ten-suite regression run then had 116 passing tests and one timing failure
  (p95 spread 53.57749999999942 ms against the unchanged 50 ms bound). An
  unchanged isolated run of both opacity/timing suites returned exit 0: 2 suites
  and 15 tests passing. No timing assertion or bound was changed.
- Verification remains blocked by an existing, unchanged candidate-list spec:
  `backend/src/auth/role-grants/role-grants-candidates.spec.ts:204` reproduced
  `Exceeded timeout of 60000 ms for a test.` on a single-worker retry. Its
  subsequent no-read assertion at line 229 also received one transaction call.
  This candidate-list endpoint does not execute the invitation guard.
  The unrelated implementation and its existing assertions were not changed.
  This work does not claim a clean module battery or canonical verification.
- The unchanged single-worker retry returned exit 1: 2 failing suites, 3
  failing and 33 passing tests. Both the candidate-list timeout and the
  auth-dev-registration timeout reproduced. Per the assignment's unrelated-test
  stop rule, the still-running isolated OpenAPI freshness build was cancelled
  by its recorded PID after that blocker. Freshness was attempted, not passed;
  it remains required on the canonical runner. No schema was regenerated.
