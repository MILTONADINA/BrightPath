# b1229 QUICK verifier: cohort-link (J001, P1-54)

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`;
> THIS BRIEF WINS. Base branch `feature/build-cohort-link-20261230`; `git rev-parse HEAD` must print `15ffde51d1e7d020d2c0a1c2a8442671bd2865e8`, else stop and report. Deliver ONE new branch `feature/cloud-verify-b1229-q-cohort-link-15ffde`
> cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-q-cohort-link-15ffde-report.json`; push only that branch; open no pull request. Call no MCP tool.

READ-ONLY. Judge ONLY the branch's own delta (`git diff origin/dev...HEAD`; dev 2fd083dc0f is merged in). Run the branch's own test files, and the portal type check ONCE
(`pnpm --filter @brightpath/portal typecheck`: the builder did not rerun it after a last lint line). Judge, each with file:line:
1. `GET /enrollments`, by-student and by-class now also return membership rows that carry a membership id. Which portal AND phone (apps/flutter) screens act on a row's id
   (withdraw, transfer, edit, detail link)? If one now answers "not found" for a listed row, that is HIGH: the row must say what it is and the screen must offer only actions that work.
2. A withdrawal beats an old "enrolled" row: the learner disappears from the list, the by-class read, the attendance roster and the grade cohort alike; history is not lost.
3. Paging and totals stay right with two sources merged (no row twice, none skipped, limit at most 100); each query carries tenant and school.
4. The drafter cannot publish their own link, refused by the SERVER, not only by a hidden button; without grant, in another school and in a support session it is refused.
`verdict` is exactly ACCEPT or FIX. MEDIUM or HIGH means FIX. The repository is public: name weaknesses by id and file, never with exploit steps.
Report fields: `verdict`, `head`, `answers` (1-4), `findings` (severity, title, file:line), `not_done`. Your final message is one line starting with the verdict.
