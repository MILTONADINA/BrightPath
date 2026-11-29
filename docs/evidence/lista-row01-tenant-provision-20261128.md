# List A row 1 — `BP-TENANT-PROVISION-001` (FIRST_SCHOOL_PORTAL_V1)

Branch: `feature/lista-row01-tenant-provision-20261128`, from dev `f1f8335526`.
Date: 2026-11-28.

## Kind of gap: (b) blocked by an unmade decision — status BLOCKED

Nothing was built. The missing piece is not engineering the documents fully
specify: it is the design of the provider subject proof (who holds the subject,
which ceremony issues the proof, its format, issuer, audience, lifetime and
single-use binding). Choosing any of these would pre-empt an identity/security
decision, so no verifier adapter, migration, endpoint, portal change or journey
change was made. The inventory row stays NOT_PROVEN.

## Sentences relied on (file:line)

The row and its outcome:

- `docs/release/V1_LIST_A_INVENTORY.md:36` — row 1 is NOT_PROVEN: "no provider
  subject verifier is bound, so every request answers
  TENANT.PROVISION.VERIFIER_UNAVAILABLE".
- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:87` — "Operator
  provisions the one tenant, group root, leaf school and bootstrap owner",
  depending on LB-04.

What the documents do specify (all already implemented on dev):

- `features/feature-14-domain-persistence.md:95` (FR-013) — "The platform MUST
  reconcile one verified provider subject into one tenant, one root
  organization that is itself the leaf ... one BrightPath principal, one
  bootstrap-owner grant and a pending entitlement in one idempotent transition".
- `features/feature-14-domain-persistence.md:196` — `POST
  /platform/tenants/provision` takes `provider_subject_proof`; authority is
  "platform operator capability `tenant.provision` (BFF-verified subject);
  caller cannot set role or subject".
- `features/feature-14-domain-persistence.md:247` — "subject proof verified by
  BFF; no role field in the DTO".
- `BLUEPRINT.md:720` — "After an approved provider identity ceremony, one
  idempotent NestJS command creates/reconciles the tenant ...".
- `BLUEPRINT.md:898` — "After proof of the provider subject, NestJS accepts a
  validated, versioned tenant-creation command with an idempotency key."

The blocking sentences:

- `backend/src/domain-persistence/tenant-provisioning-verifier.ts:6-9` —
  "Verifies the BFF-issued provider subject proof and returns the subject it
  binds. How the proof is issued and verified is not specified (open
  question), so the only bound implementation refuses: provisioning stays
  disabled until a verifier adapter is approved." No feature spec, BLUEPRINT
  section, ADR-005 or owner decision found in this session specifies the proof:
  feature 14 names only "BFF-verified" and BLUEPRINT names only "an approved
  provider identity ceremony", without naming which ceremony.
- `docs/product/owner-decisions/OWNER-INVITE-001.md:56` and `:61` (DECIDED
  2026-11-21, CTO under delegation) — "Operator invites the bootstrap owner"
  and "No provider user at invitation time; the subject is created at the
  emailed setup step and bound only at acceptance". FR-013 and the built
  aggregate (`tenant-provisioning-aggregate.helper.ts:55-117`: the verified
  subject becomes `profiles.id` and the bootstrap-owner `user_id`) need a
  provider subject that already exists **at provisioning time**. The two
  documents disagree on when the bootstrap owner's subject exists and whose
  ceremony proves it.
- `docs/product/owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md:7` — the row's
  declared dependency is "Status | OPEN" (no first school, no bootstrap owner
  named). Its "Until decided" section allows engineering against test tenants,
  so LB-04 alone blocks production, not the verifier design.

## The question (one line)

How is the bootstrap owner's provider subject proved to `POST
/platform/tenants/provision`: (1) the operator provisions against an owner who
first completed a provider sign-up ceremony and hands the operator a BFF-issued
proof, or (2) provisioning creates the aggregate with a pending owner
invitation (OWNER-INVITE-001) and the subject is bound only at acceptance?

## What each answer requires

- Answer (1), proof-first: a decision on the issuing ceremony (which
  provider-start/sign-up ceremony is enabled for an unprovisioned person, which
  today the identity gate refuses), the proof format (for example a
  BFF-signed, single-use, short-lived token bound to the subject, audience
  `platform.tenants.provision` and an expiry from AUTH-CEREMONY-LIFETIMES),
  storage of the proof's consumption (an `IDENTITY_CONTROL_PLANE` table and
  migration, gate [73] declarations), a key-custody decision for the signing
  key, and a verifier adapter bound in `domain-persistence.module.ts`. It also
  needs a recorded reconciliation with OWNER-INVITE-001:61.
- Answer (2), invitation-first: an amendment to FR-013 and the DTO (no
  `provider_subject_proof`; an owner contact instead), a change to the
  aggregate so the principal and bootstrap-owner grant are created at
  invitation acceptance rather than at provisioning, a public-contract change
  (OpenAPI regeneration by the CTO) and a portal form change. The verifier port
  would be removed rather than bound.

Either answer is an identity/security and public-interface decision outside
this task's authority (AGENTS.md "Autonomy and Completion").

## What can be proven today without it

Already on dev and run in this session (stubbed verifier):

- `backend/src/domain-persistence/tenant-provisioning.bp-tenant-provision-001.spec.ts`
  (6 tests: one aggregate and replay after a lost response; no trial, tier or
  curriculum; swapped subject refused under the same intent; rollback at each
  aggregate write with a coherent retry; unknown country or group topology
  refused before any write; disabled while no verifier is bound).
- `backend/src/domain-persistence/FR-013.provisioning-recovery.spec.ts`
  (recovery and abandoned-intent paths).
- The staging journey `apps/portal/e2e/list-a-platform.spec.ts:143` already
  proves the fail-closed refusal end to end (run-093143, passed).

## What was built

Nothing (kind b). No contract change, so no OpenAPI or client regeneration is
needed.

## What the next staging run must show (after the decision is made and built)

The journey at `apps/portal/e2e/list-a-platform.spec.ts:143` renamed without
NOT_PROVEN, in which the platform operator submits a provisioning request with
a valid synthetic proof (or, under answer 2, an owner contact) through
`/platform/tenant-lifecycle`, the screen shows state `COMMITTED` with the
`tenant_id` returned by the server, a resubmission of the same intent shows the
same `tenant_id` (replay), and a second intent for the same subject is refused.

## Open questions

1. The proof question above (answer 1 or 2).
2. If answer 1: which ceremony may an unprovisioned bootstrap owner run, and
   who holds the proof-signing key?
3. LB-04 (first school, bootstrap owner) remains OPEN for production.

---

## Update 2026-11-28: the decision was made (option 2) and built

Branch: same, after `git merge origin/dev` (dev `f968c0a7c5`, clean merge).

### The decision

The owner delegated the open question above to the CTO on 2026-11-28.
**Option 2 (invitation-first) is chosen: the later owner decision,
OWNER-INVITE-001, governs.** `POST /platform/tenants/provision` creates the
tenant aggregate with ONE pending bootstrap-owner invitation issued through the
existing invitation mechanism; the owner's provider subject is bound only when
that invitation is accepted. Until acceptance the tenant has no principal and
nothing in it can be read or changed by anyone but the platform operator's
provisioning views. No pre-provisioning sign-up ceremony, no proof-signing key
and no subject taken from the request.

### Specification change (one sentence)

`features/feature-14-domain-persistence.md` FR-013 gains one sentence, citing
OWNER-INVITE-001, and no other FR-013 text changed:

> Under OWNER-INVITE-001 (CTO decision 2026-11-28 under owner delegation), the
> verified provider subject is required at the acceptance of the one pending
> bootstrap-owner invitation this transition issues, where the subject is bound
> together with the BrightPath principal and the bootstrap-owner grant, and not
> at the provisioning request.

Contradiction check (signed sentences). No owner-signed sentence found that
contradicts option 2: OWNER-INVITE-001:28/56/61 ("The platform operator invites
the school's bootstrap owner"; "No provider user at invitation time; the
subject is created at the emailed setup step and bound only at acceptance") is
the governing text; FIRST_SCHOOL_PORTAL_V1.md:87 ("Operator provisions the one
tenant, group root, leaf school and bootstrap owner") is consistent with it;
PROFILE-R2 is `DRAFT — NOT SIGNED`. Unsigned design text that still describes
the superseded proof-first shape and is now overridden by the decision (not
edited here, outside the one-sentence allowance; open item 2 below):
`features/feature-14-domain-persistence.md:196` (DTO with
`provider_subject_proof`, "BFF-verified subject"), `:247` ("subject proof
verified by BFF"), `:168` ("bootstrap-owner grant is created only by the
provisioning aggregate": the grant is now created at acceptance of the
invitation the aggregate issues, through the OWNER-GRANT-001 template), and
`BLUEPRINT.md:720`, `:898` (controlled design input, not signed).

### What was built

Backend (`backend/src/domain-persistence/`, `backend/src/identity/`):

- DTO: `provider_subject_proof` replaced by `owner_contact_email` (`@IsEmail`,
  max 254); no role, owner-principal or subject field. The service re-checks the
  allowed keys and the address before any read or write
  (`tenant-provisioning-input.helper.ts`).
- Response: `DomainPersistenceProvisionResultView` gains `owner_state`
  (`INVITED_NOT_ACCEPTED` | `ACCEPTED` | `INVITATION_UNUSABLE`) and
  `owner_invitation_expires_at`. No token, token hash, invitation id or contact
  is returned.
- Authority (`tenant-provisioning-operator.helper.ts`): from the backend
  catalogue (`rolesHolding('BP-TENANT-PROVISION-001')`, OWNER-GRANT-001) and a
  live PLATFORM grant of a live operator profile, before any provisioning read
  or write; a school administrator of any tenant holds no PLATFORM grant and is
  refused with `ACCESS.AUTHORITY.DENIED`. The denial is logged by code only.
  The existing `@Roles` label filter and `PROVISION_THROTTLE` (5/min, shared
  throttler storage) stay on the route.
- One transaction (`tenant-provisioning-commit.helper.ts`): tenant, root
  organization that is the leaf, school profile, intent `COMMITTED`, the pending
  invitation row and its `identity.invitation.issued` audit fact, and the
  provisioning audit fact. Any failure rolls all of them back; the intent is
  marked `FAILED` and a retry of the same intent re-runs one coherent bootstrap.
- No principal, profile binding or role grant is written at provisioning
  (`tenant-provisioning-aggregate.helper.ts`; the old `profiles` and
  `user_roles` OWNER writes are gone). The bootstrap owner is invited as the
  leaf's first `school_administrator` (`ceiling:school_administrator`, the only
  role OWNER-GRANT-001 lets the platform operator grant).
- The invitation is the existing mechanism, not a second one: the row and audit
  write were extracted from `issueIdentityInvitation` into
  `writePendingInvitation` / `invitationIssueDigest` (exported, reused by both
  paths), with the same hashed single-use token (`issueInvitationToken`), the
  expiry from the validated ceremony configuration
  (`requireIdentityCeremonyConfig`, 72 h), the O-21-1 budgets
  (`assertInvitationQuota`), the inviter-ceiling port and the FR-020
  delivery-failure withdrawal (`withdrawUndelivered`).
- Delivery happens after commit through the one shared ports binding
  (`identity/invitation-policy-ports.provider.ts`, now used by IdentityModule
  and DomainPersistenceModule): the existing setup-link email path or the local
  capture file; nothing here enables a live provider. A failed delivery
  withdraws the invitation and the view answers `INVITATION_UNUSABLE` with the
  recovery hint "revoke it and issue a new administrator invitation"
  (OWNER-INVITE-001 "Recovery is revoke and re-issue").
- Idempotency: the intent binds a keyed digest of the owner contact in
  `provider_subject_hash` (historical column name; no table change), so a
  replay returns the first result and issues no second invitation, a changed
  body under the same intent is `IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST`,
  a changed owner under the same intent and a second live intent for the same
  owner are `TENANT.PROVISION.SUBJECT_CONFLICT`.
- Acceptance is unchanged: `acceptIdentityInvitation` consumes the invitation
  once, binds the tenant-less verified subject to the tenant and writes the
  `school_administrator` grant through the role-grant ports in one transaction.
- `UnboundProvisioningSubjectVerifier` and its port were removed
  (`tenant-provisioning-verifier.ts`). `TENANT.PROVISION.VERIFIER_UNAVAILABLE`
  stays registered in the error contract (not removed; it is no longer
  emitted).
- No table change, so no migration, no restore-note declaration change and no
  section [17] run were needed.

Portal (`apps/portal/src`, MUI only, the existing `backendApi` client):

- The form asks for "Owner work email" instead of the identity proof.
- The status card shows the server's owner state: "Owner invited, not yet
  accepted. Nobody can use this school until the owner accepts." with the
  invitation expiry; an owner state the server did not send is never shown.
- `@brightpath/shared` has no generated type for this operation (the portal
  client mirrors the DTO by hand), so no shared-client regeneration was needed
  for the portal change.

Journey (`apps/portal/e2e/list-a-platform.spec.ts`): the NOT_PROVEN test is
replaced by "BP-TENANT-PROVISION-001: the operator provisions a new school, the
server answers it committed with its bootstrap owner invited and not yet
accepted, and a status check returns the same tenant". It drives the real
screen, reads the server's own POST answer, and asserts `state: COMMITTED`,
`owner_state: INVITED_NOT_ACCEPTED`, a `tenant_id`, exactly the six response
keys (no secret), the screen notices, and the same tenant after "Check status".

### Release authority

No release-authority code and no `*.catalogue.ts` admission was changed: no
document found requires this exact operation to be newly admitted for the
first-school profile beyond its existing list A row. The profile receipt that
would approve the row, `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md`,
is `DRAFT — NOT SIGNED`; signing it is an owner act and was not done.

### What the next staging run must show

The renamed journey above passing on staging: the operator's POST answers 201
with `state: COMMITTED` and `owner_state: INVITED_NOT_ACCEPTED`, the screen
shows "Owner invited, not yet accepted", and "Check status" shows the same
tenant. This needs the staging backend built from this change and a working
invitation delivery binding (setup-link email through the sandbox email
transport, or the capture file); with neither, delivery fails and the server
answers `INVITATION_UNUSABLE`, which fails the journey. A later journey for the
owner's acceptance (setup step, accept, first school-administrator action)
belongs to rows 11 and 4. The inventory row stays NOT_PROVEN until that run.

### Behaviour tests and mutation proofs (run in this session)

`backend/src/domain-persistence/tenant-provisioning.bp-tenant-provision-001.spec.ts`
(rewritten; real acceptance helper and real role-grant ports over one
in-memory store whose transactions roll every table back):

- one transition creates the aggregate, ONE pending owner invitation and the
  audit facts, with no principal and no secret in the answer;
- a failure injected after each of the seven writes (tenant, organization,
  school, intent commit, invitation row, invitation audit, provisioning audit)
  leaves nothing behind, and the retry returns one coherent bootstrap;
- a replay returns the first result and issues no second invitation; a changed
  body or owner under the same intent is refused;
- a principal without a live platform-operator grant, and another tenant's
  school administrator, are refused before any read or write;
- acceptance binds the verified subject, and only then do a tenant profile and
  the school-administrator grant exist;
- an expired or a reused owner invitation binds nothing;
- a failed delivery withdraws the invitation and the view says it is unusable;
- a second intent for the same owner contact creates nothing.

`FR-013.provisioning-recovery.spec.ts`, `FR-003.disclosure-wiring.spec.ts` and
`tenant-provisioning-level.institution-model-semantics.spec.ts` were updated to
the new aggregate (no principal, one invitation). Portal:
`FR-013.provisioning-client.test.ts`, `US-14.4.provisioning-status.test.tsx`
(owner invited, not yet accepted; an unknown owner state is never shown).

Mutation proofs (each guard removed, the named tests failed, the guard
restored):

1. `assertProvisioningOperator` call removed from the service: the two
   "refused" tests failed (an intent row was written for a non-operator and for
   another tenant's administrator).
2. `withdrawUndelivered` removed from `deliverOwnerInvitation`: the FR-020
   delivery-failure test failed.

### Gate status

- `node scripts/check-tenancy-invariants.mjs` FAILS on two triage rows in
  `scripts/tenancy-blindspot-triage.md` (outside this task's lanes) that cite
  `tenant-provisioning-aggregate.helper.ts:54` (`profiles.findUnique`, removed:
  the aggregate no longer reads or writes a principal) and `:120`
  (`tenant_provisioning_intents.update`, now at line 94). The triage file must
  drop the first row and move the second citation to `:94`.

### Open items

1. `backend/openapi.json` was not regenerated: `swagger:export` boots the app
   (`node dist/main`), which would load `backend/.env`; this worker may not read
   secrets. The CTO (or the canonical runner) must regenerate it, then the
   Dart projection (`packages/dart-sdk/lib/src/model/domain_persistence_provision_tenant_dto.dart`)
   through the pinned scripts; the openapi-freshness gate fails until then.
2. Feature 14 lines 168, 196 and 247 still describe the superseded proof-first
   DTO and authority wording; amending them is a spec change beyond the one
   allowed sentence.
3. LB-04 (first school, bootstrap owner) remains OPEN for production.
4. `scripts/masterpiece/reachable_files.json` still lists the removed
   verifier file (outside this task's lanes).
5. `scripts/tenancy-blindspot-triage.md` rows for the aggregate (gate status
   above), outside this task's lanes.
6. The intent's binding of the owner contact reuses the
   `provider_subject_hash` column; renaming it is a later migration.
7. The audit action of the provisioning fact stays the pre-existing `CREATE`
   (feature 14 names `tenant.provisioned`); unchanged here.
