# W2-01a R10/R11 — governed profile tenant binding and lifecycle recovery

## Authority, outcome and boundary

CTO-TENANT-BIND-002 replaces round 10's unconditional prohibition of non-NULL
tenant changes: it prevented legitimate user removal and GDPR erasure from
clearing departed context or retaining a surviving tenant. INV-TENANCY-027 now
permits only the following membership-backed lifecycle transitions. Reasons
declare intent, not authority; no generic tenant-move API or service-role bypass
is introduced. Import collision quarantine is unchanged.

| Transition | Admission and commit conditions |
| --- | --- |
| NULL to X | Closed first-binding reason: `invitation_accept`, `provisioning_create`, `tenant_onboarding`. Existing authorized writers still establish their membership/grant in the transaction. |
| X to Y, Y non-NULL | `deprovision` or `gdpr_erasure`; prior active Y membership before the UPDATE statement; no active X membership at commit; Y membership still active at commit. |
| X to NULL | `deprovision` or `gdpr_erasure`; no active X membership at commit. |
| Other changes | Reject for every role, including `service_role`. Same-tenant and NULL-to-NULL writes are unchanged. |

The retained users/GDPR journeys use `public.user_roles` as their authoritative
membership store. An extant row is active: this table has no status/expiry field,
and removal deletes it. The database also checks the newer `public.access_grants`
store: status `ACTIVE`, effective window current, no tenant-matching revocation
fact. An active capability grant in the departed tenant therefore prevents a
move/clear; legacy lifecycle reasons cannot bypass that independently governed
grant store. Legitimate grant revocation must precede departure when both stores
are in use. Reasons and table membership never authorize import adoption.

Round 10 introduced `20261208010000_profile_tenant_binding_guard.sql`; round 11
adds `supabase/migrations/20261208020000_profile_tenant_lifecycle_guard.sql`.
No migration present at task start is edited. The job's no-existing-migration-edit
rule takes precedence over the later permission to fold the amendment into R10.
The rollout must apply the forward amendment before relying on
the database backstop, with older scope-changing provisioning writers quiesced.
This report covers repository-local diagnostics and disposable PostgreSQL only,
not canonical backend coverage, convergence, release approval or live rollout.

## Implementation and containment

- Database trigger `profiles_tenant_binding_guard` enforces the amended table
  with SQLSTATE 23514 for every application role, including `service_role`.
  Stable admission excludes memberships created by a later statement or a
  data-modifying CTE in the same statement. A deferred constraint trigger
  `profiles_tenant_departure_guard` checks departure and destination at commit.
  Identity-row locks serialize profile transitions with membership writes.
- Existing NULL-to-tenant updates require `app.tenant_bind_reason` equal to
  `invitation_accept`, `provisioning_create` or `tenant_onboarding`. Missing,
  empty and unknown reasons are rejected. `set_config(..., true)` is local to
  the transaction and does not authorize the next request on a pooled connection.
- Both backend invitation writers declare `invitation_accept` in their binding
  transaction. Founder post-RPC configuration and the three signup SQL functions
  declare `tenant_onboarding`. Replacing those SQL functions preserves their
  existing authorization checks and hardened ACLs.
- Imported staff declares `provisioning_create` only after the shared invite
  helper has persisted its ownership receipt. Profile and public-user writes
  are unique INSERTs. Existing IDs, even same-tenant or tenant-less, are never
  adopted. Identity-insert P2002 is distinguished from employment/staff-number
  conflicts, so ordinary compensation retains its existing custody checks.
- Early and late imported identity collisions retain an unresolved
  `auth_created` / `identity_custody: conflict` operator attempt. No provider
  ban/delete is authorized. Lost quarantine persistence leaves the last durable
  indeterminate state and returns the reconciliation response. The existing
  worker rejects imported non-verified custody before directory recovery.
- No automated release/steal of a cleanup claim is added. An operator must
  establish provider/database outcome before resolving indeterminate work.
- The CI-local migration gate [17] directly executes the owned PostgreSQL runner.
  Its JSON receipt enforces at least 60 executed/passed tests with no pending or
  todo tests. It derives the entire migration list, rather than hand-picking DDL.

## Writer enumeration and dispositions

`node scripts/audit-profile-tenant-writers.mjs` enumerates concrete Prisma and
Edge profile-write calls (including writers that do not set tenant_id). The raw
SQL consent merge in `backend/src/users/users-consent-merge.helper.ts` updates
consents only. Dynamic payloads were traced to their definitions, not assumed
safe from their call sites.

Existing-row tenant writers:

