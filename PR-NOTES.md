# PR notes: feature-03 activities, continuation round (2026-11-10)

## Spec test run on HEAD (FR-001..FR-008, FR-010)

Command: `npx jest --maxWorkers=3` over the 16 activity spec files that carry
the FR rows (run from `backend/`). Result: 447 passed, 447 total.

| Row | Spec test files (tests named after the row) | Result |
|---|---|---|
| FR-001 | activities-results.behaviour.spec.ts | pass |
| FR-002 | activities-participation.behaviour.spec.ts, activities-custody-fail-closed.spec.ts | pass (custody fixed this round) |
| FR-003 | activities-events.behaviour.spec.ts | pass |
| FR-004 | activities-results.behaviour.spec.ts | pass |
| FR-005 | activities-publication.behaviour.spec.ts | pass |
| FR-006 | activities-publication.behaviour.spec.ts | pass |
| FR-007 | activities-operation.guard.spec.ts, activities-operation.route.spec.ts | pass |
| FR-008 | activities-participation.behaviour.spec.ts | pass |
| FR-009 | activities-effect-intent.spec.ts, activities-withdraw-idempotency.spec.ts | pass (withdraw idempotency test added) |
| FR-010 | activities-redaction.helper.spec.ts | pass |

No row failed its named spec, so no fix was needed for FR-001..FR-008 or FR-010
beyond the custody fail-closed change under FR-002.

## Changes this round

- FR-009: `activities-withdraw-idempotency.spec.ts` drives
  `POST participations/:id/withdraw` over HTTP with the shared
  IdempotencyInterceptor. Same key and body replays; same key and different
  body returns 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
- FR-002: custody reads fail closed. Only `full`, `partial` or `none`
  (guardians CustodyRights) count as resolved. Null, disputed, unknown,
  case variants and unrecognised values block.
- Portal D4: `apps/portal/src/pages/activities/ActivitiesDashboard.tsx` rebuilt
  in MUI over `backendApi` (GET /activities). No publish, withdraw or media
  control. Legacy test under `src/tests/pages/activities` removed (superseded).
  Vitest: 4 passed.

## Round 4 (capability conversion, helper wiring)

- Capabilities: `backend/src/common/capabilities/activities.capabilities.ts` holds
  the nine activity capability ids and their type (the only new shared file; no
  existing capability file was edited). `ACTIVITY_OPERATION_CAPABILITY` in
  `activities-capability-grants.port.ts` maps each operation id to one capability.
- The records, event-schedule, results and publications controllers no longer
  carry `@Roles(...ACTIVITIES_OPERATOR_ROLES)` or `RolesGuard`. Each handler
  resolves its leaf through `ActivitiesLeafScopeService.resolve(tenant, actor,
  operationId)`, which asks `ActivityCapabilityGrantPort`. The only provider is
  `DenyAllActivityCapabilityGrants` (OWNER-GRANT-001 open): every call answers 403
  `ACTIVITY.CAPABILITY.NOT_GRANTED` (registered in error-codes.ts) before any
  domain read. A grant source must implement the port and name the leaf.
- The legacy pre-feature controllers (activities, participation, sessions,
  sports, houses, house-points, session-actions) still use their role arrays;
  they are not feature-03 operations and were not converted in this round.
- `graph-activities-policy-helper.ts` and its spec moved from `src/common` to
  `src/activities`. The feature spec and `features/anchors/BPA-ACTIVITIES.json`
  still name the old `backend/src/common/...` path; the CTO reconciles those
  digest-bound declarations at PR time (not hand-edited here).
- Spec-helper exports: the CTO unwired scan matched `activities-behaviour.spec-helper.ts`
  only because its name ends in `helper.ts`. It holds test fixtures (ids, intents,
  `mockPrisma`, `grantingFacts`), not production helpers, so there is nothing to wire.
  It moved to `backend/src/activities/testing/activities-behaviour.fixtures.ts`
  (`src/**/testing/**` is already excluded from the build); the eight specs import it there.
- Spec-test coverage: `activities-capability.spec.ts` (FR-007 / OWNER-GRANT-001)
  and the FR-008 sibling-leaf tests in `activities-participation.behaviour.spec.ts`.

## Carried over

- Portal withdraw caller: no portal caller of the participation withdraw route
  exists (grep of apps/portal and packages/shared found none), so there is no
  per-attempt intent_id to send yet. Flutter is P4 and was not touched.
- Rows FR-008 and FR-010 were already wired and passing.

## Open questions

- Custody vocabulary: `none` is treated as resolved (an explicit recorded value
  of CustodyRights). Confirm `none` should resolve a participation.
- Custody scope: any guardian link with a null or unrecognised value blocks the
  learner, even if another link is recognised. This is the strict reading of
  "every other or unknown value blocks".
- Dashboard data source: GET /activities allows ACTIVITIES_READ_ROLES, which
  include student and parent. The portal page is staff-facing; the server gate
  is unchanged in this round.
- Legacy activity controllers keep role arrays until the CTO says whether the
  capability conversion extends to them.
- Which grant source replaces DenyAllActivityCapabilityGrants (OWNER-GRANT-001).

## Verification run in this session

- `npx jest --maxWorkers=3` (16 activity spec files): 447 passed.
- `npx vitest run --maxWorkers=3 src/pages/activities/ActivitiesDashboard.test.tsx`
  (apps/portal): 4 passed.
- `gitleaks git --staged --config .gitleaks.toml --no-banner` before each commit: no leaks.
- Prettier: run with the repo options minus `prettier-plugin-tailwindcss`, which is
  not installed in this worktree (see commit 421085b3e).
- No openapi, Dart SDK, migration or Prisma change was needed this round.

## US-03.1..US-03.6 (acceptance specs over the FR implementation, 2026-11-12)

Each user story now has a row-named acceptance spec in `backend/src/activities/`.
Every spec drives the real FR services end to end through
`testing/activities-us-acceptance.fixtures.ts`: an in-memory Prisma stand-in
(unique keys copied from schema.prisma, serialized transactions that roll back
their own writes, a log of every model read or written) plus programmable
consent/custody/eligibility/scan/corrector facts that are read fresh on every
call. The existing `activities-behaviour.fixtures.ts` was not edited. Written,
not run (owner order 2026-11-10: tests run after the whole platform is coded).

| Row | Acceptance spec | Scenario id | FR implementation exercised |
|---|---|---|---|
| US-03.1 | activities-us-03-1.acceptance.spec.ts | BP-ACTIVITY-PARTICIPATION-AC-001 | FR-001, FR-002 (activities-records.service.ts), FR-003 (activities-events.service.ts), FR-004 (activities-results.service.ts), FR-005 (activities-recognition.service.ts), FR-006 (activities-media.service.ts) |
| US-03.2 | activities-us-03-2.acceptance.spec.ts | BP-ACTIVITY-PARTICIPATION-RECORD-AC-001 | FR-002, FR-008, FR-009 (activities-records.service.ts, activities-participation-withdraw.helper.ts) |
| US-03.3 | activities-us-03-3.acceptance.spec.ts | BP-ACTIVITY-EVENT-SCHEDULE-AC-001 | FR-003, FR-009 (activities-events.service.ts, activities-event-window.helper.ts) |
| US-03.4 | activities-us-03-4.acceptance.spec.ts | BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001 | FR-004 (activities-results.service.ts, activities-result-correction.service.ts) |
| US-03.5 | activities-us-03-5.acceptance.spec.ts | BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001 | FR-004, FR-005 (activities-recognition.service.ts) |
| US-03.6 | activities-us-03-6.acceptance.spec.ts | BP-ACTIVITY-MEDIA-PUBLISH-AC-001 | FR-006 (activities-media.service.ts) |

No acceptance clause was found unmet by the implementation, so no service was
changed in this round. Notes from writing the specs:

- US-03.3 "notify only through separate admitted delivery": the schedule
  service emits no notification; the spec proves no notification, transport,
  consent or publication model is read or written. Delivery stays with
  BPA-COMMUNICATION-MODERATION.
- US-03.1 / US-03.5 consent re-read: recognition and media publication read
  consent at execution, immediately before the commit transaction (the facts
  port uses its own client, not the transaction client). The specs prove a
  revocation between review and publication denies. See open questions.
- Services are exercised directly; the controllers still answer 403
  ACTIVITY.CAPABILITY.NOT_GRANTED for every caller (OWNER-GRANT-001 open).

Open questions (US rows):

- US-03.1/US-03.5/US-03.6: should the consent re-read move inside the commit
  transaction (same snapshot as the publication insert), or is a read just
  before commit enough for "revocation between review and publication"?
- US-03.4: the feature spec says "correct it from a stale source" before the
  configured-actor correction, but CorrectResultDto requires base_version >= 1,
  so the spec proves staleness after a first correction. Confirm the intended
  order.
- US-03.3: which admitted delivery notifies affected people of a conflicted
  schedule change is not specified here; this feature emits nothing.
# PR notes: feature/p5-f04-20261110 (admissions, feature 04)

## Rows closed in this branch

- FR-018 school scope (ADR-006): commit 866f36a06. Every admissions write checks the caller's own school rows before any replay or read. Foreign school, foreign tenant, non-admissions role and unknown id all answer RESOURCE.NOT_FOUND with the resource's own message.
- FR-019 idempotency binding: commit c30601d1f. Effectful admissions routes require an Idempotency-Key. Intent replay with changed content answers IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST. The per-principal 30/min throttle is applied to all five effectful handlers (commit 0d855c480).
- FR-011 admission appeal: commit 73f8a2daa. Filing and independent resolution. The decision and application are never rewritten.
- FR-010 expiry (CTO round): commit 2d3a1d54e. A pending appeal or an accommodation state other than CLEAR holds a due offer. A scheduled sweep (internal/cron/admissions-offer-expiry) runs under CRON_SECRET and the release guard.
- Generated: backend/openapi.json (FR-008/FR-011 paths), packages/dart-sdk (fb30d8d2e).

- FR-005 capacity reservation: migration 20261110165515, route POST /admissions/offers/:id/capacity-reservations (10/min per principal, Idempotency-Key, capability admissions.capacity_reserve). Each active reservation holds one slot in 1..capacity of the latest published capacity version; the database refuses a second holder of a slot, a slot above the capacity, and a second active reservation per offer. Offer supersession releases (RELEASED) and offer expiry releases (EXPIRED) the held place in the same transaction, once.
- Capability gating: commit d97e6207e. ADMISSIONS_SCHOOL_ROLES is gone; capabilities live in backend/src/common/capabilities/admissions.capabilities.ts and the bound grant source denies everything (OWNER-GRANT-001 open) until a reviewed source is bound to ADMISSIONS_CAPABILITY_GRANTS.

- FR-021 outbox commit: migration 20261110170700 (admission_outbox). Every admissions transition now commits its state, intent row, audit row and one PENDING outbox fact in one transaction through recordAdmissionFact (admissions-fact.helper.ts); a failed audit or outbox write rolls the transition back. One fact per (aggregate, event) is a unique key. No relay or consumer exists: delivery is external work and belongs to the durable-process and communication features, so rows stay PENDING and nothing is reported as delivered or admitted.
- Test support moved to backend/src/admissions/testing/ (excluded from the production build by tsconfig.build.json), including the earlier admissions-scope-test-double.ts that had been shipping in dist.

## Skipped on purpose (not done in this branch)

- FR-007 offer acceptance, decline, withdrawal: P3, applicant-facing (LB-08). Not built.
- FR-009 application withdrawal: P3, applicant-facing (LB-08). Not built.
- FR-020 applicant application ceremony: applicant-facing (P3, LB-08) and owned by feature 05. Only its pre-authentication lead half is built (below).
- Applicant, guardian and payer facing surfaces are P3 (LB-08).

## Lead rows (FR-012 to FR-016, FR-020) built in this round

- FR-012/FR-013 lead capture: migration *_admission_leads (admission_lead_policies, admission_leads). POST /public/leads answers one generic acknowledgement (202) for a new lead, a duplicate and a spent per-contact budget, and one generic refusal (422 ADMISSIONS.LEAD.NOT_ACCEPTED) for every other cause. The school is derived by the server (ADMISSIONS_LEAD_INTAKE_TARGET, deny-all default), never from the body. The lead policy is append-only with no default row: until counsel publishes one (LB-08) nothing is accepted. Budgets: route 3/hour (spec), 5/day per contact digest and 200/hour per school (spec provisional values, LB-34), held in the shared rate_limit table, fail closed when it is unavailable.
- FR-014 conversion: POST /leads/:id/conversion creates one DRAFT application and one lineage row (unique per lead), atomically with audit and outbox. Nothing about the visitor is copied (the application has no applicant fields) and no account, guardian, payer or consent is linked.
- FR-015 follow-up: POST /leads/:id/follow-ups and GET /leads (keyset, limit <= 100). Purpose and channel must be the ones the visitor chose; the assigned owner must hold admissions.lead_follow_up in the school; OPT_OUT and WRONG_RECIPIENT close the lead and refuse later contact (422); a lead past retention answers the same 404 as an unknown lead.
- FR-016 analytics gate: backend/src/analytics/product-analytics-gate.ts. Denied by default (no approval source bound); wired into lead intake, which emits nothing unless an approved inventory lists admissions.lead_received.
- FR-020: the pre-auth ceremony is opaque, and audit and outbox facts carry no name or contact (tested).
- FR-017: POST /contact now answers 503 CONTACT_FORM_PAUSED (was 410); app.controller.spec assertions updated to the spec status.
- New capabilities (backend/src/common/capabilities/admissions.capabilities.ts): admissions.lead_review, admissions.lead_follow_up, admissions.lead_convert. Still deny-by-default (OWNER-GRANT-001).

## Not done this round (open rows)

- FR-001 school application, offer and settlement aggregate: application, decision, offer, capacity reservation and outbox exist as separate tables with their own ids, and fr-001-admission-aggregates.spec.ts plus admission_aggregates.test.mjs prove they point at no enrolment, student, guardian, invoice, payment or account. Not closed: the settlement aggregate belongs to finance collection (feature 19) and application submission to feature 05, so neither is built here.

## Spec gaps recorded (do not invent values)

- Lead approval step (FR-014): the spec says "approved lead" without naming who approves. Built fail-closed: the lead's latest follow-up disposition must be APPROVED_FOR_APPLICATION (a later OPT_OUT or other disposition withdraws it). Which role approves is an open question.
- Lead intake school mapping (FR-018/FR-020): which school a public purpose maps to needs an independently reviewed binding to ADMISSIONS_LEAD_INTAKE_TARGET; none exists, so public capture refuses.
- Lead purposes, channels, retention days, notice version, lawful basis and pending ceiling are all in the append-only admission_lead_policies record with no default and no writer route (LB-08). The three abuse budgets are the spec's provisional numbers.
- Lead deletion on request and the retention purge job are not built; the database allows deleting a lead only after retention_expires_at, and reads hide expired leads.
- Honeypot/bot challenge: not built; the spec names budgets only.
- DRAFT application state: added by the lead migration so a converted lead is not reviewable until applicant submission (feature 05).

- Capacity programme and period (FR-005): admission_applications has no programme_id or period_id, and no capacity source exists. admission_capacity_versions is an append-only record with no default and no writer route (a school-policy value, LB-07); the reserve DTO names programme_id and period_id as selectors, with no foreign key to a programme table. Which table owns programmes and periods for school admissions is an open question.
- Capacity release route (FR-005): the spec lists only the reserve route. Release happens through offer supersession and offer expiry; no separate release route was built.

