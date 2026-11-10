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
