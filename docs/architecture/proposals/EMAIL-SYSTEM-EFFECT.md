# System and pre-login email effects

Status: PROPOSAL — design only; no implementation, scope exception, provider
activation or release approval is established by this document.

## CTO-MAIL-ADMISSION-001 implementation checkpoint (not approval)

| Requirement | Implemented boundary and verification | Remaining prerequisite |
| --- | --- | --- |
| ESE-01 / ESE-05 | Exact signed child admission before source reads and before initiation; `production-mail-admission.spec.ts` exercises both states with in-memory practice signatures | Accepted ADR-007 amendment, real parent/child catalogue bindings, tenant invitation funding and complete admitted route proof |
| ESE-02 / ESE-03 | Existing durable issuance/effect/CAS identity retained; stable Resend effect key; bounded pre-send retries; definitive non-delivery recorded as FAILED; timeout and HTTP 408/409 stay INDETERMINATE | Crash-recoverable delivery outbox is NOT implemented by process-local secret custody; encrypted payload/retention and atomic source/enqueue remain required before that claim |
| ESE-04 | Default production refusal is registered RELEASE.OPERATION.DISABLED; no SMTP fallback; Resend selection checked against signed transport admission | Live delivery, authenticated provider reconciliation and deployment evidence |

This checkpoint does not change the proposal's authority. The draft amendment is
`docs/architecture/ADR/ADR-007-AMENDMENT-3-PRE-PRINCIPAL-CEREMONIES.draft.md`.
No accepted ADR, signed profile, catalogue admission or production activation is
changed. Guardians and emailed MFA/OTP are not enabled by this work.

## Problem and source boundary

`backend/src/communication/email/email-sender.service.ts:40` accepts optional
context, but lines 66–73 refuse an unscoped production send. The context at
`backend/src/communication/email/email-effect-delivery.helper.ts:30` requires
an intent and the tenant/school/actor scope; lines 55–59 validate all four UUIDs.
Removing that check, substituting a system tenant, or inventing an actor would
remove the reservation/authority boundary rather than repair delivery.

There are additional blockers: the existing helper selects a sandbox provider
at `email-effect-delivery.helper.ts:74`, and a context alone does not install a
live adapter or admit an operation. This proposal is necessary, not sufficient,
for production delivery.

Source correction: the task's
`backend/src/auth/web-ceremonies/ceremony-link-mailer.helper.ts` does not exist
in this checkout. The actual old `deliverLink` call is
`backend/src/auth/web-ceremonies/recovery-ceremony.helper.ts:88`; its port is
`ceremony-provider.port.ts:19`, and the disabled implementation rejects at
line 65. There is also a separate `auth-ceremonies` recovery/setup path whose
notifier is unavailable by default. Neither should be represented as an
already-wired call to EmailSenderService. SignupIntentsService sends a signup
*resume* link, not the verification challenge.

All backend paths below are relative to the repository root. Line references
identify the pre-change source, not future implementation locations.

## Requirements and invariant trace

- ESE-01: authorize each purpose from an exact server-owned source record;
  missing tenant/actor never means unrestricted authority. CLAUDE.md rule 5,
  INV-TENANCY-029 (declared closed scope class), INV-TENANCY-030 (RLS, indexes,
  append-only history and recovery), and INV-TENANCY-012 (no empty-string scope)
  apply. INV-TENANCY-001/002 continue to require explicit tenant and school
  predicates on tenant data; the existing IDENTITY_LIFECYCLE exception is not
  an email exception.
- ESE-02: reserve one effect and durable audit before initiation; bind replay
  to every effect-defining input. INV-CONC-002 and INV-CONC-008 apply.
- ESE-03: unknown provider outcomes never cause blind resend.
  INV-CONC-014 applies; INV-TRUTH-014 prohibits claiming delivered from a mere
  attempt or provider acceptance.
- ESE-04: preserve opaque, independent, single-use ceremonies with durable
  identifier/source limits (INV-SEC-014), secret-free logs (INV-SEC-005), and
  correctness-relevant durable audit (INV-SEC-010).
