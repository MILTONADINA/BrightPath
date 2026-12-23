# b86 cloud verdict: the school capability catalogue addendum, head of the critical path (wanted first)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/school-capability-catalogue-addendum-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `da5f9caf5b` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-catalogue-addendum-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-catalogue-addendum-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

The closed catalogue of capabilities a school administrator can grant (dev `c898248525` merged in). Against dev: 347 to 380: 56 added, 23 removed,
14 raised to a second factor, 29 forbidden pairs. Every entry: granted by a live `school_administrator` of that LEAF school (stepped up, browser
session), one school, at most 366 days, never a role default. Three accepted pieces wait on it.
ADDED 56 = 29 where the spec line names the act AND its holder; 18 where the spec line names the act but not the holder (kept under the supervisor's
rule: spec silent, act inside one school: a capability the administrator can grant, spec row first, PROVISIONAL; holders listed in FR-088,
BM-155); 9 boarding ids (FR-090: catalogue rows ONLY, no route bound; the spec row says the dormitory assignment check stays and a school grant is
ADDED to it, never replaces it). `lms.assignment.author` is in. DEFERRED 16, all still refused, listed in its report. REMOVED 23 with a
RETIRED-ID LIST (FR-089): a closed list in the catalogue file; the withdraw route accepts a retired id so a stored grant can be withdrawn through
the product; a retired id is never issuable and never counts as held (reader, projection and school read all answer no). SECOND FACTOR RAISED 14
(every publish id; none left at none). Nine library ids cited the wrong line of feature 23 after train 9: corrected. PINS: G5.5
`COMPILED_BINDINGS` 3246 and `TYPED_CATALOGUE_BINDINGS` 174, identical to pull request 1013 (rule 1 already SAFE there); the catalogue spec keeps
18 requirement rows. CHECKS claimed: route and staff-exit repo tests 76 of 76; 1469 of 1470 across approver, reader, locale, journey, capability
and census specs (the red is dev's staging adapter spec, BM-149); admission census 3 of 3; types, lint, `[36]` `[43]` `[44]`, inventories PASS.

Each with its own line in `criteria`, with file and line. JUDGE HARDEST:
1. Each of the 18 is truly inside ONE school: none tenant-wide, cross-school or platform (those must stay refused): name any that is not, in
   `not_one_school`.
2. None of the 16 deferred is grantable.
3. Try to get a RETIRED id issued, held or published by any route; relisting one id turns the reader and issue cases red (repeat, restore).
4. No second factor was LOWERED anywhere (compare every entry against dev).
5. The 9 boarding rows bind no route; spot-check the library line corrections.
6. ADMITTING CASES: do its route tests use the real route with `access_grants` rows only (its reverse-pair test uses
   `lms.quiz.accommodation.record`)? LIST ENTRIES: the retired-id list is a new closed list: does it carry its reason and ledger row?
7. No register, profile or receipt file is touched.
8. NOT run by the builder: the 330 related spec files of its eight changed source files: run the auth (87) and release-authority (38) groups.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `not_one_school`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
