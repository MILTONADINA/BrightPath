# b0101 p5-42-on-dev: LMS external access and governed lists, on dev's own governance table (P5-42)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-p5-42-on-dev`. Report `docs/evidence/cloud-reports/b0101-p5-42-on-dev-report.json`.
> No question is open. Where the specification is silent, refuse by default and write PROVISIONAL.

Earlier work, a source to copy files from, never to merge: origin/feature/cloud-b0101-p5-42-part2 (read its report docs/evidence/cloud-reports/b0101-p5-42-part2-report.json first).

## Why it cannot be joined
Dev has J165 since 2027-01-01: backend/src/lms/governance (controller, dto, module, service) and supabase/migrations/20261230031153_lms_governance_versions.sql. The earlier work has another table of the same name with other columns, and another version of those four files. Dev's table and dev's files stay. Their behaviour and tests must not change.

## The task
1. Carry over by file what dev lacks: access grants and decisions, evidence, published source custody, governed records, governance drafts with approve and send back, the learner's view of the published version, the approval screen and the author screen.
2. The earlier governance version becomes either rows of dev's lms_governance_versions, where its columns hold the meaning, or a table under another name in a new migration. Write which you chose and why. Never alter or drop dev's table, its triggers or its migration.
3. New migrations only, numbered after dev's newest, with the review header; no table or function name that dev already has: prove it with a search of supabase/migrations and put the output in the report.
4. The two entries that the earlier work added to AUTHORITY_FIELD_DECLARATION_EXCEPTIONS are not carried over. Name the school field in a way the list already allows, or report it as missing.
5. Transfer limits: an author screen whose evidence references are picked, not typed.

## Acceptance
AC1: dev's own J165 tests are green and unchanged. AC2: draft, send back with a reason, redraft, approval by another person, and the learner's view, over HTTP through the real guard chain. AC3: a withdrawn version is gone for the learner. AC4: both screens are reached from the menu by a person with only the grant or the nomination.
