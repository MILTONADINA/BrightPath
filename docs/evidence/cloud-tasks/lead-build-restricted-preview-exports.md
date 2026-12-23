# b86 cloud build (security, HIGH): the two data exports return no restricted preview

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-restricted-notification-preview-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-restricted-preview-exports-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-restricted-preview-exports-report.json` on it. Nothing is admitted or enabled. Call no MCP tool.

## The finding (HIGH; wider than the first brief said)

The first 50 characters of a restricted message are stored in the recipient's notification. Readers, from F1 of
`origin/feature/cloud-verify-moderation-leaks-20261222:docs/evidence/cloud-verify-moderation-leaks-report.json`:

1. `GET /api/v1/notifications` (the recipient): the base branch is fixing it. Check it and keep its test.
2. `POST /api/v1/gdpr/me/data-export` (the recipient's own export): `gdpr/gdpr-data.service.ts` reads the rows (about line 112),
   copies `body` (about 172) and returns them (about 198).
3. `POST /api/v1/gdpr/data-export` (an ADMIN or PRINCIPAL exporting the recipient): the same service; `gdpr.controller.ts` 96-98,
   authority `gdpr-export-subject.helper.ts` 16-23. These roles get the message text here with no evidence-read capability.

4. The phone inbox reads (a later piece, `notification-inbox.helper.ts`, `toItem` `message: record.message`; it may not be on your
   base) show the stored notification text as it is.

**Where the fix belongs (CTO):** in the producer or in the restriction step (so the stored text is withheld once for every reader),
not one filter per reader. If the base branch filtered at read time, move it there and keep the per-reader tests.

## Task

A failing test first for EACH of readers 2 and 3 (and for 1 if the base has none), then the change: no reader of that preview text
returns the text of a restricted message. Use the same rule as the base branch's; a failed restriction lookup withholds. Name in the
report any further reader of the notification text you find (file and line); fix it here if it returns the preview. An unrestricted
message keeps its preview. Stored rows are not rewritten or deleted.

Run only those tests, the type check and the two check scripts. Report head, last lines, readers covered, what is not done.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

Every controller is registered in a module, and where routes changed the operation catalogue is regenerated with
`node scripts/generate-operation-catalogue.mjs` (the OpenAPI file with `pnpm --filter backend swagger:export`), in their
own commit. That is building, not testing.