- ESE-05: normal tenant messages remain under canonical communication,
  entitlement and metering governance (INV-AUTHZ-014/020 and INV-AUTHZ-008).
  A system purpose cannot become a way to send a tenant broadcast for free.

Normative references: [PLATFORM_INVARIANTS_SPEC.md](../specs/PLATFORM_INVARIANTS_SPEC.md).
These are constraints, not a claim that the present invariants authorize a
new platform-funded provider action. In particular INV-AUTHZ-008 currently
requires a tenant plan for metered provider effects. The owner must approve
and reconcile an explicit platform-funded identity-mail contract before this
class can initiate paid pre-tenant effects; no silent exception is proposed.

## Smallest safe contract

Add one closed control-plane catalogue class, proposed name
`SYSTEM_IDENTITY_EMAIL`, with these exact purposes only:

| Purpose | Authoritative source and derived recipient | Authority at initiation |
| --- | --- | --- |
| PASSWORD_RECOVERY_LINK | Issued recovery ceremony/link and its live identity mailbox | Exact purpose, active unexpired artifact, approved origin, recovery admission and identity lifecycle |
| ACCOUNT_SETUP_LINK | Issued setup ceremony plus authorized invitation provenance and identity mailbox | Pending valid invitation, tenant eligibility, current inviter authority where applicable, setup admission |
| SIGNUP_RESUME_LINK | Pending unexpired signup intent and stored mailbox | Resume issuance admission; not arbitrary address lookup or general signup payload access |
| SIGNUP_VERIFICATION_CODE | Issued email-verification challenge and bound mailbox | Exact challenge purpose, validity, factor/profile admission |
| ONBOARDING_VERIFICATION_CODE | Issued onboarding challenge and authenticated account's bound mailbox | Account ownership and live challenge; no invented school for a pre-school account |

Guardian OTP has tenant/resource authority and should use the tenant branch,
not enter this global class simply because its helper drops context today.
Invitation acceptance mail similarly retains actual tenant and inviter scope;
setup mail is a distinct identity ceremony purpose. Tenant-wide governance
invitations without a leaf school require an explicitly reviewed tenant-wide
scope variant, not a fabricated organization or automatic global fallback.
There is deliberately no GENERAL_SYSTEM, BULK, TEMPLATE or caller-defined
purpose. Adding a purpose requires independent authorization review and exact
catalogue/test updates, never a directory-wide exception.

Keep existing tenant context behavior intact. Add an explicit discriminated
internal context at the email boundary: tenant email versus system identity
email. The system input carries only purpose and durable issuance intent ID;
its public HTTP input must not carry trusted scope, actor, recipient, provider,
from address or arbitrary HTML. A purpose-specific server resolver loads the
issuance, verifies its provenance and creates the delivery envelope. If an
internal compatibility API still accepts EmailOptions, compare every field to
the reserved envelope and reject mismatch. Do not trust a TypeScript cast,
queue JSON tag, template name, API key possession or optional tenantId as
proof of system authority.

Proposed system scope is `(class, purpose, issuanceId)` with a server service
principal and deployment/provider-account namespace. The recipient identity
is the subject, never an authenticated actor. Store genuine originating
inviter/account attribution separately when available; never substitute a
zero UUID. Derive tenant/school restrictions from invitation or source records
when they exist. All service-role reads/writes on tenant sources explicitly
predicate those fields, including reissue and reconciliation paths.

Do not make tenant/organization/actor nullable on the existing replay table or
relax its authority checker. Add a small dedicated system issuance/effect
store and system resolver, reusing the reserve/initiate/status protocol and
provider port behavior. Share cohesive helpers only where authority remains
explicit. This avoids a new generic workflow engine and preserves the tenant
path's stricter schema. New identifiers/types/table names are proposed, not
existing APIs.

## Durable intent, effect and audit

An issuance intent is one authorized message to one recipient. A transport
retry reuses it; an explicit resend is a new, budgeted issuance generation.
Persist a server UUID before scheduling delivery. Link it uniquely to purpose,
source record and issuance generation. A source record may have multiple
budgeted generations, but one generation can have only one effect. Do not use
a mailbox, OTP text, raw token, Date.now or a UUID generated in sendEmail as
retry identity. A job ID is transport metadata, not domain intent.

