# b1229 cloud verify: combined sync repair, the four conditions of the ruling

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-b1229-sync-conflict-answers`; `git rev-parse HEAD` must start with `cc4e342b21`, else stop and report. Deliver ONE
> new branch `feature/cloud-verify-b1229-sync-conditions-cc4e34` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-b1229-sync-conditions-cc4e34-report.json`; push only that branch; no pull request; merge nothing. No MCP tool.

You are an independent, READ-ONLY verifier: try to prove the work wrong. RULING: security_rounds, students and classes giving no row content to
anyone, and `GET /sync/conflicts/grades/:id` admitting nobody, is ACCEPTED as provisional and fail-closed (follow-up BM-240): that alone is not a
finding. Judge these four conditions, each in `criteria` with file and line:
1. Nobody receives MORE than on dev from any of the four places (conflict read, resolution, `POST /sync/intents`, `POST|PATCH /sync/record/:table`),
   nor from the table/id conflict read, for EVERY syncable table.
2. For attendance and grades a caller the normal read admits gets exactly what the normal read gives.
3. The fail-closed tables answer with ids and version numbers only, proven by a test per table, AND the client contract accepts an answer without
   row content: read the Dart conflict model (`packages/dart-sdk`, and the handling under `apps/flutter`). If the phone would crash or loop on such
   an answer, that is a finding.
4. The census test fails when a route builds a conflict answer any other way.

Run the sync conflict specs and the type check of each changed package. Report `verdict` (ACCEPT or FIX), `head` (exactly `cc4e342b21`...),
`criteria`, `findings` (HIGH and MEDIUM, severity and title), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then
go on. Your final message is one line starting with the verdict.