| Writer | Disposition |
| --- | --- |
| `backend/src/identity/identity-invitation-accept.helper.ts:252` | Authenticated subject accepts its own stored invitation; transaction-local `invitation_accept`. Existing tenant predicate remains. |
| `backend/src/onboarding/onboarding-invitation-profile.helper.ts:68` | Legacy authenticated acceptance fills empty fields; `invitation_accept`. Same-tenant predicate remains. |
| `backend/src/organization/organization-init.steps.ts:99` | Authorized founder configuration; `tenant_onboarding`. A different established tenant is rejected by the database. |
| `backend/src/gdpr/gdpr-identity-erasure.helper.ts` | Declares `gdpr_erasure` in the erasure transaction, moves to a proven survivor or clears context on global disable; departed-tenant sessions, including BFF, end atomically. |
| `backend/src/users/users-deprovision.helper.ts`, `profileContextAfterRemoval` | Declares `deprovision` in the membership transaction; clears context on final removal or selects the proven survivor. A sibling-school membership keeps the current tenant; a foreign context is not overwritten by an unrelated tenant removal. |
| `backend/src/users/users.service.ts:137` | Generic directory payload can carry Prisma fields; no binding reason is granted here. Changed established tenant is rejected; an undeclared NULL first binding is rejected. |
| `supabase/functions/onboarding-standalone/rollback.ts:21` | Legacy tenant clearing is prohibited, not allowlisted. Current standalone index is the canonical proxy; retained helper is a reactivation concern. |

Initial-row writers (unique INSERT, or empty-update upsert):

| Writer | Disposition |
| --- | --- |
| `backend/src/misc/misc-staff-import-identity.helper.ts:16` | Unique INSERT only, after persisted create receipt; declares `provisioning_create` in the employment transaction. |
| `backend/src/staff/staff-identity-attachment.helper.ts:22` | Existing unique INSERT and custody fence retained, no existing profile binding. |
| `backend/src/guardians/guardian-import.helper.ts:95` | Unique INSERT for the fresh provisioned identity, no existing profile binding. |
| `backend/src/users/users-create-school.helper.ts:60` | Unique INSERT under existing pending-invitation/identity-email authorization. |
| `backend/src/onboarding/onboarding-invitation-profile.helper.ts:47` | Unique INSERT for an absent accepting subject; existing-profile branch is reason-governed above. |
| `backend/src/auth/web-ceremonies/invitation-setup.helper.ts:225` | Creates NULL-tenant profile; existing row receives empty update. |
| `backend/src/users/users-profile.service.ts:36` | Creates tenant-less profile; existing row receives empty update. |
| `supabase/functions/bulk-create-users/index.ts:409` | Unique INSERT after provider create, not NULL-profile adoption. No update bypass is needed. |

Other concrete profile writers do not assign tenant_id:

- `backend/src/auth/supabase.strategy.ts:179` — lock status.
- `backend/src/gdpr/gdpr-identity-erasure.helper.ts:93` — global anonymization/status.
- `backend/src/organization/organization-onboarding.service.ts:125` — completion flag.
- `backend/src/security/security-lockout.service.ts:76`, :115, :159 — lock status.
- `backend/src/staff/staff-offboarding-exit-report.helper.ts:168` and
  `backend/src/staff/staff-offboarding.helper.ts:317` — archive/status.
- `backend/src/tenancy-lifecycle/staff-transfer.helper.ts:292` — same-tenant school.
- `backend/src/users/user-role-set-replacement.helper.ts:115` — name/email/phone.
- `backend/src/users/users-profile.service.ts:59`, :92 — personal fields/completion.
- `backend/src/users/users.service.ts:190` — password-change flag.
- `supabase/functions/onboarding-group/index.ts:373` — completion flag.

`onboarding-standalone/profile-payload.ts` is a retained pure payload builder,
not an executing writer in the canonical standalone proxy. Its generated
non-NULL tenant value receives no update exception if reactivated.

SQL enumeration uses the post-replay `pg_proc` catalogue as well as source search.
The surviving profile-writing functions are:

- `create_profile_for_signup(uuid,uuid,text,text)` — `tenant_onboarding`;
- `initialize_tenant_for_group_signup(uuid,text,text,text,text,text)` —
  `tenant_onboarding`;
- `initialize_tenant_for_signup(uuid,text,text,text,text,text,text,text)` —
  `tenant_onboarding`.

Earlier migration definitions are superseded, not edited. The historical
`20260207000002_assign_tenant_to_test_user.sql` is a one-time pre-guard data write;
organization/school expand-contract backfills change school columns, not tenant.
The unsafe imported-staff RPC was already dropped by
`20260824010000_drop_unsafe_imported_staff_rpc.sql`.