- Proxy list contents (BP-ADMISSION review, CTO 09:34): no published list exists. Recorded as a gap; no list was invented.
- Accommodation source: no table exists. Expiry fails closed (UNEVALUATED port default, admissions-expiry-hold.ts). No offer expires until a reviewed source is bound to ADMISSIONS_ACCOMMODATION_STATE.
- Request digest (FR-019): intent replay compares stored fields, not a stored digest column. A digest column needs a migration per admissions table.
- Appeal evidence and notice content (FR-011): not built. The appeal records a stated ground only.

## Verification

- Jest, admissions specs: backend/src/admissions/fr-0*.spec.ts, 104 tests in 11 suites passing at the last run before the expiry commit. Each commit message quotes the count it proved.
- backend `npm run swagger:export` (runs nest build): passed after the expiry changes (exit 0).
- gitleaks: "no leaks found" before each commit.
- Not run: whole-backend suite, typecheck ratchet, semgrep, ci-local-gates.sh, canonical verification (per the owner rule for this round).
- Migration PGlite tests for admission_appeals and the expiry hold were NOT added. The spec tests run against the Prisma double only.
- packages/shared (TypeScript projection) was not regenerated; no request covered it.
# PR notes: feature-09 communication gap rows (continuation)

## Skipped by owner decision

- FR-020 (voice, click-to-call, recording): guardian-facing click-to-call is P3
  (LB-08), so it is out of this round. Nothing is built for it; it stays open
  until P3 is scheduled.

## Built in this round

- FR-017 SMS budget (commit a58f1a4d2): each budget version carries an explicit
  period_start/period_end. No rolling window, no invented caps. A send with no
  covering version is refused SMS_BUDGET_NOT_CONFIGURED. The operator route is
  /sms/budget/tenants/:tenantId, PLATFORM_ADMIN only, tenant validated.

## Not built yet (open)

- FR-015 delayed-dispatch recheck in the broadcast and SMS dispatch path: the
  recipient-link service has isDispatchable, but broadcast and SMS recipients
  are resolved as guardian phones with no (learner_ref, person_ref, purpose)
  identity, so there is nothing to recheck. Open question: which learner and
  purpose does each broadcast or SMS recipient carry? The spec does not state it.
- FR-023 outbox with segment reservation at enqueue: not started.

## Round 5 (this round, branch continuation)

- FR-015 (commit 9c356dbf7): establish takes SELECT ... FOR UPDATE on the learner
  row before the replay and overlap checks. Concurrency spec: exactly one of two
  concurrent establishes commits. Still open: delayed-dispatch recheck in the
  broadcast and SMS path, which needs the FR-023 outbox (recipient_relationship_id
  and purpose stored at enqueue).
- FR-001 (commit 9e6299e22): comm_user_blocks, block and lift routes, and a refusal
  of sends between a blocked pair in either direction. Open: search and history
  filtering after a block, group-conversation policy, blocked-party notice.
- FR-016 (commit 6c926c7a1): comm_message_reports, participant report of one
  message with a closed purpose and reason catalogue, evidence digest rather than
  content, duplicate collapse, reporter-only read. A report never changes the
  message. Open: reviewer scope, decision, appeal, retention and legal hold.
- FR-002: attachment renewal refusal after participation ends is pinned by
  messages-attachment-renewal.spec.ts. Still open: new document capability issuance
  and renewal after relationship revocation (no document capability route exists).
- FR-023 outbox with segment reservation at enqueue: not started.

## Round 6 (continuation, 2026-11-10)

- Build fix (commit ecac557b2): message-report.service.ts did not compile
  (created_at is nullable). Undated messages are now not reportable.
- FR-002 (BP-COMMS-EMAIL-DISCLOSURE-AC-001): forwardable subject and opening text
  are refused before the provider when they carry sensitive detail (commit
  1e678ffb7, spec communication-disclosure-minimisation.spec.ts). Attachments are
  SPEC GAP, not built: the API table in feature-09 defines no document capability
  issuance or renewal route and no proxy route. Per the CTO 10:12 answer, no route
  is invented. Relationship-gated issuance and the proxy range/chunk boundary stay
  open until the spec defines the operation.
- FR-004 (commit 94dfc54e3): comm_evidence_holds and comm_evidence_snapshots,
  PLATFORM_ADMIN-only placement, append-only snapshot of the held content. Open:
  a reader capability, release and retention expiry processing, and the owner
  choice of which safeguarding authority may place holds.
- FR-023 outbox (CTO 09:08, 09:30, 10:12): NOT BUILT this round. The outbox with
  recipient_relationship_id and purpose per row, segment reservation at enqueue,
  item.
- SMS_BUDGET_EXCEEDED and USER_BLOCK_RECIPIENT_UNAVAILABLE: the constant is
  returned from checkSmsBudget (called by authorizeSmsDispatch in
  sms-dispatch-governance.helper.ts) and from assertNoBlockBetween (called by
  conversation-send-policy.service.ts). Both are on production paths. Neither has
  a route of its own, because the spec does not define one for these refusals.

## Round 7 (continuation, 2026-11-10)

- FR-023 outbox (migration 20261110170449_comm_outbox.sql, backend/src/communication/outbox):
  one comm_outbox row per recipient, committed with its audit row and its segment
  reservation before any provider effect. Each row stores recipient_relationship_id
  relationships established for that purpose and current now, so a stored address or
  guardian link with no relationship yields no recipient (COMM_OUTBOX_NO_RECIPIENTS).
- FR-017 reservation: the enqueue transaction locks the covering budget row FOR UPDATE,
  counts accepted segments plus reserved outbox segments, and refuses with
  SMS_BUDGET_NOT_CONFIGURED or SMS_BUDGET_EXCEEDED. Suppressed and failed rows release
  their reservation; accepted rows count through their provider-acceptance record;
  indeterminate rows keep it. The direct sendSms path now also counts outbox
  reservations (segmentsUsedInPeriod) but remains check-then-send: it takes no budget
  row lock, so a direct send racing an enqueue is not serialised. OPEN.
- FR-023 worker: single-statement lease claim (FOR UPDATE SKIP LOCKED, generation bump),
  an effect marker (leased -> dispatching) before the provider call, compare-and-set
  completion, expired-lease reclaim (leased -> queued; dispatching -> indeterminate,
  never resent). Reached through the CronSecretGuard route
  GET /api/v1/internal/cron/comm-outbox (vercel.json cron + cron-jobs registry).
  With no provider configured the worker claims nothing.
- FR-015 recheck wired: before the effect the worker rechecks the relationship by id
  for the row's purpose, state and effective interval, the learner's school, the
  guardian record, FR-012 opt-outs (guardians.sms_opt_in, consent ledger,
  message_opt_ins), per-recipient blocks (US-09.1: only the blocking or blocked
  recipient is suppressed), a covering budget, and the plan entitlement. Each
  suppression is recorded with a reason and an audit row.
- FR-024: the new routes are gated by a capability id from
  backend/src/common/capabilities/communication.capabilities.ts through a grant
  source token whose only provider denies every request (OWNER-GRANT-001).
  POST/GET /communication/outbox therefore refuse with COMM_CAPABILITY_NOT_GRANTED
  until a grant source exists.

### Still open after round 7

- Quiet hours and restriction (FR-010) are not rechecked at dispatch: quiet-hours
  evaluation is not reachable from the outbox and FR-010 has no entity.
- Indeterminate rows are held, not resolved: resolution needs an authenticated provider
  status operation that no adapter exposes. Open question for the owner.
- Legacy SmsService.sendBulkSms still resolves guardians from guardian links, not from
  relationships. Routing it through the outbox changes the portal contract; not done.
- Broadcast (in-app) dispatch resolves profile ids, which carry no learner and purpose;
  there is no relationship to recheck there. The FR-015 recheck is wired on the SMS
  outbox only.

### Group block (CTO 10:12, FR-001 / US-09.1)

- A block no longer refuses a shared group's send. resolveBlockSuppression returns the
  recipients to suppress; the send is refused (MESSAGE_RECIPIENT_UNAVAILABLE, naming no
  party) only when nobody addressed remains deliverable (a direct conversation, or every
  member blocks the sender). The message is stored once and each suppressed recipient
  gets one comm_message_suppressions row (migration 20261110173320), written in the same
  transaction. Push fan-out skips them; the message list, last-message previews and
  unread counts exclude suppressed messages for that reader. The policy is mutual (a
  block in either direction suppresses). Nobody gains a moderation right.
- Open: message search and edit/retract history views were not touched by the read
  filter; only the list, previews and unread counts are.

### FR-012 preferences (migration 20261110174317_comm_preferences.sql)

- comm_preferences: append-only versions per (person, purpose, channel) with an
  effective time; opt-out, withdrawal and re-subscription each add a version and erase
  nothing. POST/GET /communication/preferences; only the guardian's own linked user may
  write or read. The outbox worker rechecks the current preference at the provider effect
  and suppresses a queued job for an opted-out person (PREFERENCE_OPTED_OUT).
- Not built (open): a mandatory-notice or emergency basis that overrides an opt-out for
  one exact purpose. Which purposes admit it is a policy value nobody has decided, so no
  basis is admitted and every opt-out suppresses (fail closed). Channels other than sms
  are not accepted because nothing honours them at dispatch yet.

### FR-011 / FR-007 / FR-008 moderation steps (migration 20261110175028_comm_moderation_steps.sql)

- A case is a comm_message_reports row plus append-only comm_moderation_steps (TRIAGE,
  DECISION, APPEAL, OUTCOME; a trigger refuses UPDATE and DELETE). The state is derived
  from the steps, so a report alone imposes nothing and the report row never changes.
  Routes under /communication/moderation/cases/:reportId: GET (minimum evidence: digest
  and reason, no content, no actor ids), POST triage, decision, appeal, appeal-outcome.
- Each reviewer step needs its own capability (communication.moderation.view / triage /
  decide / appeal.resolve) from the deny-by-default grant source, refuses the reporter and
  the message author as conflicted, and the appeal outcome refuses the deciding actor
  (MODERATION_REVIEWER_NOT_INDEPENDENT). The appeal is the message author's own act, with
  no reviewer capability. Step order is enforced against the derived state; the step
  sequence is unique per case so two concurrent steps cannot both commit.
- Open: restriction (FR-010) and restoration (FR-009) are NOT built: a restriction's
  scope, duration and conditions are policy values nobody has decided, and restoration
  depends on a restriction. Conversations carry no school id, so cases are tenant-scoped
  period in the spec). A conflict beyond reporter/author (for example a relationship to
  the reporter) has no data source yet.
- FR-019: comm-fault-injection.spec.ts covers forged audience, partial cohort and
  replayed/altered batches against the outbox. Callback replay and false-alert cancel are
  not covered because no provider callback route and no emergency workflow exist.

## Round 8 (continuation, 2026-11-12)

### FR-024 capability gate on send, block, report and preference

- New capability ids in backend/src/common/capabilities/communication.capabilities.ts:
  communication.message.send, communication.block, communication.report and
  communication.preference.set (the spec API table writes `message.send`; the id follows
  the existing `communication.*` naming).
- ConversationSendPolicyService (message send, conversation start, participant add),
  UserBlockService.block/lift, MessageReportService.create and CommPreferenceService.set
  call requireCommCapability through the COMM_CAPABILITY_GRANTS token before any read.
  The existing participant, relationship, owner and tenant-policy checks still run after
  a grant. RealTimeMessagesModule binds the same DenyAllCommCapabilityGrants provider.
- The communication_role_permissions matrix is no longer the deciding authority on the
  conversation send path: its unconfigured-role allowance is not a grant. A configured
  deny, requires_approval and daily_limit still narrow a granted send.
- UserBlockController and MessageReportController drop RolesGuard/@SkipRoles; the gate is
  the capability in the service (same pattern as the moderation routes).
- Effect: with no grant source (OWNER-GRANT-001) every conversation send, block, lift,
  report and preference write refuses with COMM_CAPABILITY_NOT_GRANTED.
- OPEN QUESTION (owner): may a current participant hold message.send, block, report and
  preference.set by self-service (a grant derived from participation or own identity),
  or must each be an explicit grant? Until decided these participant acts are disabled.
- OPEN: the CommSendPermissionGuard routes (broadcast, announcements, SMS, email,
  extended messages, HOD announcements) still treat the matrix as allow-by-default
  authority. They are outside this row's conversation path; gating them on a capability
  disables broadcast and SMS for every tenant, so it needs a decision first.
- Controllers changed (decorators only): backend/openapi.json needs regeneration
  (swagger:export) at batch time. Not regenerated here.

### FR-001 search and historical reload after block or relationship revocation

- backend/src/messages/message-visibility.helper.ts: the counterparts hidden from a
  viewer are every active block in either direction (mutual, as on the send path) plus,
  for a relation-bound viewer, every counterpart the persisted school relationship no
  longer authorizes (the same predicate that decides whether the viewer may send now,
  tenant plus school scope). Lifting a block or re-establishing the relationship restores
  the view; nothing is deleted.
- Applied inside the query, before the cap, to: conversation history
  (MessagesConversationsService.listMessages, ConversationsCrudService.listMessages),
  conversation detail last message and unread count (MessagesReadService), legacy inbox
  search and unread badge (MessagesInboxQueryService), and the portal /communication
  message list including its total (communication/messages-list.helper.ts). The
  conversation list previews and the raw-SQL unread counts filter active blocks.
- Fail closed: a bounded lookup (1000 blocks, participants or distinct counterparts) that
  overflows yields an empty result and a zero count, never a partially filtered one.
- The edit/retract version view (ConversationMessageVersionsService) is sender-only, so
  it can never show a hidden counterpart's content; no filter was needed there.
- OPEN QUESTION (owner/safeguarding policy): during an active block, should the blocker
  still see the blockee's messages sent BEFORE the block in history? This build hides
  them while the block is active (fail closed); the spec says only "currently allowed".
- OPEN: conversation list previews and the conversation unread counts apply blocks only,
  not the relationship check (it would need a per-conversation relationship lookup).
- Existing mock-based specs of these read paths may need their prisma mocks extended
  (comm_user_blocks, distinct pre-queries). Not run.

### FR-019 mutation and fault-injection suite (backend/src/communication/verification/)

- fr-019-provider-callback.spec.ts: altered raw bytes under the original signature,
  changed account, malformed signatures, wrong key, wrong provider route, a verifier that
  lies about the provider or throws, unparseable time; replay storm (applied once, one
  acceptance, one audit row), replayed event id with a re-signed different status, and
  the same event id under another account.
- fr-019-emergency-false-alert.spec.ts: false alert cancelled before and after
  escalation, reasonless cancel, cancel without its own capability, second cancel,
  retried cancel, reused cancel intent, cancel naming another school; retried initiate and
  escalation, and a reused escalation intent that tries to widen the audience.
- fr-019-custody.spec.ts: WhatsApp refuses no/staff/unofficial-group/claimed accounts and
  names no number; voice reads the approved profile at each effect (revoked, swapped,
  blank, failing profile) and a relationship revoked between two calls reveals no number.
- fr-019-rich-content-file.spec.ts: script/split/nested/mixed-case tags, event handlers,
  javascript and data schemes, tracking pixel, forms, bidi overrides, placeholder forgery,
  idempotence and sanitizer version; attachment refusal of public, provider, javascript,
  data, public-bucket, query-smuggled and relative URLs, tenant/uploader scoping, and the
  stored record carrying the file id only.
- fr-019-moderation-conflict.spec.ts: reporter and author refused on view, triage,
  decision and appeal outcome while holding every capability, with no write; the decider
  refused as appeal reviewer.
- Not run (owner order). Partial cohorts and forged audience stay in
  outbox/comm-fault-injection.spec.ts. "Under each admitted locale and channel": no locale
  or channel is admitted by any profile, so no per-locale matrix exists to iterate.
- OPEN (finding, not fixed): SandboxHmacStatusVerifier checks the signature over the raw
  bytes but takes event, account and status from the parsed DTO. If raw bytes and DTO
  ever diverge (a body transform before validation), an unsigned status could apply. A
  real provider verifier should parse the verified raw bytes itself.
