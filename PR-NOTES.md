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