In one database transaction, authorize the source transition, charge durable
issuance budgets, create the issuance and unique effect reservation, reserve
platform headroom, append the reservation audit and enqueue delivery. When an
existing source helper cannot join that transaction, change its return
contract/transaction ownership rather than add a best-effort enqueue gap.
Return a retained issuance on an exact retry without charging a second unit.
Unique constraints arbitrate concurrent workers; a duplicate must load by
exact namespace/purpose/issuance and compare its fingerprint, not swallow any
unique error indiscriminately.

Fingerprint the recipient, approved sender/provider account, purpose, source
generation, template version, origin and fully rendered content using a keyed
digest; reject different content under the same intent. Do not retain OTPs or
bearer URLs in the audit or an unkeyed, guessable digest. If asynchronous
rendering requires recoverable secrets, use a narrow encrypted payload with
expiry, custody and deletion controls, separately reviewed before activation;
otherwise render while the secret is held and fail closed on loss. Never
reconstruct a plaintext code from its stored verification hash. Lost-secret
recovery is an explicit new issuance after limits and prior-outcome checks,
not a replacement send disguised as a retry.

Immediately before provider initiation, reload exact issuance scope, expiry,
revocation/consumption, applicable identity/inviter lifecycle, operation and
factor admission, provider/sender configuration and reserved headroom. Denial
records an audit event and sends nothing. CAS RESERVED to INDETERMINATE with
a durable initiation fact before calling the provider. Only the CAS winner
calls initiate; use the stable effect ID as provider idempotency key where
supported. A crash after CAS but before the call may sacrifice delivery, but
must not create a duplicate on retry. At-most-one initiation is not an
exactly-once-delivery guarantee.

Persist the provider reference if returned; acceptance remains INDETERMINATE
until authenticated status reconciliation. Timeout, malformed response and
lost response all retain reservation and identity. Reconciliation is a narrow
service capability bound to the exact effect/provider account, status-only,
never replacement initiation. Terminal failure may enable a separately
approved resend issuance, not reopen the old effect. Keep a deduplication
tombstone through the approved replay horizon; retention approval must prevent
purging uniqueness while queued/replayed work can still exist.

Audit transitions record effect/issuance identifiers, purpose, service
principal, policy/catalogue version, allowed attribution, state and redacted
reason. Audit insertion failure aborts reservation or initiation. Durable
outcome recording failures remain observable and reconcilable. No mailbox,
code, token, URL, HTML or provider secret enters logs. Recovery HTTP acceptance
remains identity-opaque even on withheld mail; internal acceptance is not a
delivery claim. Expose reserved/accepted/confirmed/failed/unknown separately
where an authenticated workflow legitimately needs notification status.

## Caller-by-caller implementation plan

