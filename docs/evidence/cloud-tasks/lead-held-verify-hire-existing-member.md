# b86 cloud verdict: hire an existing member, permission and tenant code, with a RULE 1 REVIEW (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/hire-existing-member-20261223`, NOT the base the rules file names. Judge the backend at `ffbcf737e3`
> (`git switch --detach ffbcf737e3`); a portal commit `af5f30df26` sits on top: read it only for what it sends. Deliver ONE new branch
> `feature/cloud-verify-hire-existing-member-20261222` cut from `ffbcf737e3`, holding ONLY
> `docs/evidence/cloud-verify-hire-existing-member-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission and tenant code. WHAT: a school administrator of that exact school (stored role grant,
provider-verified second factor, not impersonated) picks, from a paged list, a person who holds a live staff role grant at the school and has no
staff row; one `staff` row is created with an EMPTY hire date (the column becomes nullable: migration `20261223223800`,
`ALTER staff.hire_date DROP NOT NULL`); nothing is granted.

Each with its own line in `criteria`, with file and line:
1. The write re-checks the grant under the lock.
2. Tenant AND school predicates on every query. The builder names one without a school predicate (names read from `profiles` by tenant and by
   ids already filtered by school grants): is that filter airtight?
3. `staff.user_id` is UNIQUE across the WHOLE table, so a person with a staff row at any school OR ANY TENANT is refused
   `STAFF.RECORD.ALREADY_EXISTS`: is that refusal an oracle that tells a tenant-A administrator that a person is staff in tenant B (what does
   the answer reveal; should it answer like "unavailable")? Answer in `oracle_ruling`.
4. Self-hire is allowed (the record grants nothing): is there any path where a staff row then grants something (boarding, payroll, assignments
   that trust a staff row)? Answer in `self_hire_ruling`.
5. The seat quota counts tenant-wide.
6. Every reader of `hire_date` handles an empty value (the builder lists them: spot-check three).
7. The Add button is gated on `BP-GRANT-ISSUE-001` as a stand-in for "is an administrator": the right id, or a borrowed one for display?
8. The admitting tests run the REAL guard chain with `access_grants` rows only (rules file).
9. RULE 1 REVIEW, in writing, `SAFE` or `NOT SAFE` in `rule1_review`: the pending-registration entry: requirement id `BP-EMPLOYMENT-HIRE-001`
   marked PENDING REGISTRATION for two operations (the register has no row for hiring an existing member; nobody edits the register; ledger
   BM-070): is the diff of the register rule's test file only those two rows (13 added lines); are both operations proven refused in a
   release-restricted runtime (`fragments/hire-existing-member.entries.spec.ts`); does the entry open anything else?
10. Gate `[72]` on the head (`node scripts/check-domain-persistence-contract.mjs` exits 0); run the migration on a real database if your session
    can, and say if it cannot (the join will).

Run the piece's tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `oracle_ruling`, `self_hire_ruling`, `rule1_review`, `findings`
(only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and
push the report at once, then go on. Your final message starts with the verdict line and the SAFE or NOT SAFE word.
