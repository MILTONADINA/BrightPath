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
