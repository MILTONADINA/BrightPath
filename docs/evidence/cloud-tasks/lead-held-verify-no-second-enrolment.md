# b86 cloud verdict: no second enrolment per learner and academic year (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/no-second-enrolment-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `7874bfcab6` (short form);
> otherwise stop and report. It is one commit over the `825d135105` the CTO named: it renumbers the new rows to FR-020 and FR-021; confirm it
> changes only numbers, comments and titles. Stacked on the read helper (built on `f4cb102c06`; the builder says it merges clean with the repaired tip
> `1b09e4a4b9`, accepted, with no file overlap). Deliver ONE new branch `feature/cloud-verify-no-second-enrolment-20261222` cut from that head,
> holding ONLY `docs/evidence/cloud-verify-no-second-enrolment-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. Rows: feature 96 FR-019 and FR-020 (place learners holds FR-017 and FR-018); feature 24 has no
read-both row, so it cites FR-015 and FR-016.

CLAIM TO JUDGE: every writer of a stored enrolment now refuses a second enrolment for the same learner and academic year, whichever table the
first one is in: single create, first class of a new learner, class assignment, transfer, bulk by rows and by learners, promotion (target year,
and an old row of a held source year), the batch committer (reached by no route today), legacy withdraw, complete, transfer and batch withdraw;
capacity counts placed members and reads the school's memberships inside the serializable transaction; the FR-014 exit is unaffected. SWEEP for a
writer the builder missed (imports, sync, seed paths used by product routes). Green: module unit specs 945 of 945, database tests 41 of 41,
backend tsc 0, `[43]`, `[44]`. Red first: 6 of the 7 first cases failed on the old sources; the later cases (bulk by learners, class assignment,
promotion source year, sibling and tenant scope) were NOT shown red (asked for): show one of them red yourself by removing its check, restore.

KNOWN, do not report as new: (a) a legacy create racing a placement for one learner and year can BOTH commit (the membership create never reads
the old table; closing it is the builder's next commit with a two-connection database test): say whether anything ELSE races; (b) ruled
PROVISIONAL (BM-145): a learner in an UNPLACED membership counts as held, so legacy complete and transfer are refused on the old row and
withdrawal goes through the exit route; (c) two refusal messages say "already enrolled" for a withdrawn learner (follow-up commit); (d) the old
single-create route is label-gated, proved at function level only.

Each with its own line in `criteria`, with file and line: every writer refuses (walk each); the missed-writer sweep; tenant AND school predicates
on every new read; capacity inside the transaction; the exit unaffected; other races in `other_races`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `other_races`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in
or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final message is one line
starting with the verdict.
