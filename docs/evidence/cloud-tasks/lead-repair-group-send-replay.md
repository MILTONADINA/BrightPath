# b86 cloud repair (PRIORITY): a replayed send must not give back a moderated message

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-group-send-race-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `cfb54c26493ae9a5e1f1cc25ef2babaa41e11220`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-group-send-replay-fix-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-group-send-replay-fix-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The finding (moderation bypass)

`backend/src/messages/conversation-send-membership-replay.helper.ts`, line 73:
`if (current) return conversations.toMessageResponse(stored, tenantId);` returns a replayed message to a CURRENT member
without the viewer's moderation projection. A replay of a message that has since been restricted gives back its content and
attachment URL, where the normal read path gives the moderated form.

## Task

1. Failing test FIRST: a current member's replay of a restricted message returns `contentType` `'moderated'`, empty content
   and a null `attachmentUrl`; a replay of a message that is not restricted is unchanged.
2. The current-member branch goes through `projectMessagesForViewer` too, keeping the file only when the row is not
   moderated. Change nothing else.
3. SWEEP the other replay and idempotent-return paths in `backend/src/messages` for the same parity gap (a stored row
   returned without the viewer projection). LIST each with file and line; fix only the one above.

## Lane

- `backend/src/messages/**`

Plus your report. Run the messaging tests (`backend/src/messages`, `backend/src/communication`) and sections [36], [43],
[44] of `scripts/ci-local-gates.sh`, plus every section your files feed that needs no Docker; no baseline or allow entry.
Report `verdict`, `red`, `green`, `sweep`, `lane`, `commits`, `not_done`.
