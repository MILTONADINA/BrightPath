# b86 cloud build: two places still give back a restricted message (on dev)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `5e4c37e8127165ac0093d06c53676dcf546e93a7` (if dev has moved, run `git switch --detach 5e4c37e8127165ac0093d06c53676dcf546e93a7` first and cut there).
> Deliver ONE new branch `feature/cloud-moderation-leaks-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-moderation-leaks-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Findings (found by the group send re-check, report on origin/feature/cloud-verify-group-send-replay-joined-20261222)

1. HIGH: `listParentTeacher` (`backend/src/messages/conversations-parent-teacher.service.ts:99`) returns `last_message` as the
   raw row, so the other participant receives a restricted message's text and file id.
2. MEDIUM: `backend/src/common/interceptors/idempotency.interceptor.ts:215`: after a message is restricted, a resend with the
   same `Idempotency-Key` returns the cached first response with its content, on both send routes; the same for a retried edit.

## Task (spec first; CTO 12-23)

Failing tests FIRST:
- the OTHER participant's parent-teacher list returns no text and no file id for a restricted message;
- the cached resend (same `Idempotency-Key`) returns no text and no file id for a restricted message, and sends nothing twice;
- the author, and a moderator holding the capability, still see exactly what the spec allows them to see (read the clause and
  quote it; if it says nothing for the author or the moderator, keep what the normal read path gives them today and say so);
- an unrestricted message is unchanged.
Use the existing viewer projection; do not weaken idempotency.
SWEEP every other reader of a restricted message: search, notifications, exports, unread previews, any list's last message,
any cached or replayed response. List each with file and line; fix each that leaks inside the lane and name the rest.

Lane: `backend/src/messages/**`, `backend/src/common/interceptors/idempotency.interceptor.ts` and its specs, the owning
`features/` file. The merge bar in the rules file applies. Report `verdict`, `spec_map`, `sweep`, `gates_on_head`, `lane`,
`commits`, `not_done`.
