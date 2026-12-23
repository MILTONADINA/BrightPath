# b86 cloud re-check: hire an existing member against the ruled rule (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/hire-existing-member-r2-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `ccd17b29b8` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-hire-existing-member-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-hire-existing-member-r2-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

The FIX was on `ffbcf737e3` (`origin/feature/cloud-verify-hire-existing-member-20261222:docs/evidence/cloud-verify-hire-existing-member-report.json`).
This branch = that head + backend fix `ab27f0f57a` + the portal commit re-applied + portal wording + one test-only fix. JUDGE AGAINST THE CTO'S
RULING, which the builder followed, each with its own line in `criteria`, with file and line:
a. Before the write the person is read by `tenant_id` AND `user_id`, never `user_id` alone: a row at this school answers
   `STAFF.RECORD.ALREADY_EXISTS`; a row at a sibling school answers `STAFF.RECORD.OTHER_SCHOOL` ("already a staff member of this institution and
   is moved by a transfer"): no school named, no id returned.
b. If the table-wide unique index then refuses the create (a row outside this tenant), the answer is `STAFF.HIRE.NOT_AVAILABLE` with a body
   IDENTICAL whatever exists elsewhere, and one log line with no identifier.
RESIDUAL ruled and ledgered (BM-103, blocks main): case (b) is still distinguishable from success; it closes only with per-tenant uniqueness, its
own piece before main: DO NOT hold the verdict on it. Say if (a) or (b) leaks MORE than that (timing, a different status, a field), in
`extra_leak`.
2. The adapter names the index under `meta.driverAdapterError`, not `meta.target`: fixed and proven on the whole migration chain through the real
   routes (`hire-existing-member.repo-contract.test.ts` 4 of 4): run it if your session can run a database, and say if it cannot.
3. Self-hire refused with `STAFF.HIRE.SELF_REFUSED` (BM-101); the member list also leaves the caller out; another administrator can hire them;
   holders have `access_grants` rows only.
Known reds until the integration regenerates: the OpenAPI response-schema check and the G3.6 census; FR-020 is red on the base.
Mutants, one command each, restore: the tenant term of the lookup, the self refusal, the sibling-school branch.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `extra_leak`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