| Current source | Required change and intent provenance |
| --- | --- |
| `backend/src/auth/web-ceremonies/recovery-ceremony.helper.ts:81` and `:88` | Retain issued.linkId as recovery/setup issuance anchor; atomically persist a purpose-bound delivery intent and pass it to deliverLink, never derive identity from URL contents. Replace detached best-effort work with durable issuance/outbox ownership. |
| `backend/src/auth/web-ceremonies/ceremony-provider.port.ts:19` and `:65` | Extend the port with issuance identity and add a resolver-backed mail adapter only after approval; retain disabled default. The missing ceremony-link-mailer.helper.ts is a possible future adapter location, not a source citation. |
| `backend/src/auth-ceremonies/recovery.service.ts:114` and `:123` | Store.issue currently yields expiresAt, not an issuance ID here: return the durable ceremony ID as well, reserve its message atomically and pass delivery intent to notifier instead of detached token-only send. Recovery and setup map to separate purposes. |
| `backend/src/auth-ceremonies/identity-provider.adapter.ts:69` and `backend/src/auth-ceremonies/auth-ceremonies.module.ts:54` | Extend notifier message with issuance reference and explicitly bind approved boundary adapter; unavailable default remains until live-provider/admission evidence exists. |
| `backend/src/auth/signup-intents.service.ts:63` and `:96` | Resolve row.id under pending/expiry checks; reserve a SIGNUP_RESUME_LINK issuance generation associated with it and supply that intent. Repeated explicit resume requests are rate-limited new generations, transport retries are not. Handle internal non-delivery without changing opaque public response. |
| `backend/src/auth/auth-verification-challenge.helper.ts:85`, `:107`, `:129` and `backend/src/auth/auth-verification.service.ts:72`, `:125` | Carry minted challengeId into sendVerificationCode; use challenge ID as source anchor for one code issuance. Preserve resend cooldown/guess limits. Replace pre-tenant factor-admission dead end only with an approved system-purpose admission contract; never bypass the factor gate. Stop discarding EmailResult internally. |
| `backend/src/onboarding/onboarding-otp.service.ts:90` and `:98` | Bind dbCode.id to ONBOARDING_VERIFICATION_CODE; resolve authenticated account ownership, retain existing quotas. Do not delete a challenge on an ambiguous provider result or report simulated acceptance as confirmed delivery. |
| `backend/src/misc/misc-guardian-otp-delivery.service.ts:38`, `:74`, `:94`, `:104` | Caller must persist and pass parent-verification issuance ID/generation plus real initiating actor and resolved school/resource scope. Use tenant EmailEffectContext, recheck guardian/student relationship and stored contact. Both email branches must carry identical context. Do not clear current credentials on an indeterminate send as if definitively rejected. |
| `backend/src/onboarding/onboarding.service.ts:108`, `:121`, `:131`, `:168` | Pass persisted invitation ID plus delivery generation through sendInvitationEmail with real inviter and resolved tenant/school. Setup issuer receives invitation provenance; acceptance mail and setup mail are distinct messages with distinct intents. |
| `backend/src/onboarding/invitation-reissue-delivery.helper.ts:14` and `:26` | Receive the committed replacement invitation's delivery intent, not merely old source/email/token. Resolve the new generation and reject old/revoked invitations; keep unknown distinct from false. |
| `backend/src/onboarding/onboarding-invitation-setup-link.helper.ts:90` and `:122` | Extend invitation input with persisted invitation/generation reference and preserve its tenant and inviter provenance through issueSetup. Use the issued setup ceremony ID for ACCOUNT_SETUP_LINK; never authorize a new subject or cross-tenant mailbox through this mail class. |
| `backend/src/queues/pg-queue.service.ts:37` and `:138` | Persist explicit delivery intent reference inside originating transaction. Tenant principal stamping remains; system work requires exact purpose/source resolution, never a missing-principal exemption. |
| `backend/src/queues/processors/email.processor.ts:61`, `:83`, `:142`, `:168` | Carry intent through raw/template/bulk handlers and reload authority at execution. Generic jobs remain tenant work. Only catalogue-backed issuance may use system mode. Bulk fan-out reserves distinct per-recipient intents; retry cannot resend completed recipients. Unknown effects enter reconciliation, not normal send retries. |
| `backend/src/communication/email/email.service.ts:44`, `backend/src/communication/email/email-templates.service.ts:18`, `backend/src/communication/email/email-sender.service.ts:90` | Thread explicit validated context through facade, template and per-recipient bulk calls; rendering cannot erase it. No inference of system authority from template name or missing tenant. |
| `backend/src/communication/email/email-sender.service.ts:40` and `backend/src/communication/email/email-effect-delivery.helper.ts:131` | Dispatch explicit tenant/system contexts to their respective boundary; preserve unscoped-production refusal and tenant UUID validation. |

Other tenant senders found in the sweep—communications dispatch/relay, report
cards and finance reminders—are not new system purposes. Their delivery must
remain tenant-governed; do not bulk-convert every currently contextless caller
to SYSTEM_IDENTITY_EMAIL. The table lists changes, not claims that any of them
have been implemented.

## Abuse, storage and operations

Before minting source state, use durable atomic per-normalized-identifier,
per-network-source and global issuance budgets; add purpose and provider-account
spend ceilings. Use keyed identifiers for budgets, not clear mailbox/IP logs.
Preserve stronger existing cooldowns and per-challenge plus cross-challenge
verification attempt caps. Exact delivery retries consume no second issuance
quota but still require initiation admission. Explicit resend must not reset
guess budgets. Validate recipient cardinality as exactly one for this class,
fixed sender, bounded template/payload size, approved HTTPS origin and template
version. No attachments, CC/BCC, arbitrary redirect or caller-selected provider.