The post-replay profile triggers are finance materialization generation,
provisioning custody fence, updated_at stamping, tenant-transition identity lock,
stable tenant admission and deferred departure validation. None provides another
tenant-binding writer/exception. No Edge first-binding update
requires a compatibility allow branch, so none is added.

## Restored lifecycle journeys and retained rollback prohibition

The R10 identity-lifecycle owner questions are resolved by CTO-TENANT-BIND-002,
not left as rollout blockers for the retained `user_roles` journeys. Both writers
set their closed lifecycle reason in the same transaction as role removal,
authority-generation invalidation, context recovery and session revocation.
Single-tenant removal ends with a NULL tenant and no role rows. Primary-tenant
removal of a shared identity selects its surviving membership rather than
retaining departed-tenant authorization or disabling the survivor's login.

The legacy standalone Edge compensation remains prohibited and is not reactivated.
Before activating `supabase/functions/onboarding-standalone/rollback.ts`, its owner
must replace tenant clearing with an approved recovery/quarantine flow. The
canonical proxy does not use it; neither lifecycle reason is granted to it.

## Historical R10 evidence (not rerun R11 claims)

Commands ran from the repository root, except the backend type check. Logs below
are under `/Users/milto/.hermes/cache/scratch/`.

- Initial whole-chain reproduction, before production changes:
  `node scripts/run-w2-01a-r10-postgres.mjs`;
  `w2-r10-red-3.log`: `Tests:       15 failed, 3 passed, 18 total`,
  `R10_POSTGRES_TESTS rc=1`. Direct service-role re-parent/clear and undeclared
  bindings resolved instead of rejecting. Late profile/mirror collisions
  succeeded and modified held identities. Early conflicts lacked an unresolved
  identity-bound quarantine. This run also exposed a missing required field in
  the new invitation fixture; that fixture was completed before preservation
  claims. Earlier harness runs failed on fixture UUID casting and the required
  school-profile pair; they are not security-reproduction evidence.
- Restored final PostgreSQL proof:
  `node scripts/run-w2-01a-r10-postgres.mjs`;
  `w2-r10-postgres-final.log`: `R10_WHOLE_CHAIN migrations=708 rc=0`,
  `R10_RLS_ACL_UNCHANGED rc=0`, `Tests:       23 passed, 23 total`,
  `R10_POSTGRES_TESTS rc=0`. Acceptance uses the real role-grant port and persists
  its consumption, tenant binding, grant/event and audit. The provider is a
  test double; no live Auth call is made.
- Drop only the new trigger in the owned disposable database:
  `node scripts/run-w2-01a-r10-postgres.mjs --drop-trigger`;
  `w2-r10-mutation-trigger-final.log`:
  `Tests:       10 failed, 13 passed, 23 total`, `R10_POSTGRES_TESTS rc=1`.
  The original R8 upsert backstop test fails even with the importer fix intact.
- Temporarily restore identity upserts in the new import helper, then run the
  same PostgreSQL command: `w2-r10-mutation-unique.log`:
  `Tests:       5 failed, 18 passed, 23 total`, `R10_POSTGRES_TESTS rc=1`.
- Temporarily resolve collision quarantine instead of retaining operator work:
  `w2-r10-mutation-quarantine.log`:
  `Tests:       7 failed, 16 passed, 23 total`, `R10_POSTGRES_TESTS rc=1`.
- Temporarily wire an unknown reason from the backend binding helper:
  `w2-r10-mutation-reason.log`:
  `Tests:       2 failed, 21 passed, 23 total`, `R10_POSTGRES_TESTS rc=1`.
  Both actual invitation-binding paths fail. All mutations are restored for the
  final green run.
- Bounded preservation:
  `node scripts/run-w2-01a-r10-touched-tests.mjs`;
  `w2-r10-expanded.log`: `Test Suites: 579 passed, 579 total`,
  `Tests:       4853 passed, 4853 total`,
  `R10_TOUCHED_MODULES files=579 maxWorkers=3 rc=0`.
  This includes existing R5/R6/R7 custody/cleanup attacks, plus identity,
  organization, staff, queues, guardians, onboarding and misc module specs.
  It is not the whole backend suite or canonical coverage evidence.

Prettier ran on changed backend files before zero-warning ESLint:
`R10_PRETTIER rc=0`, `R10_ESLINT rc=0`. The type check is run separately in a
tracked background process with an 8192 MB heap. OpenAPI freshness performs its
isolated deterministic production build/export. No wire DTO/controller changes
were made and no generated projection is hand-edited.

