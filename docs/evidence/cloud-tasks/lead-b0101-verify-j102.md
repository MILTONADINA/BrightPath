# Verdict: Handover permissions for school transport

You are an independent, read-only checker. You wrote none of this code. Branch origin/feature/ready-j102-20261231; check out its commit 30ecc20ec1f7f145e19d5c6db6d40e42e2f43c43 detached, in your own container. You change nothing that stays: no commit, no push, no switch of branch. A file changed for a proof is restored exactly, and `git status --porcelain` prints nothing at the end. Judge the whole difference origin/dev...30ecc20ec1 (three dots: what the branch adds to dev).

Earlier work: the branch itself and the verdict files named below.
PREDECESSOR-ANSWERED: none; this job asks the builder nothing.
LIST-C-AUTHORIZED: none. This job only reads and judges; it enables, admits or activates no disabled row.
Items: J102

## What to decide
ACCEPT or FIX for merging this head into dev. The builder's claims are claims until you tested them. FIX only for a HIGH: money billed or counted wrongly, a person admitted who may not be, data of another school or tenant readable or writable, a write repeated or lost, a migration that changes one already on dev, a removed or weakened refusal or test. MEDIUM and LOW are listed and do not stop the merge.

AC1. Admission on the real guard chain: a holder of the stored grant alone is admitted; no grant, a role label alone, another school, another tenant, a support (impersonated) session and a missing or old step-up are refused. Name the test through the HTTP route for each, or write your own probe and give its last line.
AC2. Every read and write carries its tenant and school predicate; two-person acts refuse the same person, also by a second session.
AC3. A refusal before any write lets the same intent succeed once afterwards; a repeated or racing request leaves one effect.
AC4. For every item above: FINAL yes or no when this head is on dev. Yes means: reached from the menu, no typed identifier, every list filled by a product route, admitted by the stored grant, refused without it. Release admission is not counted. If no: exactly what is missing.
AC5. The questions below, each with its answer and evidence (file:line, or a command and its last line).
AC6. Reds: run the specs of the touched folders you rely on; a red counts only if origin/dev does not have it, by name.

## Questions
The earlier verdict is docs/evidence/cloud-tasks/earlier-verdicts/verifier-final-dev-1-a9a6d453e8.txt (on origin/chore/b86-cloud-briefs-20261222, read with git show). J102 was FINAL no there: issue and revocation relied on the guard's earlier school list.
1. Issue and revocation take the school grant lock, then read the live grant for that school, before the stored answer and before the first write (backend/src/transport/transport-handover-lock.helper.ts). Find a way a grant that ended during the wait still writes, or a stored answer is given without the live read.
2. A refusal before the first write frees the key; an uncertain outcome does not. Check both.
3. One press, a second press and a resend after the second factor give one authority, from the portal form and the revocation dialog.
4. The person holds only the stored grant. No role label, a sibling school, another tenant, a support session, a missing and an old second factor are refused, each also on a repeated request.
5. FR-015.b of features/feature-38: the recipient reference is the value presented at handover and is entered by design; the learner is chosen from the list. FINAL yes or no for J102.

## Limits
No hosted service, never an .env file, a key or a settings file. You may install what the tests need in your own container, a PostgreSQL server too, for the questions about two real sessions. Backend type check with NODE_OPTIONS=--max-old-space-size=8960. Files *.repo-contract.test.ts take -c jest.repo-contract.config.js. Never the whole suite. Never stop to ask.

## Report
The first line of your summary is "VERDICT: ACCEPT" or "VERDICT: FIX". Then HIGH, MEDIUM and LOW findings with file:line, the failing scenario and the smallest repair; AC1 to AC6; items with FINAL yes or no; commands with their last lines; what you could not check.

Your branch `feature/cloud-verify-b0101-j102` holds ONE new file, docs/evidence/cloud-reports/b0101-verify-j102-report.json: verdict (ACCEPT or FIX), head (full), findings (severity, file:line, scenario, repair), answers, items with FINAL yes or no, commands with last lines, not_checked.
