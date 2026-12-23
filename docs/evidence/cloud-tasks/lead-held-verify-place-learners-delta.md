# b86 cloud re-check: place learners, the real-database test and the concurrency question (BM-124)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/place-learners-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `8d0cddd89b` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-place-learners-delta-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-place-learners-delta-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. Another session judges the product code at `b64d686ae3`: over it `8d0cddd89b` adds ONLY a
repo-contract test and one spec sentence. Each with its own line in `criteria`, with file and line:

1. `git diff b64d686ae3..8d0cddd89b` holds only that test and sentence.
2. Read the new test. It claims: the whole migration chain, the real route and the real `PrismaService`; 4 of 4 (2 fail when the year check is
   removed): one record and one membership per item, the same audit row as the single route, a refusal rolls record and audit back, a full class
   answers `ENROLMENT_COHORT_FULL`; a second commit of a finished batch answers 200 and writes nothing. Is each claim proven? Run it if your
   session can run a database; say if it cannot.
3. BM-124, already ledgered (blocks main): the database backs only same-cohort duplicates (`uq_enrolment_membership_one_active`); one open
   membership per learner per YEAR is a check inside the serializable item transaction with no constraint, and the test has one connection, so two
   truly concurrent commits are unproven. Judge whether it is WORSE than a ledger line, in `bm124_ruling`: is the isolation level really
   serializable on that path (file:line); is a serialization failure retried or surfaced; which other writers of memberships run at a lower level
   and could make the second membership; if your session can run a database, try two concurrent commits into two cohorts of one year.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `bm124_ruling`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a
sign-in or permission bypass), `follow_ups`, `not_done`. Your final message is one line starting with the verdict.