## Historical R10 existing-test assertion dispositions

Fixture-only updates supply `$executeRaw` and unique-create delegates to the
existing misc, grant-row, hiring and legacy-acceptance specs. Existing outcome,
no-grant, tenant-day and cleanup assertions are retained.

The insecure persistence-shape assertions are replaced in
`backend/src/misc/misc-staff-import-write.service.spec.ts:98` and :113:

- profile upsert with id-keyed `where` plus scope-changing `update` -> unique
  profile `create` with the same server-owned id, tenant, school and organization
  values in `data`, and explicit return projection;
- public-user upsert `create` payload -> unique public-user `create.data` with
  the same id/tenant/email assertions.

The provider-error negative assertion at :240 is restated from no profile upsert
to no profile create; its original no-write intent is unchanged. Failure doubles
now reject the actual create call, preserving real compensation reachability.

Two obsolete imported-staff upsert debt allowances are removed from the tenancy
triage and its content pin is tightened. No scanner floor, coverage threshold,
OpenAPI exception or security allowance is increased.

## Historical R10 static verification

Observed command receipt lines:

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
  (backend, tracked background process): `R10_TSC_FINAL rc=0`.
- `node scripts/check-spec-traceability.mjs`:
  `R10_SPEC_TRACEABILITY_RESTORED rc=0`.
- `node scripts/check-tenancy-invariants.mjs`: `R10_TENANCY_FINAL rc=0`;
  its `--selftest`: `R10_TENANCY_SELFTEST rc=0`.
- `node scripts/check-openapi-breaking.mjs`:
  `R10_OPENAPI_BREAKING_FINAL rc=0`.
- `node scripts/check-openapi-response-schemas.mjs`:
  `R10_RESPONSE_SCHEMAS_FINAL rc=0`.
- `node scripts/check-openapi-freshness.mjs`:
  `R10_OPENAPI_FRESHNESS_FINAL rc=0`.
- Existing provisioning-custody and signup migration preservation tests:
  `R10_MIGRATION_PRESERVATION rc=0`; `ℹ pass 12`, `ℹ fail 0`.
- Final bounded module run: `R10_EXPANDED_FINAL rc=0`.
- Final formatting and lint: `R10_PRETTIER_FINAL rc=0`, `R10_ESLINT_FINAL rc=0`.

Traceability initially rejected an unregistered runner citation and a Markdown
document inside the mechanical-enforcement field. The runner is now directly
registered in gate [17], and the audit citation is outside that field. Tenancy
initially rejected the two eliminated import-upsert triage citations; only those
obsolete allowances and their content pin were tightened. These initial gate
failures are not represented as passing checks.

## R11 verification and existing-test dispositions

All commands below ran in this worker session. PostgreSQL is an owned disposable
`postgres:17-alpine` container, not the shared Supabase stack. The runner removes
its exact owned container in `finally`. Provider calls are doubles; the public
migration ledger is replayed in full. Provider-owned `auth.sessions` and
`auth.users.banned_until` are fixture additions, not application migrations.

- Before production edits, `node scripts/run-w2-01a-r10-postgres.mjs` returned
  `R11_RED_VALID_FIXTURES rc=1`, with `Tests:       12 failed, 38 passed, 50 total`.
  The failing journey probes demonstrated immutable-tenant rejection and a final
  removal retaining its departed tenant. Initial fixture failures (audit actor,
  provider session table/ban field, paired school rows and legacy role uniqueness)
  were corrected, not presented as security proof.
- The school-scope survivor repro returned `R11_SCHOOL_REPRO rc=1`, with
  `Tests:       1 failed, 50 passed, 51 total`. Choosing an older foreign role
  attempted to depart a tenant that still had a sibling-school membership.
- The extra session/same-statement probes returned `R11_SESSION_REPRO rc=1`, with
  `Tests:       2 failed, 58 passed, 60 total`. School-scoped departure left its
  sessions active, and volatile trigger admission accepted a same-statement join.
- Restored PostgreSQL run: `node scripts/run-w2-01a-r10-postgres.mjs` returned
  `R10_WHOLE_CHAIN migrations=709 rc=0`, `R10_RLS_ACL_UNCHANGED rc=0`,
  `Tests:       60 passed, 60 total`, `R11_POSTGRES_RESTORED rc=0`.
  The original R8 upsert and all R10 import collision/quarantine tests remain.
  New cases exercise both lifecycle reasons, reason refusals, prior membership,
  commit-time departure, destination removal, same-statement insertion,
  concurrent membership exclusion, current/revoked/expired/future grants, final
  disable and survivor recovery. Actual users/GDPR helpers revoke bearer-tracking
  and BFF sessions atomically; foreign survivors' sessions remain active.
