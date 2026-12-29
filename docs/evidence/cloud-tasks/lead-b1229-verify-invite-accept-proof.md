# b1229 cloud verdict: invitation acceptance route proof (auth)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-b1229-invite-accept-proof`, NOT the base the rules file names. `git rev-parse HEAD` must print `887a061c7f`; otherwise
> stop and report. Deliver ONE new branch `feature/cloud-verify-b1229-invite-accept-proof-887a06` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-b1229-invite-accept-proof-887a06-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The piece is test only. Builder report: `docs/evidence/cloud-reports/b1229-invite-accept-proof-report.json`.

JUDGE, each its own line in `criteria`, with file and line:
a. Is it a REAL route test: the real guard chain on `POST invitations/accept` and on `setup/complete`, no stubbed guard on the admitting path,
   every stored row written by the product routes (administrator invitation, `setup/complete`, accept), no hand-typed id? Name each test double.
b. Does it prove the leg the auditor found missing for P1 item 2: an HTTP route test of the invitation-acceptance leg?
c. The builder's question 2, answered from the code: in a release-restricted runtime where the `BP-INVITATION-ACCEPT-001` cell is PENDING, does
   `setup/complete` (`backend/src/auth/web-ceremonies/first-school-invitation-setup.helper.ts`) accept an invitation that `invitations/accept`
   would refuse? If yes that is a FINDING (a release gate that one of two doors skips): give its severity and the smallest fix (the same
   per-requirement check on the setup path). Ledger BM-193.
d. The builder's question 3: after the 409 with the inviter's grant gone, what can the leftover account do (sign in, hold a tenant, retry the
   setup)? Ledger BM-194.
Question 1 is decided (the cell is the owner's release decision; the staging manifest is the proof surface). Change nothing in the piece.

Report `verdict` (ACCEPT or FIX, of the test-only piece), `head`, `criteria`, `findings` (severity each), `follow_ups`, `not_done`. A HIGH finding:
commit and push the report at once, then go on. Your final message is one line starting with the verdict.
