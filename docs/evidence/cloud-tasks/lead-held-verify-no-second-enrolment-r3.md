# b86 cloud re-check: no second enrolment, canonical ids, tenant and enrolment code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/no-second-enrolment-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `32d056c7c3` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-no-second-enrolment-r3-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-no-second-enrolment-r3-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier. One commit on `2d2ceb1c28`, answering a FIX HIGH (an upper-case id got 201 where 409 was due; read the
earlier report under `docs/evidence/` on the `feature/cloud-verify-no-second*` branches). FORM CHOSEN: lower case, made canonical at entry:
`common/validation/canonical-uuid.ts`: a transform beside `@IsUUID` (19 DTO files), `CanonicalParseUUIDPipe` on path ids (8 controllers), and the
write-scope guard's raw-body read (`enrollment-write-scope.guard.ts:37`, which runs before the pipe). PROOF: a canonical-id test over real HTTP, 7
cases; with `canonicalId` returning the id as sent, 6 fail and the malformed-id case passes. Unit 1798 of 1798, type check 0, database 660 of 661.

JUDGE, each with its own line in `criteria`, with file and line:
1. IS EVERY ENTRY POINT COVERED. Its sweep names three groups: A. request ids compared as text, now canonical at entry (write-scope guard, bulk
   de-dup and enrol, capacity guards, held-year and active-year checks, coherence and promotion guards, the enrolment and learner batches, exit and
   create); B. reader filters compared in memory, made canonical in the read helper (`current-enrolments.helper.ts:94,168,251`;
   `fee-roster.helper.ts:27-29`; `student-list.helper.ts:28`); C. row against row only, unchanged. FIND ONE IT MISSED, especially a query-string id,
   a header, or an id nested in an array body that neither the transform nor the pipe touches (a DTO array of objects without `@ValidateNested` and
   `@Type`, an `each: true` array, a `@Body()` typed without a DTO class, a `@Query('x')` string). Try an upper-case request against each.
2. `transfer_details.transferred_to` is an id kept in JSON and compared (`enrollments-mutations-transfer.helper.ts:92`), now compared canonically on
   both sides because old rows may hold upper case: is that comparison right? (Moving it to a column is BM-179, not here.)
3. `SchoolCapabilityGuard` reads raw ids but resolves them in the database: is "no change" right?
KNOWN RED, not this piece: surface-repo-conformance "FR-011 projection identities" (dev's own, BM-170). Run the canonical-id test, the enrolment
specs, `tsc`, `[36]` `[43]` `[44]`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary, or a
sign-in or permission bypass, or a way still to get a second enrolment), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at
once, then go on. Your final message is one line starting with the verdict.
