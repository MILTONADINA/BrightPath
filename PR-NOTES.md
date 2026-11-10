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