Numeric new system ceilings, replay/retention horizons and funding ownership
require owner approval; absent configuration denies initiation. Do not weaken
existing limits while selecting them. Expiry ends eligibility, not durable
unknown-outcome evidence. Platform kill switch denies new initiation while
allowing authorized status reconciliation. Monitor redacted reserved/denied/
unknown/confirmed counts, oldest unknown age, budget saturation and audit
failures; operational alerts must not disclose identity existence.

New tables require a new forward migration, Prisma contract and exact closed
scope catalogue registration with independent review. Enable RLS, deny
browser/anonymous direct access, restrict service paths, index scope plus
issuance/state, and enforce append-only audit history. RLS does not repair an
unscoped Prisma service-role query. Rehearse restore with deduplication facts
and pending/unknown effects intact before admission.

## Acceptance tests and delivery gates (proposed, not run here)

1. Production-mode boundary tests: missing context, unknown purpose, malformed
   ID, forged recipient/scope, nonexistent source and unavailable admission
   produce zero provider calls. Approved live source reserves before one call.
   Existing dev simulation must not make these tests pass accidentally.
2. Purpose matrix: each catalogue entry succeeds only for its exact source
   type; expired/consumed/revoked source, changed mailbox/template/origin and
   cross-purpose replay fail. Tenant A cannot target tenant B or a different
   school. Guardian OTP never selects global mode. No generic queue/template
   gains authority from an omitted tenant or actor.
3. Real database concurrency: parallel reservations for one issuance yield one
   effect, one headroom debit and one reservation audit; parallel initiators
   make one provider call. Roll back source, quota, audit and outbox together
   on failure. Test actual unique/CAS semantics, not mocks alone.
4. Fault injection at reservation, audit insert, CAS, provider acceptance,
   reference persistence and reconciliation: crash/timeout preserves unknown
   state and repeated jobs never initiate again. Status-only reconciliation
   cannot call initiate or resolve a foreign effect. Audit outage blocks sends.
5. Every caller in the table has a focused propagation test proving stable
   intent across retry and distinct budgeted intent on explicit resend;
   raw/template/bulk queue tests prove per-recipient isolation and no resend
   after partial batch completion. Test both recovery implementations and both
   guardian email branches, not just a facade mock.
6. Identity opacity: matched, missing, disabled, budgeted and delivery-failed
   recovery/resume requests preserve the approved status/body/timing contract;
   response logs and queue errors contain no secrets. Independent challenges
   coexist, exact handles are consumed once, and resend cannot reopen guesses.
7. Abuse concurrency exhausts identifier/source/global/provider budgets
   atomically and fails closed during budget-store outage. Revocation or kill
   switch between enqueue and initiation produces zero new provider effects.
8. Ordered migration replay, closed-class/persistence and RLS tests deny direct
   browser writes/reads; restore retains deduplication and reconciliation
   authority. Retention cannot permit delayed old jobs to become new sends.
9. Mutation proofs remove purpose validation, fingerprint comparison, unique
   reservation, CAS, audit failure handling and effect-time admission one at a
   time: each expected failing test is retained, followed by restored passing
   output. No disabled assertions or relaxed floors.

Implementation verification must include bounded Jest workers (--maxWorkers=3),
backend typecheck/build, relevant invariant/migration gates and the canonical
backend verification receipt under docs/audit/VERIFICATION.md. A later isolated
provider sandbox rehearsal must prove authenticated status reconciliation and
sender configuration; local mocks do not prove live delivery. This design-only
change does not run or claim those implementation gates.

Roll out per purpose only after independent security/scope review, funding and
factor-admission decisions, encrypted-payload/retention approval and provider
proof. Do not backfill arbitrary legacy jobs into system authority: quarantine
missing-provenance work for explicit reissuance. Rollback disables new system
initiation without dropping tables, replay tombstones, audits or reconciliation
access. No deploy, migration apply or production change is part of this task.
