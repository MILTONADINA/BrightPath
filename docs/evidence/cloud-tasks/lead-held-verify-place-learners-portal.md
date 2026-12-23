# b86 cloud verdict: place learners, the portal commit

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/place-learners-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `0b08475c0a` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-place-learners-portal-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-place-learners-portal-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. Judge ONLY `git diff 8d0cddd89b..0b08475c0a` (the portal commit; the backend is judged elsewhere).
WHAT: "Place learners" appears on a finished onboarding batch: one published cohort, a start day, the batch's own learners; the J002 policy panel
appears when the policy lacks `EXISTING_LEARNER_RECORD`. Roster tests 53 of 53; portal type check 0. The resume pointer is stored in the browser
only (a server list of batches is ordered as the next commit).

Each with its own line in `criteria`, with file and line:
1. READ CLOSELY: the class column and the section warning LEFT the roster screen, and ONE pinned assertion in `US-96.1` was changed: the
   cut-sections warning case is gone. Say what that case protected (a truncated list shown as complete?) and whether removing the column truly
   removes the risk or only the test. Answer in `removed_case_ruling`.
2. The stand-in emits only what staging publishes.
3. Placing: only the batch's own learners, one published cohort; a failed or slow read is never shown as an empty list or a success; a double
   submit cannot place twice.
4. What the browser stores for resume holds no personal data beyond what is needed.
Run the roster and onboarding tests and the portal type check.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `removed_case_ruling`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, a
sign-in or permission bypass, or a cut or failed list shown as complete), `follow_ups`, `not_done`. Your final message is one line starting with
the verdict.