- OPEN QUESTION (owner): "duplicate alert containment" (FR-003) does not define the
  duplicate key. Two initiates with different intents for the same school and purpose
  create two incidents today; no merge rule was invented.
PR NOTES: counseling confidentiality (features/feature-10-counseling.md)
Branch feature/p5-f10-20261110 (PR to dev). Release profile still admits no counseling operation (FR-009): every new route answers 404 RELEASE.OPERATION.DISABLED at runtime.

ROW STATUS
- FR-009 done (f138cd848): profile guard on every counseling route.
- FR-008 done (8abe6e11f, f3ea757b4): profile and RolesGuard denials audited with operation and scope only, via CounselingDenialAuditFilter on every counseling controller.
- FR-001 and FR-007 done for notes (b040e03df): append-only note versions; capability plus current assignment. The legacy routes are NOT converted (see NOT DONE).
- FR-002 and FR-004 done (2dbe7065a): minimum-data referral route with capability plus class-teacher relationship; referrer status-only projection; intent replay; referral learner, reason and status_at columns.
- FR-004 learner FK done (6e4260e7d): composite FK (tenant_id, organization_id, learner_id) onto students. The referenced unique key is idx_students_tenant_org_identity from 20260902090000; no new students key was needed.
- FR-004 and FR-007 done (d1de05ffd): POST /counseling/referrals/{referralId}/case opens the one case; POST /counseling/cases/{caseId}/assignments reassigns it, closing the prior interval in the same transaction. One open interval per case is enforced by index.
- FR-003 done (4687ffa3b): disclosure request and decision; policy version record with no default; separation of duty; immutable decided rows.
- FR-003 policy publication done (415fcf08e): POST /counseling/policy-drafts and POST /counseling/policy-drafts/{draftId}/publish, behind counseling.policy.draft and counseling.policy.publish. A draft publishes once, with approved_by_ref required.
- FR-005 done (5a33dfde6): safeguarding holds as their own partition; legal-hold refusal; release by authority reference.
- FR-007 vocabulary done (79c8ee92e): the closed capability ids live in backend/src/common/capabilities/counseling.capabilities.ts (const array + type); the service handles are checked against it. No shared capability file is edited; the CTO adds the barrel on merge.
- FR-007 legacy routes done (e8fb47847): /counseling/sessions, /welfare-records and /statistics no longer use COUNSELING_ROLES. Each handler declares one capability (counseling.session.read|write, counseling.welfare.read|write, counseling.statistics.read) through CounselingCapabilityGuard, which scopes the request to the schools holding the grant (CounselingCapabilityService.organizationsWith) and refuses with no grant. Assignment: a session belongs to the staff member who is its counselor (staff.user_id = caller); list, history, statistics, upcoming, create, update, complete, cancel, notes and follow-up touch only the caller's own sessions. A welfare record has no assignee, so its predicate is the capability's school scope over the learner's school; the welfare status update was tenant-only and now checks the school. COUNSELING_ROLES stays exported because the students-profile and disciplinary controllers outside this feature still use it.
- FR-008 legacy gaps closed (6ac89f841): the statistics read is audited; a refused session or welfare record audits scope only (session_denied, welfare_denied).
- FR-003 recipient projection done (2aaa156ab): a request may name recipient_principal_id (nullable column, migration 20261110165252, no default); GET /counseling/disclosures/received returns, behind counseling.disclose.receive, only APPROVED disclosures addressed to the caller in their capability schools, with reason, recipient, lawful basis, fields and decision time. Pending, rejected, other principals' and name-only disclosures add nothing. Spec FR-003 covers the unchanged-case (rejected adds nothing).
- Students unique key: idx_students_tenant_org_identity (tenant_id, organization_id, id) already exists (20260902090000, 20261020000100) and is what the referral learner FK references; a new index would duplicate it, so none was added.
- FR-006 done (9554cc29a): support plan versions (PUT); one recipient-specific share to a class teacher of the learner (POST), withdrawable once (DELETE); safety action (POST) that reads no share row; reassignment withdraws the outgoing assignee's live shares in the same transaction.

