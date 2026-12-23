# b86 cloud build: the broadcast notifications list exposes tenant, user and metadata (data-exposure fix)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` (if dev has moved, run `git switch --detach 44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` first and cut there).
> Deliver ONE new branch `feature/cloud-notification-dto-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-notification-dto-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The defect

`GET /communication/notifications` (`backend/src/communication/communication-broadcasts.controller.ts:58`) still sends
`tenantId`, `userId` and all metadata in its response, and the portal reads those fields in
`apps/portal/src/lib/api/communication/notifications.ts`. Backend and portal change together, in one piece.

## Task (spec first)

1. A typed, minimal response DTO for that route: only what the screen shows.
2. The portal call and its consumers move to the typed fields.
3. Failing tests first: the response carries no tenant id, no user id and no free-form metadata; the tenant and caller
   predicates are unchanged; the screen still shows what it showed.
4. The route's catalogue entry is kept. Regenerate the OpenAPI file and the shared TypeScript projection with the canonical
   scripts, in their own commit.

The sibling route of the notifications module was fixed the same way on another line (commit `f847c2c550`, not on your base):
`backend/src/notifications/{dto/notification-inbox.dto.ts, notification-inbox.helper.ts, notification-records.service.ts,
notification.controller.ts}` and their specs. You may follow that pattern; you must NOT edit any file under
`backend/src/notifications/**`.

## Lane

- `backend/src/communication/**`
- `apps/portal/src/lib/api/communication/notifications.ts`
- `apps/portal/src/components/**` (only the consumers of that call)
- `backend/openapi.json`
- `packages/shared/**`

Plus your report. Do not edit `backend/src/communication/email/**` or `backend/src/communication/audiences/**` (held by
running repairs).

## Rules

Sections [36], [43], [44] of `scripts/ci-local-gates.sh` and every section your files feed that needs no Docker; no baseline
or allow entry. Report `verdict`, `spec_map`, `lane`, `commits`, `owner_must_add`, `not_done`.
