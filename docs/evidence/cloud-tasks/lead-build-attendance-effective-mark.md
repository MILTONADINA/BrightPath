# b86 cloud build: every reader of an attendance mark uses the effective mark

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-attendance-correction-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `d3a378682f93495fe3a07b3ab8bf55bc7d53a4c8`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-attendance-effective-mark-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-attendance-effective-mark-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The defect

The base adds a correction of a mark on a submitted register as a new version. Every reader still reports the ORIGINAL mark,
so approving a corrected register approves the old marks.

## Task (spec first)

1. SPEC (feature 31 and whatever it cites): the EFFECTIVE mark is the highest correction version when one exists, the
   original otherwise; every reader and approval use it; the original stays in history, shown as such, never lost; a
   correction after approval never silently changes an approved register: it is refused unless the approver reopens (the
   base's rule). If the spec already says otherwise, follow the spec and put the question in your report.
2. Failing tests first, one per reader: a corrected mark is what it returns; approval of a register with a correction records
   the corrected value; a correction on an approved register is refused and the approved marks are unchanged.
3. One helper for the effective mark, used by every reader. Readers (from the base's report, verify and complete the list):
   attendance sessions service, entries include, trends, session mapper, record read, mark transaction, stats, register
   update, records service, session read, weekly summary, teacher stats; report-card read; admin cost metrics; owner
   analytics; GDPR export; sync and offline preload reads; the analytics services; the portal attendance screens and exports;
   edge functions `generate-student-report`, `get-attendance-report`, `generate-pdf-report`. A census test fails when a new
   reader of the mark column does not use the helper. List every reader with file and line: done, or why not.
4. Catalogue: the correction and approval operations stay DISABLED and on no release list and in no profile. Name in your
   report the entries the joiner must confirm: `attendance.register.mark.correct`, `attendance.register.reopen`, and the
   entry (or the absence of one) of the approval route `PATCH /api/v1/attendance/records/:id`.
5. Tenant and school predicates on every correction read. No stored mark is rewritten or deleted; no migration edited.

Sections [36], [43], [44] and the other items of the merge bar. Report `verdict`, `spec_map`, `readers`, `catalogue_entries`,
`owner_questions`, `gates_on_head`, `lane`, `commits`, `not_done`.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.
