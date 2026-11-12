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
  not in SendEmailDto, so no email attachment path exists to minimise.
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
  and the FR-015 delayed-dispatch recheck remain open. This is the largest open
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
  and the message purpose fixed at enqueue; the audience is resolved only from FR-015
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
  and the capability is requested with a null school. No appeal deadline is modelled (no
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
