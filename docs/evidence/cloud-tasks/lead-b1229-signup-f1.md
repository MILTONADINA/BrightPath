# b1229 cloud build: sign-up F1, trial terms from the published price list

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-signup-repair`: no new branch; push only that branch; no amend, rebase or force; open no pull
> request. Call no MCP tool. First merge current `origin/dev` as a plain merge; it must contain `backend/src/platform-pricing/approved-price.reader.ts`
> (if not, stop and report). Do it again right before your final line.
>
> ORDER OF WORK: spec rows first, the failing test over the real route, then code; only the tests the spec names.

Read the branch's earlier reports under `docs/evidence` first. Build F1: the trial terms of a new school are read ON THE SERVER from the published,
versioned platform price list (30-day trial, then read-only until paid; nothing comes from the request).
Real-route test: a new school gets terms equal to the published version; with no published version the sign-up answers a stable error.
Also (CTO ruling, P8-61): sign-up reads the approved price through `ApprovedPriceReader.require()` on the server, and a school reads its own offer
through a route admitted for its owner of record (real-route test: another school's offer is never returned). Do not add platform operator routes
to the execution registry and write no clause for them (ledger BM-215).
Money rule: if the price list and the ruling differ, say `QUESTION:` with it, do not choose. Migrations: do not name a new one; if you need one,
report it. Cite BP-TENANT-SELF-SIGNUP-001 on no release list. Report: append to the branch's repair report. Your final message is one line
starting with DONE or PARTIAL.