- Membership mutation:
  `node scripts/run-w2-01a-r10-postgres.mjs --without-prior-membership-check`
  returned `Tests:       3 failed, 57 passed, 60 total`,
  `R11_MUTATION_RUN flag=--without-prior-membership-check rc=1`.
  Both lifecycle reasons accept a later-added Y membership only with the check
  removed; the same-statement probe also detects that mutation.
- Departure mutation: the same runner with `--without-departure-check` returned
  `Tests:       6 failed, 54 passed, 60 total`,
  `R11_MUTATION_RUN flag=--without-departure-check rc=1`.
- Snapshot mutation: the same runner with `--volatile-admission` returned
  `Tests:       1 failed, 59 passed, 60 total`,
  `R11_MUTATION_RUN flag=--volatile-admission rc=1`.
- Temporarily restoring the old school-session condition returned
  `Tests:       1 failed, 59 passed, 60 total`,
  `R11_SCHOOL_SESSION_MUTATION rc=1`. Temporarily ignoring the same-tenant
  survivor returned the same failing count and
  `R11_SIBLING_SURVIVOR_MUTATION rc=1`. Both source mutations were restored before
  `R11_POSTGRES_RESTORED rc=0`.
- Bounded preservation: `node scripts/run-w2-01a-r10-touched-tests.mjs` returned
  `Test Suites: 646 passed, 646 total`, `Tests:       5385 passed, 5385 total`,
  `R10_TOUCHED_MODULES files=646 maxWorkers=3 rc=0` and
  `R11_MODULES_FINAL rc=0`. Scope includes identity/users/GDPR/onboarding/admin
  plus the original staff/queues/guardians/organization/misc preservation battery.
  Job rule 7 prohibits the whole backend suite and caps Jest at three workers;
  it overrides the later request for a four-worker full suite. Canonical full
  backend verification and coverage remain for the orchestrator; no such pass
  is claimed here.
- Backend `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
  ran as a tracked background job: `R11_TSC rc=0`.
- Prettier preceded changed-file zero-warning ESLint: `R11_PRETTIER rc=0`,
  `R11_ESLINT rc=0`; restored formatting: `R11_PRETTIER_RESTORED rc=0`.
- `node scripts/check-spec-traceability.mjs`: `R11_SPEC_TRACEABILITY rc=0`.
- `node scripts/check-tenancy-invariants.mjs`: `R11_TENANCY rc=0`.
- `node scripts/check-openapi-breaking.mjs`: `R11_OPENAPI_BREAKING rc=0`.
- `node scripts/check-openapi-response-schemas.mjs`: `R11_OPENAPI_RESPONSE_SCHEMAS rc=0`.
- `node scripts/check-openapi-freshness.mjs`: `R11_OPENAPI_FRESHNESS rc=0`;
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
  No DTO/controller or schema projection changes were needed.
- `node scripts/check-migration-review.mjs`: `R11_MIGRATION_REVIEW rc=0`.
- `node --test --test-concurrency=1 supabase/migrations/tests/provisioning_identity_custody_fence.test.mjs supabase/migrations/tests/schools_level_on_signup.test.mjs`:
  `ℹ pass 12`, `ℹ fail 0`, `R11_MIGRATION_PRESERVATION rc=0`.

Changed existing assertions (CTO-authorized replacement, no assertion removed):

- `backend/src/users/users.service.spec.ts:611`: foreign survivor context
  `{tenant_id: null, organization_id: null, school_id: null}` ->
  `{tenant_id: 'tenant-2', organization_id: 'org-2', school_id: 'org-2'}`.
  Session scope, uniform response and no-ban assertions remain.
- `backend/src/users/users-tenancy-convergence.spec.ts:142-144`: NULL tenant,
  organization and school -> the proven `'t2'` / `'school-c'` survivor context.
  Its fixture additionally provides the scoped profile read.
- `backend/src/gdpr/gdpr-erasure.service.spec.ts:434`: exactly ten effect SQL
  calls -> exactly eleven calls, retaining all ten effects plus asserting the
  transaction-local `gdpr_erasure` declaration. Fixture results and custody/
  consent indices shift by that one statement; all consent outcomes remain.
- `backend/src/users/users-deprovision.organization-scope.spec.ts:44` supplies
  the new scoped profile-read double without changing its assertions.