- US row specs (written, NOT run; owner order 2026-11-10): backend/src/counseling/US-10.1.referral-status.spec.ts, US-10.3.support-plan-share.spec.ts, US-10.4.disclosure.spec.ts, US-10.5.safeguarding-hold.spec.ts (US-10.2.case-summary.spec.ts already existed). describe/it titles use the Gherkin scenario titles. No backend gap needed a code change.
- US portal (written, NOT run): apps/portal/src/lib/api/counseling-cases.ts (+ counseling-case-types.ts, counseling-case-errors.ts), apps/portal/src/hooks/useCounselingCases.ts, apps/portal/src/pages/counseling/{CounselingStates,ReferralForm,MyReferrals,ReceivedDisclosures}.tsx, workspace/{CaseWorkspace,NotesTab,SupportPlanTab,SupportShareSection,SafetyActionForm,DisclosuresTab,DisclosureDialog,SafeguardingTab}.tsx, and the VITEST anchors in CounselingDashboard.test.tsx. backendApi only (packages/shared has no counseling operations); every mutation sends Idempotency-Key equal to the body intent_id; 404/403 renders the denied state; queries use gcTime 0 and nothing is cached in the service worker or IndexedDB.
- Portal routes NOT registered: the snippet for apps/portal/src/routes/counselor.routes.tsx is at .git/p5-stage/s10-us-portal-and-row-specs/routes.snippet.tsx (path portal/counseling/*, no allowedRoles, per FR-007) for the CTO to apply on merge.

NOT DONE
- The legacy routes stay in the artifact (profile-disabled, FR-009); the spec says they must be absent from a release artifact unless re-specified. The capability ids and the assignment meaning used for them (session = its counselor; welfare = school scope; statistics = own sessions) are this round's fail-closed reading, not a spec mapping.
- Legal hold lift: not built (CTO decision, 2026-11-10: no lift route; the spec names no authority).

LB-34 (rate limits)
No new limit values. Tiers used: referral create 20/min; case open, reassignment, note, plan, share, withdrawal and safety writes 60/min; disclosure and hold writes, and policy draft and publish, 10/min; GET 120/min as already in the spec table. The existing AppThrottlerGuard tiers are the enforcement point. The spec gives no limit for case open, share, withdrawal or policy publish; the nearest listed tier is used and is provisional until LB-34 calibrates it.

IDEMPOTENCY
The global IdempotencyInterceptor acts only when a header is present. CounselingIdempotencyGuard makes Idempotency-Key explicit on every effectful counseling route: referral create, note append, disclosure request and decision, hold place and release, policy draft and publish, case open, reassignment, plan save, share, withdrawal and safety action. Specs prove the guard metadata on each route. Replays are bound to a stored request digest; a different body under the same intent_id is 409 COUNSELING.INTENT.CONFLICT.

ERROR CODES (registered in backend/src/common/errors/error-codes.ts)
COUNSELING.POLICY.DRAFT_NOT_FOUND (404), COUNSELING.ASSIGNEE.NOT_IN_SCHOOL (422), COUNSELING.RECIPIENT.NOT_RELATED (403), COUNSELING.SUPPORT_ACTION.NOT_FOUND (404). The intent conflict code is COUNSELING.INTENT.CONFLICT (409), as the spec names it; the CTO text IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST is not used by these routes.

OPEN QUESTIONS FOR THE OWNER
0. Legacy capability mapping (new): the spec names no capability for sessions, welfare records or statistics. counseling.session.read|write, counseling.welfare.read|write and counseling.statistics.read are provisional ids. A scheduler who books a session for another counselor is refused (counselor_id must be the caller's own staff id); the spec does not say who may assign a session. Outside this feature, /students/{id} counseling routes (students-profile.controller) and the disciplinary-counseling routes still use COUNSELING_ROLES; FR-007 says no counseling operation may be role-gated, but they are not in this feature's API table.
1. OWNER-GRANT-001 (open): every capability-gated operation is refused until decided. No grant source exists.
2. Legal hold: the spec names a legal hold but not who may set or lift it. Setting stays under the hold capability; no lift route exists.
3. Separation of duty for policy publication: the spec states separation only for disclosure decisions. The draft and publish capabilities are separate, but the publisher may be the drafter. Enforce it or not?
4. Policy values not modelled: the spec lists retention_rules and reporting_duties on counseling_policy_versions. No values are decided, so neither column exists.
5. Disclosure recipient: the spec's recipient is text. recipient_principal_id is an additive optional field (this round) so a recipient principal can be projected to; the spec defines no recipient identity, no capability for receiving (counseling.disclose.receive is provisional) and no rule for a recipient outside the school's staff.
6. Referral relationship: "class teacher or equivalent" is implemented as class_sections.class_teacher_id for the learner's enrolment. Other equivalent relationships are not modelled.
7. Safety action codes: the spec names no closed code list. The safety route accepts an upper-snake code of the shape A-Z and underscores, and no relationship is required for the recipient. Both need an owner decision.
8. shared_until: the column exists; nothing sets it. The spec gives no expiry rule.
9. Consent change: a changed consent is recorded by withdrawing the share (DELETE). No consent-change job or queued share exists, so a queued share is never suppressed (there is no queue).

10. Referral list scope (US-10.1): GET /counseling/referrals/mine predicates tenant and referrer only, no school. A referrer can be in several schools; adding organization_id would need a rule (capability schools?) the spec does not give. Left unchanged.
11. Support action recipient read (US-10.3): the spec says teacher T "sees the action", but the API table has no recipient read route, so no surface shows a share to its recipient. Kept absent (deny by default).
12. Teacher relationship end (US-10.3): the Gherkin's second run (T's class assignment to the learner ends) has no job or trigger; only consent withdrawal (DELETE) and case reassignment withdraw a share.
13. Portal option lists: referral category codes (only 'wellbeing', the DTO example, is offered), the disclosure field checklist (case_status, support_plan_goals, safety_actions) and the lawful-basis select (no policy read route, so no option and the dialog cannot submit) all need owner-approved closed lists and a policy read operation.
14. Portal recipient pickers: share, safety-action and disclosure recipients are entered as principal ids; no counseling recipient directory route exists.
15. Case disclosure and plan reads: there is no GET support plan and no per-case disclosure list, so the plan editor starts empty and the disclosures tab shows only this session's requests and decisions.

GATE STATUS (checked in this round)
- check-migration-order.mjs: PASS (262 migrations at HEAD, 8 added vs merge base).
- check-migration-rls.mjs: FAIL, pre-existing from earlier rounds on this branch, not from this round's migrations. Two files, 20261110145311 and 20261110151701, use dynamic DROP POLICY in a DO loop, which the gate refuses; six counseling tables (case_assignments, case_note_versions, cases, disclosures, policy_versions, referrals) show no-rls because their RLS is set only inside those loops. Fixing needs either an edit to an existing migration (not permitted to workers) or a decision on the legacy list (size-pinned at 8). The three new tables added this round use literal DDL and do not appear.
- openapi.json: regenerated with swagger:export (placeholder env) after each controller change, including this round's received-disclosures route and legacy summaries.
- packages/dart-sdk: not regenerated. The counseling routes in earlier rounds were not projected into it either; the regeneration needs the pinned generator (regenerate_contract_apis.sh --write). Owner to decide whether this round's routes are projected.
- Prettier: run from backend/ on every changed backend file (check passes). The .mjs migration tests under supabase/migrations/tests were not formatted: the root prettier config loads prettier-plugin-tailwindcss, which is not installed here.

P3 SURFACES (LB-08, skipped)
Applicant, guardian, student and payer-facing counseling surfaces are out of scope for this round.

MIGRATIONS (all additive; none edits an existing migration; rollback is manual and owner-authorised on empty tables)
- 20261110151134_counseling_referral_minimum.sql
- 20261110151701_counseling_disclosure.sql
- 20261110152441_counseling_safeguarding_hold.sql
- 20261110154304_counseling_referral_learner_fk.sql
- 20261110154949_counseling_policy_publish.sql
- 20261110160937_counseling_case_open_reassign.sql
- 20261110161733_counseling_support_plan.sql
- 20261110165252_counseling_disclosure_recipient.sql
# Feature 32 (BPA-RECRUITMENT) - PR notes

Scope of this branch: staff-side recruitment on the backend (requisitions, policy
versions, applications, checks, assessments, decisions, appeals, offers,
deliveries, conversion). Applicant-, guardian-, student- and payer-facing
surfaces are P3 (LB-08) and are not built here.

## Skipped (P3 / applicant-facing)

- FR-012 public intake and lost-response reconciliation for an anonymous applicant.
- The applicant capability token (O-32-1) and every applicant-credential route
  (applicant correct, withdraw, read-own-status, appeal, offer response).
- The public requisition list and the applicant form (`pages/careers/`).
- Staff record applications, corrections, withdrawals and appeals on the
  applicant's behalf instead.

## Person and payee (CTO 09:37)

No person or payee tables exist on this branch. Conversion creates exactly one
`recruitment_employment_relationships` row per accepted offer, linked to the
application (`application_id`); it creates no person, payee, role grant, session
or account (`CONVERSION_SIDE_EFFECTS`). Linking to an existing person/staff
identity (no duplicate per FR-001, never merged by name, phone or email) and
payee creation belong to feature 17/21 and payroll (feature 29).

## Spec gaps recorded (not guessed)

- Compensation vs requisition range: the spec is silent on whether an offer's
  compensation must fall inside the requisition range. No check is added.
- Retention period and applicant-rights deletion: the spec names the policy but
  gives no default. Withdrawal dates the application and stops processing; it
  deletes nothing. No retention job exists.
- File references: the separate file contract has no scan/quarantine (USABLE)
  state on this branch. The bound `RecruitmentFileContract` refuses every
  reference (fail closed) until a real contract is bound.
- Capability grants: no grant source exists (OWNER-GRANT-001). The bound
  `RecruitmentGrantSource` grants nothing, so every capability-gated recruitment
  route and conversion refuse until one is bound. The vocabulary is in
  `backend/src/common/capabilities/recruitment.capabilities.ts`; the CTO adds
  the barrel when the catalogue lands.
- An offer requires the application's own requisition to be PUBLISHED. After a
  requisition is superseded, applications made against the old version cannot
  receive an offer until the spec says how they carry over.
- A decision of `decline` does not block an offer: the spec makes the decision
  independent of offer issuance (FR-016).
- The policy `required_application_fields` (the minimum fields the completeness
  screen reads) is a school value with no default; the spec does not name where
  it lives, so it is a column of the published policy version.
# Feature 60 (conduct due process) - PR notes

## Legal hold under FR-014
A legal hold wins over a retention plan. A purge step that hits a held item is
not executed: that copy is reported as `retained_held` (an explicit exception,
spec line 157), the run is reported as partial, and nothing is destroyed. The
hold is an append-only record of its own. Releasing a hold is not built (open
question: who may release). The run is executed by a holder of the
`conduct_retention_operator` assignment for the school, reviewed by a different
active user, and records one state per copy; the physical purge/seal of each
copy by a storage adapter is out of scope here. No legal retention period is
invented: a plan cites its own legal basis. Aggregates refuse until the school
policy configures `aggregate_min_cell_size` (no default).

## Conflict register
feature-60 names a conflict-of-interest check (conduct_conflict_checks) for the
decision maker, investigator, executor and appeal reviewer. A check that was not
recorded is a refusal (403 CONFLICTED), never `conflicted=false`.

## Capabilities and grants (OWNER-GRANT-001)
Capability ids live in `backend/src/common/capabilities/conduct-due-process.capabilities.ts`
(no shared capability file is edited). Who issues conduct purpose grants and the
`conduct_safety_authority` assignment is an owner decision: no grant route
exists and every capability-gated operation refuses until a grant row exists.
Route-level eligibility still uses DISCIPLINE_READ/MANAGE_ROLES together with
the ADR-006 school scope; swapping that eligibility for a capability needs a
grant source first.

## Evidence reads
Evidence register, custody read/append and disclosure require the tenant, the
evidence item's school (ADR-006 `resolveActorCapabilityOrganizationScope`) and
foreign tenant and unknown id answer the identical 404.
# Feature 63 (LMS analytics and recognition): per-row spec results on HEAD

Recorded by the round that added audience cursor paging (FR-011). Each row lists
round. "PASS" means the named spec files passed in that run. It does not mean

Commands run:
- backend: npx jest --maxWorkers=3 <23 row spec files> -> Test Suites: 23 passed, 23 total; Tests: 140 passed, 140 total
- backend: npx jest --maxWorkers=3 src/analytics/fr-011-recognition-audience.spec.ts -> Tests: 9 passed, 9 total
- portal: npx vitest run src/tests/security/lms-analytics-offline-fr-012.test.ts --maxWorkers=3 -> Tests 3 passed (3)

| Row | Spec files (on HEAD) | Result | Notes |
|---|---|---|---|
| FR-012 | apps/portal/src/tests/security/lms-analytics-offline-fr-012.test.ts | PASS (3/3) | Analytics projections online-only; product analytics off |
| FR-002 | fr-002-response-shape.spec.ts | PASS | Response-shape guard |
| FR-004 | fr-004-collection-withdrawal.spec.ts, fr-004-field-allowlist.spec.ts | PASS | Withdrawal purge runs in commitVersion transaction via planWithdrawalPurge |
| FR-006 | fr-006-no-automatic-decision.spec.ts | PASS | |
| FR-010 | fr-010-award-corrections.spec.ts, fr-010-correction-endpoint.spec.ts | PASS | |
| FR-001 | fr-001-participation-indicators.spec.ts | PASS | |
| FR-003 | fr-003-participation-contests.spec.ts, fr-003-learner-contest.spec.ts | PASS | |
| FR-005 | fr-005-support-cues.spec.ts, fr-005-cue-generation.spec.ts | PASS | |
| FR-007 | fr-007-legacy-risk-relabel.spec.ts | PASS | |
| FR-008 | fr-008-recognition-definitions.spec.ts | PASS | |
| FR-009 | fr-009-recognition-publication.spec.ts | PASS | |
| FR-011 | fr-011-recognition-audience.spec.ts, fr-011-recognition-award-endpoint.spec.ts, fr-011-recognition-contract.spec.ts, fr-011-recognition-definition-endpoint.spec.ts | PASS | Audience cursor paging (max 100, opaque, tenant+school bound) added this round |
| US-63.1 | us-63-1-participation-indicators.spec.ts | PASS | |
| US-63.2 | us-63-2-support-cues.spec.ts | PASS | |
| US-63.3 | us-63-3-recognition-acceptance.spec.ts | PASS | |

Shared specs (not row-named): graph-lms-analytics-recognition-policy-helper.spec.ts
(in src/common, kept there pending a graph trace check), feature-63-export-wiring.spec.ts,
recognition-awards.service.spec.ts: all PASS in the same run.

Re-audit round (acceptance text checked against tests, smallest rows first):
- FR-012: DONE. Acceptance (online-only projections, no device cache, PostHog off)
  is covered by lms-analytics-offline-fr-012.test.ts: 3 passed (3).
- FR-004: DONE. WITHDRAWAL_PROJECTION_ACTIONS is no longer exported (no spec
  imports it); the five-step DELETE/RECONCILE plan is reached through
  AnalyticsCollectionPolicyService.withdraw and asserted in
  fr-004-collection-withdrawal.spec.ts ("plans DELETE for copies..."). Jest:
  2 suites, 11 tests passed (with fr-004-field-allowlist.spec.ts).
- FR-002: PARTIAL. Forbidden-field guard and legacy riskScore/riskLevel refusal
  are tested (fr-002-response-shape.spec.ts). Open: portal StudentRankingCard
  ranks students from grade aggregates (advanced-analytics-overview.helper.ts:180).
  FR-002 targets quality/rank derived from message or activity volume, so grade
  ranking may be out of scope; needs an owner/spec ruling before changing it.

Re-audit round 2 (CTO 10:07 and 10:12; acceptance text checked against tests):
- FR-002: DONE (CTO ruling 10:12). FR-002 covers values derived from message
  quantity, message content or activity volume. A grade-based ranking is not
  derived from those, so the portal StudentRankingCard (advanced-analytics-overview.helper.ts:180)
  is out of FR-002 scope and is left unchanged. Forbidden-field guard
  (fr-002-response-shape.spec.ts) is called at the response boundary by
  advanced-analytics.controller.ts and analytics-risk.controller.ts.
  Jest (5 suites, run in this round with FR-006, FR-010, FR-001):
  "Tests:       34 passed, 34 total"
- FR-006: DONE. evaluateEngagementUse is called by the legacy projection
  (legacy-risk-cue.helper.ts:46); the only automatic output is a SUGGESTED cue;
  AT_RISK/SUSPENSION/GRADE/PLACEMENT/REFERRAL/FEE/notification uses are denied
  (fr-006-no-automatic-decision.spec.ts). Jest: same 34-test run above.
- FR-010: DONE. Append-only is enforced in the DB by the recognition_append_only_guard
  trigger (migration 20261110085400), proven by
  supabase/migrations/tests/lms_analytics_recognition_projections.test.mjs (FR-010 test,
  UPDATE/DELETE rejected). Service + correction route + audience history are in
  fr-010-award-corrections.spec.ts and fr-010-correction-endpoint.spec.ts. Jest: same 34-test run.
- FR-001: DONE. Values carry definition id, version, window and completeness; NO_DATA
  is null, not zero; no rank field; the route is tenant+class predicated
  (fr-001-participation-indicators.spec.ts). Release gate: the route is refused by the
  global ReleaseAdmissionGuard (APP_GUARD, app.module) in deployed/production runtimes
  and when NODE_ENV is unset. ReleaseOperationDisabledGuard does not exist on this
  branch or on origin/dev, so the existing release gate is the control
  (fr-001-release-gate.spec.ts). Jest: "Tests:       3 passed, 3 total".

Round 3 (CTO 2026-11-10; merge with origin/dev, then the next four rows smallest first):
- Merge: origin/dev merged into the branch (commit e46a75836). The two Dart SDK
  conflicts were resolved by regenerating with the repo's own script,
  packages/dart-sdk/tool/regenerate_contract_apis.sh --write (pinned OpenAPI
  Generator 7.20.0), not by hand-merging generated files. backend/openapi.json
  was regenerated with swagger:export using the placeholder env from
  scripts/check-openapi-freshness.mjs; it matched the merged file.
- FR-003: DONE. Gap: the contest insert and the reviewer outcome wrote no audit
  row, but features/feature-63 lines 191 and 428 require it atomically. Fixed in
  participation-contest-prisma.store.ts (commit 2effc4e0d). Spec:
  fr-003-contest-audit.spec.ts.
- FR-005: DONE. Gap: a human review (CONFIRM, DISMISS, NEEDS_INFO) wrote no
  support_cue.reviewed audit row. Fixed in support-cues-prisma.store.ts (commit
  928eef51e). Spec: fr-005-review-audit.spec.ts. A contest reopen has no human
  reviewer and writes no reviewed row.
- FR-007: PARTIAL. Backend: the students-at-risk and calculate routes return the
  review-cue projection (advanced-analytics.controller.ts:66-85,
  analytics-risk.controller.ts:79,95; no riskScore/riskLevel). Open: the portal
  still uses the legacy shape. apps/portal/src/types/analytics.ts:60-71
  StudentAtRisk has riskScore/riskLevel, and StudentAtRiskCard.tsx:95-96 renders
  student.riskLevel, which the API no longer returns. The card and
  AtRiskStudentsTab still say "At Risk". Relabelling the portal is not done.
- FR-008: DONE for the definition approval path. Gap: approval audit action was
  recognition.definition.approve, but line 191 names
  recognition.definition.approved. Renamed (commit 340d80558). Spec:
  fr-008-approval-audit.spec.ts. See open question on legacy is_public.
- FR-009, FR-011, US-63.1, US-63.2, US-63.3: not re-audited in this round (next
  rows in list order). Their named specs still pass on HEAD (see below).

Round 3 re-run on HEAD (after the merge and the fixes above):
- backend, all row specs (fr-0*.spec.ts, fr-011-*.spec.ts, us-63-*.spec.ts, the
  shared specs), run with npx jest --maxWorkers=3:
  "Test Suites: 28 passed, 28 total" / "Tests:       163 passed, 163 total"
- portal FR-012: npx vitest run src/tests/security/lms-analytics-offline-fr-012.test.ts
  --maxWorkers=3 -> " Tests  3 passed (3)". --minWorkers is rejected by this
  vitest build (CACError: Unknown option `--minWorkers`), so it was not used.

Open items:
- The row specs are not evidence that the full canonical verification passes; that
  is the CTO milestone run.
- graph-lms-analytics-recognition-policy-helper.spec.ts still lives in src/common.
  It tests analytics helpers; moving it changes its graph trace path, which I have
  not verified.
- Guardian/learner consent for recognition publication stays denied (CONSENT_STALE)

Round 4 (CTO 10:20 capability correction; remaining rows FR-007, FR-009, FR-011, US-63.1, US-63.2):
- FR-011 (capabilities): DONE for the feature-63 routes. The vocabulary is one new file,
  backend/src/common/capabilities/lms-analytics-recognition.capabilities.ts (13 ids; award,
  approve and author are separate). AnalyticsCapabilityGuard replaces RolesGuard and every
  @Roles array on the 12 routes (indicators, contests, support cues, collection policy,
  recognition definitions/awards/corrections/audience). Grants come from
  AnalyticsCapabilityGrantSource; the bound default grants nothing, so each route refuses with
  CAPABILITY.NOT_GRANTED until a grant source exists (OWNER-GRANT-001). Audience reads split
  read (school leaf), read_assigned (needs a current class assignment) and read_own, each with its
  own school scope so one grant never widens another. The cue and contest stores now decide
  "reviewer for this school" by capability too (no user_roles lookup). Spec:
  fr-011-capability-grants.spec.ts (10 tests) and fr-005-reviewer-capability.spec.ts (6 tests).
- FR-007: DONE for the three named outputs. Portal now renders the students-at-risk route as
  review cues: ReviewCuesCard (was StudentAtRiskCard), AttendanceAlertsCard, AcademicAnalytics,
  AdvancedAnalyticsDashboard show "Suggested - needs review", reasons and limits, no score or
  level. The "At-Risk Students" tab of PredictiveAnalytics is replaced by SupportCuesTab
  ("Support cues - need your review", Confirm / Dismiss / Need more info, banner, online-only,
  denied state), backed by GET /analytics/support-cues/review-queue and POST .../review.
  Nothing in the backend creates risk_alerts any more (only updateMany on legacy rows);
  migration 20261110093120 copies legacy rows to SUGGESTED cues.
  Open: GET /analytics/risk/alerts still lists legacy rows with `severity`, and the portal
  alerts tab shows it; see open question 3.
- FR-009: DONE. fr-009-publication-endpoint.spec.ts runs POST /recognition/awards through the real
  controller, service and Prisma store: CONSENT_STALE (409), DEFINITION_NOT_APPROVED (422),
  self-approval, missing definition, five ranking kinds (RANKING_FORBIDDEN) and the legacy
  is_public body flag (400) all write no award.
- US-63.1: DONE. Gap fixed: no route parameter existed through which a quality field could be
  requested, so "refused and counted as a denied field" was unprovable. The indicator route takes
  an optional `fields` list; assertIndicatorQuery refuses non-allowlisted fields (422
  ANALYTICS.FIELD.DENIED) before any read and counts them (analytics_field_denied, surface
  participation.indicators.request). openapi.json and the Dart analytics_api regenerated
  (check-openapi-freshness: PASS). Spec: us-63-1-quality-field-request.spec.ts.
- US-63.2: DONE for the backend cue flow and the portal review tab. See open questions 1, 2.
- US-63.3: no code change this round. Approved/accessible/correctable recognition is covered by
  us-63-3-recognition-acceptance.spec.ts plus FR-009/FR-010 above. Learner-facing recognition
  (alt-text tile) is P3 (LB-08) and stays out; StudentRankingCard is grade ranking, outside the
  recognition leaderboard rule (CTO 10:12 ruling for FR-002).

1. The review queue rows ({cueId, state, reasonCodes, sources, missingSources, limits}) carry no
   learner id, so the portal tab cannot say whom a cue is about. Spec line 143 lists the same row
   shape. Add studentId to the row?
2. The spec lists the review body as { intent_id, outcome, note }; the DTO takes only outcome
   (the 409 state check makes a replay harmless). Add intent_id and note?
3. Should GET /analytics/risk/alerts (legacy rows with severity) be relabelled as cues or removed
   under migration step 4/5? Not a named FR-007 output, so it was left.
4. "Approved cue policy" (US-63.2 given) has no model other than the collection policy; cue
   generation runs from a stored value, which exists only under an ACTIVE collection policy.

Round 5 (CTO review of unwired exports):
- participation-indicator-query.helper:INDICATOR_REQUEST_SURFACE: it was exported but only used
  inside its own file; the real caller path is assertIndicatorQuery <- ParticipationIndicatorsService
  .readClassIndicators <- ParticipationIndicatorsController (`fields` query param), proven by
  us-63-1-quality-field-request.spec.ts, which asserts the surface by value. The export is removed
  (the spec does not import it).
- recognition-audience-prisma.store.ts: the definitions findMany had no `take`, so the
  unbounded-queries gate failed; it now takes at most the number of award ids on the page.

Round 6 (remaining gaps for FR-003, FR-005, FR-007, US-63.1, US-63.2, US-63.3; code only, no tests run):
- FR-005 / US-63.2 (commit 92864b1b8): ReviewSupportCueDto now takes { intent_id (UUID), outcome,
  note (optional, <= 2000) }. New append-only table support_cue_reviews (migration
  20261112062824_63_support_cue_reviews.sql, RLS on, deny-direct policy, unique (tenant_id, intent_id),
  composite cue FK) stores the note with the review (NEEDS_INFO records the request). The review row
  same transaction as the state change. Replay: same intent + same body by the same reviewer returns
  the first result and writes nothing; same intent with another body or reviewer -> 409
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST; a unique-intent race rolls back and replays the
  winner. Store types moved to support-cue-store.helper.ts and intent logic to
  support-cue-review-intent.helper.ts (service 189 lines). Spec: fr-005-review-intent-note.spec.ts.
- FR-005: GET /analytics/support-cues (spec path) added next to /review-queue; both use
  readSupportCueReviewQueue (support-cues-review-queue.helper.ts): same capability, school scope check
  LmsAnalyticsSupportCueQueuePageDto / LmsAnalyticsSupportCueReviewResultDto. Spec:
  fr-005-support-cues-spec-path.spec.ts. Portal client now calls GET /analytics/support-cues and sends
  { intent_id, outcome } with the same Idempotency-Key.
- FR-003 (commit 7cac14780): POST /analytics/participation/indicators/:valueId/contests
  (ParticipationIndicatorContestsController, ParseUUIDPipe, body LmsAnalyticsIndicatorContestDto
  { intent_id, reason }, 201 LmsAnalyticsContestCreatedDto) delegates to ParticipationContestsService
  through participation-contest-raise.helper.ts, which the existing /contests route now uses too.
  Spec: fr-003-contest-spec-path.spec.ts.
- FR-007 backend (commit 253eb5f1d): GET /analytics/risk/alerts rows are { alertId, studentId, state,
  reasonCodes, limits, reviewRequired: true, createdAt } (legacy-risk-alert-cue.helper.ts); flags map
  to SUGGESTED / UNDER_REVIEW / DISMISSED, never CONFIRMED_BY_HUMAN; severity filter removed from
  RiskAlertsQueryDto (optional `state` filter added, legacy `status` kept); page passes
  assertAnalyticsResponseShape; keyset paging and tenant/school predicates kept; the learner-name
  lookup is gone. Existing specs analytics-risk.service/controller/alerts-page updated to the new
  shape. Orphan apps/portal/src/pages/analytics/StudentRiskCard.tsx and its only importer (its own
  test) deleted. Spec: fr-007-risk-alerts-relabel.spec.ts.
- FR-007 portal (commit afc7e9d65): RiskAlertCuesList.tsx renders the alerts tab and the overview card
  as "Suggested - needs review" with reasons, limits and a "cues are not decisions" banner; no severity
  badge. RiskAlert client type and filters follow the new row (state, not severity). Test:
  tests/pages/analytics/fr-007-alerts-review-cues.test.tsx.
- US-63.1 portal (commit e46398f2e): pages/lms/ParticipationPanel.tsx (+ popover and contest dialog
  files) mounted on /lms/assignments (AssignmentsDashboard). Client lib/api/analytics/participation.ts.
  Test: tests/pages/lms/us-63-1-participation-panel.test.tsx.
- US-63.3 portal (commit 449a7660c): components/recognition/RecognitionBadgeTile.tsx,
  RecognitionHistory.tsx, StudentRecognitionSection.tsx on the staff StudentDetails Academics tab;
  client lib/api/recognition.ts. Staff only; learner/guardian recognition stays P3 (LB-08). Test:
  tests/components/recognition/us-63-3-recognition-tile.test.tsx.
- Type check: backend `npx tsc --noEmit` filtered to branch files: 0 errors; touched backend specs
  type-checked with a temporary config: 0 errors. Portal files were not type-checked this round.
- NOT done (worker rules forbid swagger export): backend/openapi.json and packages/dart-sdk are NOT
  regenerated for the new routes/DTOs, so the openapi-freshness gate will fail until the CTO runs
  swagger:export (placeholder env from scripts/check-openapi-freshness.mjs) and
  packages/dart-sdk/tool/regenerate_contract_apis.sh --write.

1. FR-005: review-queue rows still carry no studentId (round 4 question 1 stands). They keep
   missingSources although the spec API table lists { cueId, state, reasonCodes, sources, limits },
   because US-63.2 requires the missing source to be shown. Confirm.
2. FR-005: the reviewer note is copied into audit_logs.changes as instructed; notes can hold personal
   data. Retention/redaction rule for the note?
3. FR-007: the portal "Start review" action still calls the legacy acknowledge route (hook does a
   client-side requirePermission + logAuditEvent). Retire legacy alert actions in favour of real
   support cues (migration 20261110093120 already copies them)?
4. FR-007: PredictiveAnalytics still shows the gated risk-distribution cards (Critical/High Risk from
   risk scores, RISK_ANALYTICS_AVAILABLE=false), and the unrouted PredictiveAnalyticsDashboard.tsx
   still renders alert severity. Remove both?
5. FR-007: the deleted StudentRiskCard.tsx path is still listed in docs/product/PRODUCT_DEVELOPMENT_TASKS.json,
   docs/product/PRODUCT_TASK_BOUNDARIES.json and scripts/masterpiece/dead_candidates.json (governed files,
6. US-63.1: no endpoint lists approved indicator definitions or the teacher's class sections in the id
   space the indicator route expects (class_sections.id), so the panel takes both ids as text inputs.
   The spec query lists classId/from/to/limit/cursor; the backend also requires definitionId.
7. US-63.1: indicator rows carry studentId only, so the panel shows the learner id, not a name.
8. US-63.3: audience rows carry no criterion description (recognition_definitions.criteria is opaque
   JSON); the tile says "Criterion description not provided". Add a reviewed description field?
9. US-63.3: the correction history is built only from awards on the loaded page; there is no route for
   one award's full version chain.

Round 6 follow-up (commit fe7a50318):
- FR-005: one instant (the controller's `now`) stamps support_cues.reviewed_at, the
  support_cue_reviews row and the response, so a replay returns the first reviewedAt. An intent
  already used in another school of the tenant (unique key is per tenant) answers 409
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST instead of a 500.
- FR-007: the portal alerts tab no longer offers "Start review" (the spec names no action for legacy
  alert cues; deny by default). Open question 3 above now reads: should legacy alert cues get any
  review action, or be retired in favour of real support cues? An alert-read failure is shown inside
  the alert cards only. Each cue shows its learner id.
- US-63.2: tests/pages/analytics/us-63-2-support-cues-client.test.ts covers the spec GET path and the
  review body/Idempotency-Key. tests/hooks/useRiskAnalytics.test.ts and tests/lib/analytics-api.test.ts
  moved to the cue alert shape.
- Further open items: the migration file uses the brief's `<UTC>_63_<name>.sql` form
  (20261112062824_63_support_cue_reviews.sql), unlike the round 1-5 files; portal files were not
  type-checked this round.
# PR notes: feature-77 research supervision

Spec: features/feature-77-research-supervision.md (API Requirements table, lines 235-251).

## Spec gaps (CTO to decide)

1. No spec'd operation writes research-data collection. The collection route
   POST /university/research/:id/collections was removed (a5a8801c6). The
   deny-before-collection gate is applied to POST /university/research/:id/drafts
   (the student's draft write, the closest spec'd write of research data),
   commit 8ecea06b2.
2. No spec'd operation suspends or reinstates an ethics approval. `suspended`
   stays a state that the gate refuses from its instant. No route exposes it.
3. The drafts operation names no subject-class or site fields. The body now
   carries `subjects` (required, closed ETHICS_SUBJECT_CLASSES) and `site_ids`
   (optional). Open question: confirm the field names and that they belong on
   this operation.
4. ETHICS_APPROVE grants: deny by default. No grant route (OWNER-GRANT-001,
   owner item).

## Not done in this round

- UniversityResearchEthicsService.suspendApproval and reinstateApproval are still
  present as unrouted methods. The CTO 08:55 answer asked for their deletion; the
  specs that call them must be rewritten onto a routed or state-model path first.
- Helper wiring still open (no non-test caller):
  research-authority.helper (6 exports), research-capstone.helper (5),
  research-supervision-eligibility.helper (3), research-examination.helper (8),
  research-result-publication.helper (2).
- research-draft-partition.helper:isDraftQuarantineState is exported and used
  internally by quarantineStateOf. Its spec imports it directly. Making it
  module-private means rewriting those assertions. Left as is.
- University-research-ethics.helper:toEthicsApproval is wired (8ecea06b2).
## Round status (supersedes the list above where they differ)

- Done: suspendApproval/reinstateApproval deleted (cf64dac00); the suspended
  state stays in applyEthicsTransition and the collection gate refuses it.
- Done: isDraftQuarantineState is module-private (cf64dac00).
- Done: supervisor assignment, POST /university/research/:id/supervisors
  (FR-004, FR-018, US-77.2). Uses evaluateSupervisionAssignment and
  bindSupervisionApproval; the helper moved from src/common to
  src/university. Migration 20261110151639_research_supervisor_assignments.sql.
- Spec gaps for this slice (CTO to decide):
  a. No spec'd operation writes supervision_rules, staff_research_qualifications
     or supervisor_conflict_declarations. The assignment reads them and refuses
     with RESEARCH.RULE.NOT_CONFIGURED when no current rule exists.
  b. The assignment does not change research_projects.supervisor_id. The spec
     says the supervisor identity is unified; that is an open question.
  c. "Proposal reviewed" is read as a research_proposal_versions row for the
     bound version with transition 'approved'. The spec does not name the rule.
  d. Dart projection (packages/dart-sdk) is not regenerated. It has no ethics or
     other research routes either, and university is not in the native profile
     (CTO 08:04).
- Still open from the helper list: research-authority.helper (6 exports),
  research-capstone.helper (5), research-examination.helper (8),
  research-result-publication.helper (2), supervisor bindSupervisionApproval
  wired; admitCapacityRequests is the reference model and has no caller.
- FR-006 through US-77.12 rows beyond the helper wiring are not re-verified here.

## Round 2 (CTO 09:27 and later)

- FR-016 / US-77.9 done: POST /university/research/:id/results (Graduate board
  capability research.result.issue). Migration 20261110152951_research_results.
  Spec gaps:
  a. No graduation rule table is named in the data model. The award projection
     reads a null rule, so every result records award_projection
     "rule_not_configured" and grants no award.
  b. The decision the result issues against is read as an approved row in
     research_proposal_versions. The spec does not name the examined decision that
  c. research.result.issue and research.examiner.appoint are added to the
     capability vocabulary. No grant route exists (OWNER-GRANT-001).
- FR-012 / FR-013 done: POST /university/research/:id/examiners (Registrar
  capability research.examiner.appoint). Migration 20261110160155_research_examiner_appointments.
  Spec gaps:
  a. examiner_rules is versioned with NULL (undecided) fields and no default. No
     spec'd operation writes it, so every appointment refuses with
     RESEARCH.RULE.NOT_CONFIGURED until a rule row is configured (owner/LB-07).
  b. The spec names no source for detected related persons. The check uses declared
     relations from supervisor_conflict_declarations only.
  c. examiner_appointments carries no submission_version: the spec lists it but does
     not say how a submission version is selected at appointment time.
  d. The examiner's external flag is taken from the request body. The spec does not
     say how externality is derived from the person.
- admitCapacityRequests (FR-018): the serial-order oracle moved into the spec file;
  the production arbitration is the service's FOR UPDATE lock.
- Still unwired helpers (no non-test caller): research-authority.helper (6 exports, in
  src/common), research-capstone.helper (5, in src/common), research-examination.helper
  (evaluateDefenceRecord, evaluateDefenceDecision, evaluateReviewState,
  evaluateCorrectionResubmission, DEFENCE_ATTENDANCE), and the spec API table has no
  capstone route (spec gap: capstone progression and award contribution have no
  operation; FR-020/021/US-77.12 remain open).

## Round 2026-11-10 (CTO 09:27 list) — wiring status and spec gaps

Wired this round (each with a spec test named after the row):
- storedReasons: module-private (reached through resultView on the result route).
- evaluateThesisSubmission: POST /university/research/:id/submissions (FR-011, US-77.6).
- evaluateCorrectionResubmission: POST /university/research/:id/corrections (FR-015, US-77.8).
- evaluateDefenceRecord, DEFENCE_ATTENDANCE: POST /university/research/:id/defences (FR-014, US-77.7).
- evaluateDefenceDecision: POST /university/research/:id/decisions (FR-014, US-77.7).

Still unwired (no non-test caller): research-authority.helper (6), research-capstone.helper
(5), evaluateReviewState (1). Capstone has no spec API route; FR-020/021/US-77.12 open.

Spec gaps and open questions (not decided here):
1. Defence capability: the spec API table names "Registrar" for POST .../defences but no
   capability. The record is gated on research.examiner.appoint (the registrar's examiner
   control). Owner decision needed for a dedicated capability.
2. Decision vocabulary writer: decision_vocabularies has no write route; the spec names no
   operation that configures it. Until configured, defences and decisions refuse with
   RESEARCH.RULE.NOT_CONFIGURED (fail-closed, no default).
3. Examined version: the spec names no "examination started" operation. The examined version
   for corrections is the latest thesis submission version.
4. Submission/correction base_version: the spec says submissions carry base_version; the pure
   helper evaluateThesisSubmission has no base. Submissions carry only intent_id and
   content_digest; base_version is carried on corrections only.
5. Rate limits: the spec names medium-tier limits for submissions and reviews; no
   research controller in this repo applies @Throttle today, so none is added here (LB-34).
6. Legacy table: thesis_submissions (DVC pending/dashboard) predates the content-addressed
   research_thesis_submissions. The two are not reconciled; DVC views still read the legacy table.
7. evaluateReviewState: the spec defines review and receipt states (FR-013) but names no
   receipt or review-state operation. Not wired.
8. Migration order: scripts/check-migration-order.mjs reports six earlier research
   migrations on this branch (20261110102048 .. 20261110123631) as sorting before dev's
   20261110124002. Renaming existing migrations is forbidden; CTO decision needed.

## Round 2026-11-10 (CTO 10:20 helper wiring) - what is wired and what is not

Wired this round (each with a spec test named after its row):
- evaluateReviewState: POST /university/research/:id/examiners/:aid/receipts and
  research_review_receipts (append-only events, UNIQUE tenant+intent). Authority is the
  research.examiner.appoint capability. A held receipt cannot be withdrawn.
- research-authority.helper (6 exports): GET /university/research/:id/authority-status
  (FR-001, FR-002, US-77.1). Moved from src/common to src/university. Grants are read from
  assignment, examiner appointment, a result that consumed the award rule). Table
  research_family_activations (no default row: BP-RESEARCH-001 and BP-TVET-COMPETENCY-001
  stay inactive candidates).
- research-capstone.helper (5 exports): GET /university/research/:id/capstone (FR-020,
  FR-021, US-77.12); the presentation write (POST .../defences) is gated by the capstone
  rule, required authorities and predecessor steps; the result write records the capstone
  award contribution in its audit row. Table capstone_rules (nullable fields, no default).
- Capability vocabulary moved to backend/src/common/capabilities/research-supervision.capabilities.ts.
- Unbounded findMany sites from earlier rounds now carry take (unbounded-queries gate).

Spec gaps and open questions (CTO to decide):
1. No spec'd operation reads authority status, capstone status or review state, and none
   writes capstone_rules, research_family_activations or examiner_rules. The three read
   routes and the receipt write are the smallest surface that reaches the helpers.
2. No source table exists for the safety, ip_disclosure, competency and employer_attestation
   authorities, nor for the privacy, ip, accessibility and integrity capstone authorities.
   They are never held, so the actions that need them stay denied.
3. A capstone programme is a programme with a capstone_rules row; a programme with none is
   not gated. Capstone steps are derived from records (approved proposal, current supervisor
   assignment, progress record, thesis submission, attended defence); no step is written.
4. The authorised assessment result is read as an issued research_results row. The spec does
   not say how a result is approved for award contribution.
5. The authority-status and capstone reads require a live supervision relationship; the
   student and registrar relationships have no source table (FR-022 open question).
6. review_receipts due_at has no spec'd source; the registrar supplies it with each event.
# Feature 87 (tertiary examination) — PR notes

## Blocked rows

- FR-002 (BP-BLUEPRINT-0559-001), aggregate reconciliation. BLOCKED. The spec
  requires scoped, versioned examination aggregates to be reconciled with school
  aggregates "through an accepted migration decision before database changes".
  No such decision exists. Per CTO 09:10, no schema changes for FR-002 were built.
  Owner item: an accepted migration decision for aggregate reconciliation.

## Rows not yet built on this branch

- FR-017 moderated immutable results: built (6bdc3f7d2). Blocked on owner items: grading, moderation and board policy values (no default; publication refuses POLICY_MISSING until configured).
- FR-020 reports (CTO 10:20): all four built from this feature's own records. registration and venue-utilisation as before; sitting-attendance reads university_exam_sitting_attendance (20261110164829_tertiary_exam_sitting_attendance.sql, written by POST timetable/:id/attendance); grading-version reads mark entries and published result versions. The minimum cohort size is unset by default, so every report refuses POLICY_MISSING until configured (owner item, logged).
- FR-022 adverse-case suite: partial. Built (university-exam-adverse-cases.spec.ts, university-exam-results.service.spec.ts): window boundary, venue race, accommodation disclosure and stale decision, result supersession, reviewer conflict, script separation. Not built, source missing in this repo:
  - duplicate or swapped applicant identity (no applicant identity source)
  - stale qualification or equivalency evidence (no qualification source)
  - expired or corrected offers (no offer entity)
  - enrolment idempotency and cross-school replay (tertiary registration has no school_id leaf; FR-002 blocked)
  - deferral and withdrawal races (no deferral source beyond FR-017 decision rows)
  - award-rule and source-result correction (no award-rule source)
  - script custody interruption end to end (custody-gap record exists in FR-018; no sitting-to-custody link)
- US-87.8, US-87.10, US-87.13 follow FR-014..FR-017 and FR-022 respectively.
- Helper wiring (CTO 09:42): MAX_PLAN_INVIGILATORS now bound in the proposal DTO (1f518bada). Other exports are reached through a service entry point: examClockFor, publishScheduleVersionTx, proposeSeatPlanTx, buildViewManifest.
- Exam capabilities (CTO 10:20): vocabulary in backend/src/common/capabilities/university-exam.capabilities.ts; every mutating route of the feature controllers carries @RequiresExamCapability and refuses (403) until a grant source exists (DenyAllExamCapabilityGrants, OWNER-GRANT-001). @Roles stays on each route only because RolesGuard populates the school-scope rows the services read; it no longer authorises a write. Read routes and the pre-existing exam/venue routes keep their role gate.
- Helper, OpenAPI and Dart: openapi.json and packages/dart-sdk/lib regenerated after FR-017 (additive only).

## Done in the latest round

- RLS: 20261110150519_tertiary_exam_explicit_deny_policies.sql (19 tables).
- FR-016 digital and take_home modes: 20261110150558_tertiary_exam_digital_take_home_modes.sql.
- CUSTODY_REF_FIELDS wired into the FR-016 custody service.

- FR-017 conflict source (CTO 10:20): 20261110163128_tertiary_exam_conflict_declarations.sql adds an append-only declaration table (tenant + school + registration). approveMark refuses a reviewer with a recorded declaration or who is the candidate (students.profile_id). Spec gap: fuller reviewer/learner relations (own supervisor/examiner pairs beyond a recorded declaration) have no source; the self-declared 'clear' field stays in the DTO but no longer authorises anything.

- FR-021 (CTO 08:19): web session end purges cached exam views. The manifest now carries purge_on (logout, principal_switch, revocation, device_loss) and uncached_first_load_offline=connected_path (ea1767a43). Flutter is P4, out. The portal purge itself is not built here (spec only, per CTO).
- FR-022 cross-school replay, re-checked: no university exam service in this feature reads or writes school_id (every idempotency lookup is tenant_id + intent_id; tenant-wide until FR-002 is unblocked), so no school-scoped source exists to assert. Stays deferred with FR-002.
# PR notes: transcript and GPA (feature-90)

Branch: feature/p5-s90-20261110. Spec: features/feature-90-transcript-gpa.md.
This file records what the branch does not close, owner values, row status and
corrections to earlier commit messages. Row status below is the commit history
plus what was re-run in the round that wrote this file; nothing here is
release readiness.

## Spec gaps (spec silent; not decided by code)

1. Historical verification after revocation needs an effective time. Verification
   after a revocation keeps refusing. The spec does not say how an artifact signed
   before the revocation is judged historically.
2. Physical custody and receipt. FR-019 says physical issue "MUST record
   custody/receipt where required"; the spec does not say where it is required.
   Per CTO 09:14, custody is not required. The spec-level question stays open.
3. Artifact format. The spec names no format. Issued bytes are canonical JSON
   (sorted keys, see buildIssuanceArtifact in backend/src/grades/transcript-issuance-state.helper.ts).

## Owner values (required configuration, no default)

- TRANSCRIPT_RETENTION_MS: retention window for issued transcripts. Unset, blank,
  non-integer or non-positive refuses with 422 TRANSCRIPT.TTL.NOT_CONFIGURED.
- TRANSCRIPT_RETRIEVAL_TTL_MS: lifetime of a retrieval capability. Same refusal.

The values are owner items. Do not ship 14 days or 5 minutes as defaults.

## Decisions recorded from CTO review

- No bulk-publish route. Published-only is the spec rule; there is no real school
  data before ship to publish.
- Public verify is built and stays release-gated (dark).
- Issuer keys are tenant-level; reads and issuance carry the school predicate.
- Production signer stays UnconfiguredTranscriptSigner (503). Tests use a sandbox
  signer with a key generated at test time.

## Commit message corrections

- 82aa2144b (FR-016 US-90.9): its message says "12 tests". The true count is 9
  service and route tests in backend/src/grades/transcript-disclosure-fr016.spec.ts
  (grep of it/test calls, HEAD and 82aa2144b) plus 3 pglite tests in
  supabase/migrations/tests/fr016_transcript_disclosure_grants.test.mjs. Commit not
  rewritten; this note is the correction. The correction is also in the message of
- 726bd6af6 (FR-018 FR-019 TTL): its message says "transcript-ttl-config.spec.ts,
  transcript-issuance-fr018.spec.ts, transcript-retrieval-fr019.spec.ts and
  transcript-request-school-scope.spec.ts -> 4 suites, 36 passed" and that
  transcript-retrieval-fr019.spec.ts "had failed since ef0eb1eb7".
  - Verified at HEAD this round: the same 4 suites -> "Tests: 36 passed, 36 total".
  - NOT verified at ef0eb1eb7. Running it there would need a checkout, which this
    job does not allow. The "had failed since ef0eb1eb7" part is therefore
    unverified and is withdrawn from this note as a fact.

## Row status

Done per commit history (each row has a commit with its ID in the subject or body;
re-run only where stated):

- FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010,
  FR-011, FR-012, FR-013, FR-014, FR-016, FR-017, FR-018, FR-019, FR-020, FR-022,
  FR-023, FR-024, FR-025, FR-027
- US-90.1, US-90.2, US-90.3, US-90.5, US-90.6, US-90.7, US-90.8, US-90.9, US-90.13
- Helper wiring: transcript-issuance-state.helper (startTrail/advanceTrail wired
  through transcript-issuance.service.ts); ISSUANCE_STATES and p2002 unexported
  (55be540af, no external caller); fakePrisma and makeTable used by the
  FR-012/013/018/019 specs.

Rounds after this file was first written:

- US-90.4 (c0cebcc9f): the projection applies the named rule (applyGpaRule in
  gpa-rule-apply.helper.ts). Closed per-element vocabulary (GPA_RULE_VALUES) is
  enforced at activation and on read (GPA.RULE.INVALID_VALUE). Spec test:
  backend/src/grades/us-90-4-gpa-rule-application.spec.ts, 8 tests (the commit
  body says 7; the true count is 8 — this note is the correction; the commit is
- FR-015 (dfdfe0c4e): GET /grades/transcript-issuances/:id/record recomputes the
  digest and re-verifies the signature against the bound key version. Spec test:
  backend/src/grades/transcript-official-record-fr015.spec.ts, 6 tests.
  Not closed by it: an approved verification-mechanism catalogue beyond ed25519;
  revocation status at issue time (see spec gap 1).
- The projection read the legacy grading_systems.grade_ranges for letter points.
  DONE in d6f01abaf (CTO 08:34): the projection reads the versioned scale in force
  (gpa-scale-points.helper.ts). A band label is the letter it grades; a label that
  two bands share is unmapped and refused. Proof: gpa-projection-fr009.spec.ts,
  "FR-010 changing legacy grade_ranges does not change a projection" and
  "FR-010 a letter that two scale bands both label is unmapped and refused".
  Points are still carried as JS numbers in the calculation path (pre-existing);

- FR-021 (aacb3f712): versioned award rules (transcript_award_rules) with every
  element from a closed vocabulary, and append-only award projections
  (transcript_award_projections) derived from the learner's latest award decision.
  No GPA input. Recognised only when approved and consent granted; audience exact.
  Proof: award-projection-fr021.spec.ts (15), fr021_transcript_award_rules.test.mjs (4).

- FR-026 (58fa794a7): GET grades/transcript-activation-evidence runs one case per
  FR-026 family in-process against the real helper. Not proven in-process, so
  reported not_evidenced and blocking: snapshot repeat/correction races, and appeal
  identity/conflict/publication races (both need concurrent database state).
  Activation is blocked by this report. Issuance does NOT yet consult it. Proof:
  transcript-activation-evidence-fr026.spec.ts (5).

- FR-028 (cf0e79d9e): appeal filing and reasoned, immutable outcome
  (academic_standing_appeals). Late filing needs a recorded exception the decider
  cannot approve; a reviewer who filed or decided is refused. Proof:
  academic-standing-appeal-fr028.spec.ts (15), fr028_academic_standing_appeals.test.mjs (5).
  The FR-028 issuer-authority clause is covered by the existing specs
  transcript-verify-fr012.spec.ts and transcript-issuance-fr018.spec.ts. They were

Rounds after the above (this round):

- US-90.10 (08908d4ad): the issuance record now reports superseded_by (read from the
  successor row; the issued row is never modified) and verification.key_state.
  Proof: us-90-10-issue-rotate-correct.spec.ts, 3 tests (rotation + source correction,
  revoked key, retrieval with an outstanding exact-money fee).
- US-90.11 (fc55cebfb): award decisions and the recognition-fields read carry the
  school predicate; publish allowed REGISTRAR in the route but refused it in the
  service, now fixed. Proof: us-90-11-recognition-publication.spec.ts, 4 tests.
  The learner award-projection list read now checks deciding staff at the learner's
  school the same way (5th test in that spec), teachers/parents/students keep the
  relationship check.
- US-90.12 (acb901cba): standing decisions require a current role row at the
  learner's school that is a deciding staff role; support grant, revoke, plan write
  5 tests.
- US-90.14 (66e9afb03): lost issuance races become 409 TRANSCRIPT.ISSUANCE.CONCURRENT;
  appeals need current school staff; each activation case runs independently.
  Proof: us-90-14-adversarial-activation-set.spec.ts, 11 tests.
  NOT closed in the runtime sense: the report still lists FR026.snapshot.repeat_correction_race
  and FR026.appeal.identity_conflict_and_publication_race as not_evidenced, so activation
  stays blocked. The race tests model the unique keys in memory; no database-backed
  concurrent run exists. Issuance does not consult the report.
- Test helpers: transcript-issuer-key-fake.spec-helper.ts (makeTable, fakePrisma) and
  transcript-issuance-fixture.spec-helper.ts are used only by specs. They are test
  fixtures, not production code, so they have no production caller by design.
  The key-fake helper had lint:ci errors (require-await, any); fixed in 66e9afb03.
- openapi.json was not regenerated: no controller or DTO changed this round, and
  npm run swagger:export needs service environment values that this job may not read
  (the build step itself passed: "PASS: backend build artifact is complete").

Still open:

- US-90.7 and the earlier rows are as listed above; no row from the brief is without a
  spec test named after its id, except the caveat stated for US-90.14 (database-backed
  race evidence).
- FR-028 learner and guardian filing: no learner-to-user link in the schema; P3 (LB-08).


1. Letter-to-band mapping (d6f01abaf): a band label is taken as the letter the scale
   grades. The spec does not say how a letter maps to a band. Confirm, or name the field.
2. FR-026 gate (58fa794a7): should official issuance refuse until the race families
   are proven with database-backed evidence? Today the report is advisory.
3. FR-021 (aacb3f712): when no rule or no decision exists, the publish request is
   refused with 422 and no row is written. The spec does not say whether a withheld
   row should be recorded in that case.
4. FR-028 (cf0e79d9e): the appeal filer is staff only. Who may file for a learner
5. US-90.14: the two race families are not_evidenced at runtime. Is a pglite or
   database-backed concurrent run required before the report may say passed?


Rows marked done above were not all re-run in this round. The CI gates and the
canonical verification are the authority for them, not this file.
# PR notes: feature-92 TVET placement (round 2)

## Rows closed in this round

- FR-003 (commits dd0d37dce, 73c38156f): approval refuses the proposer, the placement's learner account (students.profile_id) and any actor with a declaration (placement_conflict_declarations), with PLACEMENT.ACTOR.CONFLICTED. Spec: backend/src/tvet/tvet-placement-conflict.spec.ts.
- FR-007 (commit 2bb9f238f): learner attestation of an exact entry version (attachment_logbooks.entry_version, placement_log_attestations). Spec: backend/src/tvet/tvet-logbook-attest.spec.ts.

## Open gaps (spec gaps, not implemented)

- Fuller conflict-of-interest relations: the spec defines only the proposer. Declarations cover the other actors. Relation kinds, reasons taxonomy and withdrawal of a declaration are not modelled (declarations are append-only).
- Site supervisor as a conflicted party: no principal link exists (industry_attachments.supervisor_name is free text). Covered only by an explicit declaration.
- Supervisor-kind attestation (FR-007): the table accepts kind = 'supervisor', but no route creates it, because the schema has no supervisor principal. FR-009 (supervisor replacement) depends on it.
- Organization scope on placement_approvals: the CTO round-1 answer asked for organization_id on placement_approvals. The FR-004 migration (20261110142611) does not add it. Not changed in this round.
- Pre-migration placements (proposed_by NULL): approval refuses them with PLACEMENT.ACTOR.CONFLICTED (fail closed, CTO 2026-10 decision). No real data exists before ship. The approval specs that used a NULL proposer as a success fixture now record a proposer.
- The entry_version bump trigger was verified by executing the migration on pglite with stub tables, not against the full Supabase replay. The CTO Docker replay is still required.

## Not verified here

- Canonical backend verification (scripts/canonical-backend-verification.mjs) was not run, per the brief's code-first rule.
- The Dart SDK legacy surface has no TVET APIs, so regenerate_contract_apis.sh --write produced no change for these routes.

## FR-008 (quarantined evidence, superseding entries)

- Evidence rows start `quarantined`. No release/scan-verdict writer exists yet, so no evidence item can satisfy minimum evidence. Open: who releases an item, and the release route.
- Minimum-evidence rule for attestation is not in the spec or any published policy; attestation is unchanged. Open question: the approved minimum evidence per programme version.
- Storage path binding checks an unexpired upload intent issued to the caller; the intent's `category` is not yet matched to the evidence purpose. Open question.
- `dart-sdk` regeneration (`regenerate_contract_apis.sh --write`) also rewrote pre-existing drift for unrelated academic/alumni models; that drift is included in this commit as generator output.

## FR-009 (supervisor of record, disputed hold, attestation stops)

- Routes: POST /tvet/attachments/:id/supervisor, POST /tvet/logbook/:id/attest-supervisor, POST /tvet/logbook/:id/dispute, POST /tvet/logbook-disputes/:disputeId/resolve, GET /tvet/logbook/:id/claim-state. Spec: backend/src/tvet/tvet-placement-supervision.spec.ts.
- Capabilities live in backend/src/common/capabilities/tvet-placement.capabilities.ts. The only grant source provided is DenyAllPlacementGrantSource (OWNER-GRANT-001, no grant source exists): assigning a supervisor and resolving a dispute refuse with PLACEMENT.CAPABILITY.UNGRANTED until the CTO binds a real PlacementGrantSource in TvetModule. The route door (`@Roles`) is only a coarse staff gate; authority is the supervisor assignment or the capability.
- External-supervisor attestation is out of release 1 (no credential, OWNER-IDENTITY-001-EXTERNAL-CREDENTIALS): an external_contact assignment is a recorded name and can never attest.
- A suspended or terminated placement stops all new attestations (PLACEMENT.SITE.SUSPENDED, details.recovery names the human emergency/transfer route). No writer sets those statuses until the FR-012 outcome route (suspended/terminated) and FR-015 recovery cases exist.
- Employer outage has no state of its own in FR-009: nothing time-based ever writes an attestation or resolves a dispute, and claim-state takes no time input. An explicit outage record is FR-015.
- Open question: supervisor-as-learner. The supervisor attest route does not check that the supervisor is not the learner's own account (FR-003 conflict set is proposer, learner, declared actors only).
- Prior bug class fixed: an attestation intent replayed by another signer or for another version is now IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST instead of returning the stored row.
- Unbounded findMany calls from earlier rounds (conflict declarations, evidence records) are now bounded; more than 100 conflict declarations fails closed.
- placement_approvals.organization_id (CTO round-1 answer) is still not added.

## FR-010 (approved placement assessment schema)

- Data, no defaults: placement_assessment_schemas / _schema_components hold per-programme versioned components, scales (categorical labels or a numeric range), passing rule, optional weight and the assessor roles each component requires; a second assessor exists only where a second role is listed. No schema published -> PLACEMENT.SCHEMA.UNCONFIGURED. Routes: POST /tvet/programs/:programId/placement-assessment-schemas (capability placement.assessment.schema.publish, deny-by-default), GET .../current, GET /tvet/attachments/:id/assessment-requirements. Spec: backend/src/tvet/tvet-placement-assessment-schema.spec.ts.
- Weights are stored and validated (all or none, sum to exactly 100) but nothing computes an outcome from them. Open question: whether the accreditor rule ever derives a result from weights; until answered no code does.
- The legacy /grade 50/50 route is retired in the FR-011 commit.

## FR-011 (independent assessor component outcomes)

- POST /tvet/attachments/:id/assessments: one assessor role records every component the approved schema requires that role to record (PLACEMENT.SCHEMA.MISMATCH names missing, unknown, duplicate and out-of-scale components and lists the required roles). Capability placement.assessment.record is asked per assessor role (grant query `scope` = role label); deny by default. Immutable rows (placement_assessment_components): unique per (component, role) and per (component, assessor), so one person cannot fill two roles of a component. Not the learner, not a declared conflict. A stale schema version is WORKFLOW.VERSION.STALE. Spec: backend/src/tvet/tvet-placement-assessment.spec.ts.
- The legacy POST /tvet/attachments/:id/grade (plain average of two 0-100 scores that also completed the placement) is retired: it authenticates the tenant, then refuses with PLACEMENT.SCHEMA.MISMATCH naming the replacement. Its request DTO is unchanged so generated clients keep their types.
- Portal: the staff grading and completion actions still call /grade and /complete and now receive the coded refusal. Rebuilding those dialogs on /assessments and /outcomes (MUI + backendApi) is not done in this PR.
- Open question: how a person is bound to an assessor role. The grant source is asked per role label; the binding of a user to a role is the OWNER-GRANT-001 grant source, which does not exist yet.

## FR-012 (reasoned, versioned, idempotent outcomes)

- POST /tvet/attachments/:id/outcomes records completed, incomplete, suspended or terminated with reason, evidence references (log entries / assessment components of the same placement), base_version and intent_id. Capability placement.outcome.record (deny by default); the learner and declared conflicts cannot decide. The status flip is a compare-and-set on the base version in the same transaction as the immutable placement_outcomes row and its audit. Spec: backend/src/tvet/tvet-placement-outcome.spec.ts.
- `completed` is derived from the approved schema's own rule (every required role has a recorded outcome for every component, each meets that component's passing rule, the placement was started, no open or upheld dispute on a live entry). No date is read; an absent schema or absent passing rule refuses (no default grade). Weights are not used.
- The legacy POST /tvet/attachments/:id/complete (wrote final_score and completed) is retired the same way as /grade (PLACEMENT.OUTCOME.REQUIRED).
- Open questions: (1) evidence is optional for incomplete/suspended/terminated (an urgent unsafe-site stop must not be blocked on evidence) and required for completed; confirm. (2) The outcome is not yet "published" or appealable: FR-013 adds publication, supersession and appeal. Until then nothing may read an outcome into the award/grade projection. (3) Allowed source statuses (ongoing; suspended for incomplete/terminated) are the most fail-closed reading of the spec; the spec does not enumerate them.

---

# PR notes: feature/p5-s23-20261110

## Test-count quotes

- Commit 047f59890 (feat(library): bind licence seat grant and release to intent_id, FR-003): the test counts quoted in its commit message were not verbatim jest output. Do not rely on them.
- Verbatim jest line for the seat-intent and licence specs, run this round with `npx jest src/library/library-seat-intent-fr-003.spec.ts src/library/library-licences-us-23-3.spec.ts --maxWorkers=3`: `Tests:       13 passed, 13 total`
- US-23.4 spec, run this round with `npx jest src/library/library-reservations-us-23-4.spec.ts --maxWorkers=3`: `Tests:       12 passed, 12 total`
- US-23.7 spec, run this round with `npx jest src/library/library-losses-us-23-7.spec.ts --maxWorkers=3`: `Tests:       12 passed, 12 total`
- Verbatim jest lines for the dual-read (US-23.5, FR-017) and US-23.7 correction specs, run this round: `npx jest src/library/library-loan-fr-017.spec.ts src/library/library-loan-dual-read-us-23-5.spec.ts --maxWorkers=3` gives `Tests:       17 passed, 17 total`; `npx jest src/library/library-losses-us-23-7.spec.ts --maxWorkers=3` gives `Tests:       16 passed, 16 total`.
- Verbatim jest output for the FR-014/FR-015 round (npx jest src/common/errors src/library/library-fine-appeal-fr-014.spec.ts src/library/library-fine-assess-fr-015.spec.ts --maxWorkers=3): "Tests:       31 passed, 31 total". Commit 047f59890 counts are not this output.

## CTO review: library-fine-test-db helper exports

- The eight flagged exports (OTHER_SCHOOL, ASSESSOR, REVIEWER, OTHER_LOAN, STAFF_LOAN, makeTable, buildFineDb, localDayOffset) are an in-memory Prisma fake and fixture ids for the FR-014/FR-015 specs, not product behaviour; no production caller is meant to exist. The behaviours they exercise (other-school refusal, staff-borrower refusal, assessor != reviewer, appeal window) are already wired in library-fine-assess.helper.ts, library-fine-appeal.helper.ts and their routes. No new route or migration was added for them.
- The real defect: the file was named `*.helper.ts`, so `tsconfig.build.json` did not exclude it and it shipped in `dist/`. It is now `library-fine-test-db.spec-helper.ts` (excluded by `**/*.spec-helper.ts`), and `library-test-support-build.spec.ts` guards that.
- Round a11: OTHER_SCHOOL and makeTable were exported but used only inside library-fine-test-db.spec-helper.ts, so they are no longer exported. ASSESSOR, REVIEWER, OTHER_LOAN, STAFF_LOAN, buildFineDb and localDayOffset are still imported by the FR-014/FR-015 specs, which drive the real services; they are test fixtures and stay test-only (no product caller is intended). The only library capability file is backend/src/library/library-capabilities.ts (the 10:20 note named src/common/capabilities); not moved this round.

## Round a12: reservation hold policy, capability guard, error codes, route tests

- Verbatim jest result for the library, error-code and capability directories, run this round with `npx jest src/library src/common/errors src/common/capabilities --maxWorkers=3`: `Tests:       733 passed, 733 total`. The three new or rewritten specs alone (`library-routes-fr-001`, `library-capability-fr-001`, `library-reservations-us-23-4`): `Tests:       91 passed, 91 total`.
- Mutation proof for the capability guard: with the grant check replaced by `|| true`, `npx jest src/library/library-routes-fr-001.spec.ts --maxWorkers=3` gave `Tests:       26 failed, 40 passed, 66 total`; restored, `Tests:       66 passed, 66 total`.
- US-23.4 / LB-07: reservation expiry is now `now + hold_hours` of the school's newest published `library_reservation_policy_versions` row (migration `20261110170253_library_reservation_hold_policy.sql`). No policy: `LIBRARY_RESERVATION_POLICY_NOT_PUBLISHED` (422). `expires_at` is gone from `ReserveAllocationDto` and the whitelist refuses it. Publishing is `POST /library/allocation-reservations/policies`.
- FR-001 / FR-007: the vocabulary moved to `backend/src/common/capabilities/library.capabilities.ts` and gained `library.loss.correct`. `LibraryCapabilityGuard` (last in `LIBRARY_ROUTE_GUARDS`) refuses with `LIBRARY_CAPABILITY_REQUIRED` (403) unless a grant source returns the route's capability. No grant source exists (OWNER-GRANT-001), so none is bound and every capability-gated route refuses; `@Roles` now only derives the school scope. Resource routes (`library/resources`) are shared-resource routes and are not capability-gated here.
- Error registry: `LICENCE_MISMATCH`, `STALE_VERSION`, `LIBRARY_RESERVATION_STALE`, `LIBRARY_RESERVATION_POLICY_NOT_PUBLISHED`, `LIBRARY_RESERVATION_POLICY_CONFLICT`, `LIBRARY_CAPABILITY_REQUIRED` are in `common/errors/error-codes.ts`.
- ADR-007 operation catalogue: the generator is present on this branch. `node scripts/generate-operation-catalogue.mjs` was run (not hand-edited) and `--check` passes; it records the new `POST /api/v1/library/allocation-reservations/policies`. The catalogue carries no per-operation idempotency class field, so the `ZERO_OR_ONE` class of each library mutation is declared by its `intent_id` contract in the feature spec, not by the catalogue.
- Known pre-existing failure, not changed here: `node scripts/check-migration-order.mjs` reports `supabase/migrations/20261110111054_library_return_facts.sql: added version 20261110111054 does not sort after the base's newest 20261110124002`. Fixing it means renaming an already committed migration, which this job may not do; the CTO must decide at merge.

## Round a12: FR-013 conflicted intents

- Migration `20261110174205_library_intent_conflicts.sql` adds `library_intent_conflicts` (RLS on, tenant and school columns, one row per tenant and intent). A losing copy-loan or reservation intent (custody version changed, copy unavailable, copy on loan, copy reserved, licence capacity) is stored as `CONFLICTED` with its reason, outside the rolled-back transaction. A retry of the same intent is answered from that row and is never re-run; the same intent with another body is the ordinary intent-reuse 409. Nothing else is written: no fine, loss or audit fact.
- Scope: copy loan commit and allocation reserve (copy and licence). Seat grant and loss/return custody changes still lose with a plain 409 and are not stored; no read route lists conflicts (reconciliation tooling is not specified).
# PR notes: feature 59 asset and stock model (branch feature/p5-f59-20261110)

Owner-facing notes for the reviewer and the CTO. Not a spec; the spec is
features/feature-59-asset-stock-model.md.

## Rows finished in this round

- FR-003 (BP-BLUEPRINT-0750-001): category policy fields plus a typed
  ASSET.POLICY.INCOMPLETE gate in the asset create path. Commit 9c2155848.
- FR-006 (BP-BLUEPRINT-0752-001): inspected completion with independent
  acceptance, DB trigger, append-only table. Commit 0b706dc01.
- FR-007 (BP-BLUEPRINT-0753-001): custody handover, release and receipt legs.
  Partial: rejected, cancelled and indeterminate outcomes are not built. Commit 8193c40d7.
- FR-008 (BP-BLUEPRINT-0753-001): legal ownership by separately approved
  transaction. Partial: a separate ownership capability is not in RBAC yet, and
  rejected requests are not recorded. Commit f08f819e5.
- Dart SDK and freshness regenerated (commit 89c6250cc). Most of that diff is
  pre-existing drift from origin/dev (academic and alumni operations), not new.

## CTO items from the 09:20 list

- Asset class NULL fails closed with ASSET.CLASS.NOT_ENABLED (done, FR-003 commit).
- ASSET.IDENTITY.CONFLICT and ASSET.CLASS.NOT_ENABLED registered in
  error-codes.ts, plus the new codes (done).
- Dart regeneration and openapi freshness (done, see above).
- Accounting-policy fields (spec open question 1): not built; owner item, logged for the CTO.
- Stock quantity units: spec gap (FR-011/FR-012 do not state the unit rule for
  quantity); noted, not built.
- Legacy columns (assets.current_value, assets.photo_url,
  asset_categories.depreciation_rate, inventory_items.current_stock) still exist
  read-only-by-convention; removal is the contract step, not in this PR.
- Prettier plugin gap: `npx prettier --write` was run on every file this round;
  the CTO should confirm the plugin set at PR time.

## FR-014 school scope (round 3)

- Migration 20261110170744_inventory_maintenance_school_scope.sql adds
  maintenance_requests.organization_id and makes inventory_items.organization_id
  NOT NULL. Backfill only where the school is unambiguous (reporter's school,
  else the tenant's single leaf school). Nothing is guessed.
- Inventory and maintenance services now predicate tenant AND school on every
  read and write; creates file the row under a named, in-scope school, or the
  only school; otherwise 422 ASSET.INVENTORY.SCHOOL_REQUIRED or
  MAINTENANCE.REQUEST.SCHOOL_REQUIRED.
- Portal gap: the inventory and maintenance create forms do not send
  organization_id yet; a group-root admin in a multi-school tenant gets the 422
  until the portal adds a school picker. Single-school tenants are unaffected.

### Runbook: inventory_items with no school block the FR-014 migration

The migration stops with `ASSET.INVENTORY.SCHOOL_UNKNOWN: N inventory_items rows`.
Detect (read-only):

    SELECT tenant_id, id, item_name FROM public.inventory_items
     WHERE organization_id IS NULL ORDER BY tenant_id;

Remediate: the school's store keeper names the owning school for each row
(`UPDATE public.inventory_items SET organization_id = <school id> WHERE id = <item id>`),
then re-run the migration. Legacy maintenance_requests rows left with a NULL
organization_id are visible to tenant-wide grants only; assign them the same way.

## Stock ledger (round 3): FR-009, FR-011, FR-012, FR-017

- Migration 20261110172217_stock_ledger.sql: stock_movements, stock_reservations,
  stock_counts, stock_variances, stock_corrections (RLS on, tenant_id and school
  leaf, service_role only). Append-only by BEFORE UPDATE OR DELETE and BEFORE
  TRUNCATE triggers plus REVOKE of UPDATE/DELETE/TRUNCATE from service_role; a
  reservation moves only HELD -> RELEASED | CONSUMED by state_version.
  store_items gains asset_class_code (NULL = unclassified, fails closed).
- Routes under /assets/stores: POST movements, POST reservations, GET
  items/:id/balance, PUT items/:id/class, POST counts, POST
  variances/:id/corrections. store_items.current_quantity is not written by any
  of them.
- Known gap: PATCH /assets/stores/items/:id (updateItemQuantity) still overwrites
  current_quantity directly. Spec FR-011 says a count must not overwrite it; the
  portal still calls that route, so it is not removed here. CTO decision needed.
- Items need a class before they can carry a ledger. Only ORDINARY_FURNITURE is
  enabled, so every existing consumable (stationery, cleaning stock) is refused
  until the owner defines an enabled class for it. Open question below.
- Capabilities: backend/src/common/capabilities/asset-stock.capabilities.ts.
  OWNER-GRANT-001 has no grant store, so assets/asset-capability.helper.ts maps
  each capability to school-scoped role rows as a transitional grant source; a
  capability with no mapping is refused.

## Policy versions and approval declarations (round 3): FR-002, FR-013

- Migration 20261110174304_asset_policy_versions.sql: asset_class_policy_versions
  (immutable, no overlapping window per category and school, class copied from
  the category) and asset_class_approval_declarations (immutable, recipe_digest).
- Routes: POST/GET /assets/categories/:id/policy-versions and POST/GET
  /assets/classes/:classCode/approval-declarations.
- Not built (owner items): accounting-policy fields (spec open question 1). A
  version carries accounting_policy_ref as an opaque reference only, so
  GET /assets/:id/valuation is not built; no code values an asset from
  asset_categories.depreciation_rate (grep finds no use in backend/src).
- Not wired yet: assertCategoryOperable still reads the legacy category columns;
  it does not yet prefer the in-force policy version. Declarations are recorded
  and listed but custody and ownership approvals do not yet read them.

## Not done in this round (honest list)

- Duplicate barcode/serial pre-check migration. Not done. The unique index
  migration 20261110145735_asset_school_identity.sql is already committed on this
  branch and must not be edited; a new migration cannot sort before it and
  stay honest about its timestamp. Current behaviour on duplicates is a raw
  Postgres unique violation at migration time, with no count.

### Runbook: barcode or serial duplicates block asset_school_identity

Detect (read-only, per database):

    SELECT tenant_id, organization_id, barcode, count(*)
      FROM public.assets WHERE barcode IS NOT NULL
     GROUP BY 1, 2, 3 HAVING count(*) > 1;
    SELECT tenant_id, organization_id, serial_number, count(*)
      FROM public.assets WHERE serial_number IS NOT NULL
     GROUP BY 1, 2, 3 HAVING count(*) > 1;

Remediate: the school's asset officer decides which asset keeps the identifier,
then clears or corrects the identifier on the others through the asset update
route, with a recorded reason. Nothing is merged, deleted or deduplicated by a
migration. Re-run the detection until both queries return no rows, then apply
the migration.

## Surfaces out of scope (LB-08, P3)

None of the rows in this round touch applicant, guardian, student or payer
surfaces. The custody, ownership and completion routes are staff-facing.

## Open questions for the CTO

0. Which asset class do ordinary consumables (stationery, cleaning stock) belong
   to? Only ORDINARY_FURNITURE is enabled, so they cannot carry a ledger yet.

1. Approver capability for ownership: reuse ASSET_ADMIN_ROLES, or add an
   ownership capability to RBAC.md? (FR-008 needs separation from custody.)
2. Custody handover is single-step. Is a receipt step (with reject, cancel and
   indeterminate outcomes) required for release 1, or is the single-step
   handover accepted for the first class?
3. (answered by the CTO 09:20 list; built as above.) FR-014 backfill source.

S10 BACKEND GAPS (FR-005, FR-006, FR-008; coder, not tested, not run)
- FR-005: counseling_safeguarding_holds gains a nullable expires_at (staged migration `20261112080555_counseling_safeguarding_hold_expiry.sql` + Prisma field; the integrator applies them). The state check now also allows EXPIRED, and a new check requires an EXPIRED hold to have an expiry and no legal hold. HoldDto returns expires_at. The new counseling-safeguarding-expiry.helper.ts and the internal CounselingSafeguardingService.expireHold refuse while a legal hold is active (COUNSELING.LEGAL_HOLD.ACTIVE) and return a disabled no-op result (COUNSELING.POLICY.ABSENT) while no policy version supplies retention, which is always true today (open question 4). Expiry marks a hold EXPIRED and never deletes it. There is no route and no cron.
- FR-006: the new CounselingShareRecheckService (internal provider only; no route, no cron) re-checks live shares for one tenant and school, optionally one case, in batches of 100. Each re-check uses the class-teacher predicate that share creation uses. A share whose recipient no longer holds that relationship, or whose case or learner cannot be resolved, is withdrawn through withdrawSupportShares (new optional id/school filter). The withdrawal and one audit fact commit in one transaction. Its database type excludes counseling_safety_actions.
- FR-008: counseling-audit-fact.helper.ts builds every counseling audit `changes` object with category, scope, purpose and optional operation. Extras may only be closed codes, counts or flags. Free text becomes REDACTED, and content keys and learner ids are dropped. Services, helpers, the denial filter, case access and legacy access all use it. Three call sites are outside this coder's paths: counseling-profile.guard.ts, counseling-queries.controller.ts and counseling.access.ts. They are patched in the staged wiring.md. Existing specs that assert the old exact `changes` objects need the two new keys (list in wiring.md).
- Open questions: (a) the trigger and cadence of the consent/assignment-change job (question 12 is now partly answered: the mechanism exists, but nothing invokes it); (b) a consent change has no stored consent state to re-check, because consent_ref is opaque, so only assignment change is re-checked; (c) what expiry does under an approved contract: this code marks the hold EXPIRED without destroying evidence, and the owner may choose otherwise; (d) who may call expireHold, and under which capability (internal, system actor, audit userId null); (e) whether expires_at should be immutable once set (this would need a trigger change, not done); (f) the student_enrollments predicate in referrerRelatesToLearner has no organization_id (it predicates staff in the school and the tenant); this code reuses it unchanged.
4. FR-006 completion corrections: `POST /maintenance/work-orders/:id/completion-corrections`
   is built (append-only superseding row, intent replay/409, audit in the same
   transaction) but the spec's API table does not list it, so its capability
   `asset.maintenance.completion.correct` has no grant source and every caller
   is refused. Who may correct a completion, and must the corrector differ from
   the original acceptor?
5. FR-006 `GET /assets/:id/maintenance` (asset maintenance chain for the asset
   detail screen) uses the new capability `asset.maintenance.read`, ungranted
   like the other feature-59 reads (OWNER-GRANT-001). The portal tab shows the
   denied state until a grant source exists.
6. FR-006 return to service: the in-service statuses are taken from what the
   backend writes today (available, assigned, in_use, in_storage); under_repair,
   disposed and missing are out of service. Is in_storage "in service"?
7. FR-006 school-local instant: organizations has no timezone column, so the
   tenant timezone is used for every school of a tenant. Should schools carry
   their own timezone?
8. FR-002 accounting-policy versions: `public.accounting_policy_versions` and
   `POST /assets/accounting-policy-versions` are built (immutable, leaf-scoped,
   idempotent, audited), and a class policy can link one version
   (`accountingPolicyVersionId`, same school and same `accountingPolicyRef`).
   The method/rounding vocabulary is undecided (LB-07-FINANCE), so the publish
   capability `asset.accounting.policy.publish` is ungranted and valuation
   still answers POLICY_MISSING (new typed reasons
   ACCOUNTING_VERSION_NOT_IN_FORCE and ACCOUNTING_METHOD_UNDECIDED); no
   depreciation is computed. Versions are keyed by a `policy_ref` (the name
   class policies already carry) so windows do not overlap per policy per
   school: confirm that key, and the method and rounding vocabularies.

## Round 9, group B (legacy authority and held evidence, 2026-11-12)

### FR-024 legacy CommSendPermissionGuard routes (closes the round 8 OPEN item)

- CommSendPermissionGuard now asks an explicit capability through COMM_CAPABILITY_GRANTS
  before any matrix read: kind 'send' needs communication.message.send, kind 'broadcast'
  needs the new communication.broadcast.send. The grant request names the caller's tenant
  and its one school (null when tenant-wide or multi-school). A caller with no tenant or
  actor is refused (it was previously allowed through).
- The communication_role_permissions matrix only narrows a granted send: a configured deny,
  requires_approval and daily_limit still apply; an unconfigured role is no allowance.
- DenyAllCommCapabilityGrants is bound in SmsModule and HodModule (CommunicationModule
  already bound it).
- EFFECT / OPEN QUESTION (owner, OWNER-GRANT-001): every guarded route (in-app broadcasts,
  announcements, SMS, email, extended messages, communications compose dispatch, HOD
  announcements) now refuses with COMM_CAPABILITY_NOT_GRANTED for every tenant until a
  grant source exists. Broadcast and SMS are disabled until the owner decides who holds
  communication.broadcast.send / communication.message.send and from which source.
- Existing comm-send-permission.guard.spec.ts constructs the guard with two arguments and
  expects matrix-only verdicts; it needs a grant-source argument at batch time.
- Spec (not run): backend/src/communication/fr-024-legacy-guard-capability.spec.ts.

### FR-023 legacy SMS paths

- SmsService.sendBulkSms (class / grade level / all parents) is refused deny-by-default
  with SMS.BULK.OUTBOX_REQUIRED (403) before any recipient lookup: its request names no
  purpose, school or learner, so the audience cannot be relationship-resolved. Bulk SMS is
  accepted only through POST /communication/outbox.
- POST /sms/send (raw numbers, actorKind 'route') is refused with SMS.DIRECT_SEND.REFUSED
  (403); SmsService.sendSms also refuses any route-kind dispatch context.
- The remaining direct path (OTP ceremony, durable system notifications through
  sms.processor) now runs under the tenant budget row lock (sms-budget-lock.helper.ts):
  the same FOR UPDATE lock the outbox enqueue takes, held across the provider calls, so
  direct sends and enqueues are serialised (round 7 OPEN closed). No covering budget
  refuses SMS_BUDGET_NOT_CONFIGURED; a lock failure before any effect refuses
  SMS_BUDGET_UNAVAILABLE; a failure after an effect is rethrown. The plan-usage reservation
  stays autocommit so it survives a lock-transaction rollback.
- The Africa's Talking client construction moved unchanged into
  sms-provider-adapter.ts (createAfricasTalkingClientFromEnv) to keep the sender under 200.
- Existing sms.service.spec.ts / sms.controller.spec.ts exercise the old bulk and route
  sends (SmsService now takes only SmsSenderService); sms-sender specs need a $transaction
  mock. Both need updating at batch time.
- OPEN: the communications compose SMS dispatch (communications-dispatch.helper.ts) calls
  the Supabase 'send-sms' edge function, outside the outbox. It is now refused at the guard
  (no grant), but routing it through the outbox is not done (not this group's files).
- OPEN: the in-app broadcast dispatch still resolves profile ids (no relationship); only the
  capability gate applies there.
- Spec (not run): backend/src/communication/sms/fr-023-bulk-sms-outbox.spec.ts.

### FR-004 evidence read and expiry

- GET /communication/evidence-holds/:id/snapshot returns the held snapshot only to a
  holder of the new capability communication.evidence.read (deny-by-default; asked
  before any row read, @SkipRoles so no role label admits). Moderators, referrers and the
  hold placer are refused without it. The read writes an in-transaction READ audit row
  (hold id and purpose only, never content). Unknown or other-tenant hold: 404
  COMM.EVIDENCE_HOLD.NOT_FOUND; expired hold: 410 COMM.EVIDENCE_HOLD.EXPIRED.
- Expiry: holds and snapshots are append-only (trigger), so the state is recorded as a new
  append-only table comm_evidence_hold_expiries (migration and model staged for the
  integrator in .git/p5-stage/B-legacy-authority-evidence/). The CronSecretGuard route
  GET /api/v1/internal/cron/comm-evidence-expiry (evidence-hold-expiry.controller.ts,
  registered in cli/cron-jobs.ts and vercel.json, hourly at :20) appends one expiry row and
  one EXPIRE audit row per time-limited hold past hold_until, at most 100 per run. Nothing
  is deleted or updated. A legal hold never expires by time.
- OPEN QUESTION (owner): may an evidence.read holder read an expired hold (e.g. for a
  dispute still open after the time limit)? Refused until decided.
- OPEN QUESTION (owner): legal-hold release, and whether/when expired evidence is purged
  (retention), are not specified; nothing is purged.
- OPEN QUESTION (owner): which safeguarding authority holds communication.evidence.read
  (OWNER-GRANT-001).
- backend/openapi.json needs regeneration (new read route, refused SMS routes' docs).
- Spec (not run): backend/src/communication/fr-004-evidence-read-expiry.spec.ts.
# PR notes: feature 57 (API sync / offline) on branch feature/p5-s57-20261110

Working notes for the PR body. Nothing here is a product decision; open items
are listed so the CTO can answer between rounds.

## Decisions recorded (CTO answers)

- `subjects` is tenant reference data: it has no school predicate in the offline
  pull. Schema line: `model subjects { id, tenant_id, name, code, description,
  category, department_id, is_active, created_at, updated_at, ... }` in
  `backend/prisma/schema.prisma` (no `organization_id` column). The pull
  predicates tenant only for it; `sync-pull-school-scope.postgres.spec.ts`
  proves it stays tenant-scoped.
- Empty pulls for actors without role rows are correct (fail closed). Student
  and parent callers are P3 (LB-08).
- One school per pack (ADR-006): `school_id` is required on the offline-pack
  request; the cursor is bound to `school:<id>`; a school-A cursor used for
  school B is `403 SYNC.CURSOR.PARTITION` with a `resync: FULL` instruction.
- PRELOAD_DATASET_MAX_AGE_HOURS stays unset (owner value): every preload is
  UNAVAILABLE / `EXPIRY_POLICY_UNSET`. Capped collection: whole dataset
  UNAVAILABLE.

## Spec gaps (not built; the spec wording does not state them)

- Retained-report payload custody and key ownership are not in the spec. The
  read path returns only the as-of identity. The producer of retained reports is
  absent, so the read path is dark (no row is ever written by a product path).
- FR-001 extras not in the spec wording: source version, capacity figure,
  revocation policy, real paging of the preload bundle.
- FR-010: the spec leaves the owning feature open (open question 6).
- Capabilities (`backend/src/common/capabilities/offline-sync.capabilities.ts`)
  are working names only; there is no grant source yet (OWNER-GRANT-001), so the
  conflict/intent routes authorize from the actor's current role rows in the
  target school and do not read a capability grant.
- `security_rounds` has no school column: its operations are tenant-scoped and
  its intents/conflicts carry `organization_id = NULL`.
- The spec names the intent table `sync_intents`; the implemented table is
  `sync_operation_intents` (same role: unique `(tenant_id, intent_id)`).
- The conflict resolution vocabulary (`KEEP_SERVER`, `APPLY_AUTHORED`) is the
  smallest set that keeps both versions and never decides by timestamp; the spec
  says only "domain-specific resolve actions".

## Waiting on other work (not reported again)

- FR-013 replay authorization tuple: built for school, role set and release
  profile version (`backend/src/sync/sync-operation-authority.helper.ts`,
  typed `CHANGED_AUTHORITY`, `409 SYNC.AUTHORITY.CHANGED`, recorded on the
  intent and answered by authenticated status). The roster/assignment version
  waits for `academic_assignment_versions` (PR #550): until then any captured
  `roster_version` is refused as CHANGED_AUTHORITY (deny by default).
  Open questions: (a) when `academic_assignment_versions` lands, is the
  comparison exact version equality or "no change touching this class
  section/subject since capture"? (b) is a WIDENED role set a change (built:
  yes, exact set equality, conservative) or only a narrowing? (c) should a
  send WITHOUT a captured tuple from a native client be refused once the native
  profile is enabled (built: optional, existing checks apply)? (d) the captured
  school versus the target record's leaf school check belongs in
  `sync-operation-commit.helper.ts` (staged in wiring.md, not built here).
  The FR-013 clause "interface online but authenticated backend unreachable ->
  intent stays pending, UI says unavailable" is a client (Flutter) behaviour,
  not built in this backend group.
- FR-003 and the signed-lease part of FR-016, and the signed-profile verifier
  seam of FR-029: wait for ADR-007 / the Ed25519 release manifest (PR #530).

## Blocked: P4 (native)

- Flutter `SyncOperation(table, entityId, data)` replacement.
- Low-end device / network envelope measurements.
- FR-017 client tombstone handling (the backend part is done).
- Native profile of ten operations: listed, unreviewed, disabled until the
  session-custody ADR is accepted.

## Real-database proof

`backend/src/sync/sync-pull-school-scope.postgres.spec.ts` executes the
school-bound pull SQL against real Postgres tables (PGlite, through
`supabase/migrations/tests/fixtures/pglite-query-worker.mjs`) holding two
schools of one tenant plus a school of another tenant, and proves no
cross-school or cross-tenant row. The CTO runs the Docker replay before merge.
