# Verdict: School retention rule and kept reports

You are an independent, read-only checker. You wrote none of this code. Branch origin/feature/ready-j203-20261231; check out its commit f73887f668a41781778db67485db83ee668edc8d detached, in your own container. You change nothing that stays: no commit, no push, no switch of branch. A file changed for a proof is restored exactly, and `git status --porcelain` prints nothing at the end. Judge the whole difference origin/dev...f73887f668 (three dots: what the branch adds to dev).

Earlier work: the branch itself and the verdict files named below.
PREDECESSOR-ANSWERED: none; this job asks the builder nothing.
LIST-C-AUTHORIZED: none. This job only reads and judges; it enables, admits or activates no disabled row.
Items: J203

## What to decide
ACCEPT or FIX for merging this head into dev. The builder's claims are claims until you tested them. FIX only for a HIGH: money billed or counted wrongly, a person admitted who may not be, data of another school or tenant readable or writable, a write repeated or lost, a migration that changes one already on dev, a removed or weakened refusal or test. MEDIUM and LOW are listed and do not stop the merge.

AC1. Admission on the real guard chain: a holder of the stored grant alone is admitted; no grant, a role label alone, another school, another tenant, a support (impersonated) session and a missing or old step-up are refused. Name the test through the HTTP route for each, or write your own probe and give its last line.
AC2. Every read and write carries its tenant and school predicate; two-person acts refuse the same person, also by a second session.
AC3. A refusal before any write lets the same intent succeed once afterwards; a repeated or racing request leaves one effect.
AC4. For every item above: FINAL yes or no when this head is on dev. Yes means: reached from the menu, no typed identifier, every list filled by a product route, admitted by the stored grant, refused without it. Release admission is not counted. If no: exactly what is missing.
AC5. The questions below, each with its answer and evidence (file:line, or a command and its last line).
AC6. Reds: run the specs of the touched folders you rely on; a red counts only if origin/dev does not have it, by name.

## Questions
There is no earlier verdict on the retention rule or on keeping a report; the two reads of J203 are on dev already.
1. Drafting, publishing and ending a school's retention rule, and keeping a report: the person holds only the stored grants, no role label. The grants are read again after the school grant lock in the transaction that writes (lockStillHolding, backend/src/sync/retention-rule.helper.ts). Find a way a grant that ended during the wait still writes.
2. One person drafts, a different person publishes with a fresh second factor. Can one person do both, by a resend, a second session or a support session?
3. The school is the one the session acts in, and only when the capability is held there. Can a person act on, read or learn of another school's rule or another person's kept report?
4. An intent sent again answers what it stored, after the same live read; with other content it is refused; a refusal before the first write frees the key (beforeWrite). Check it with and without the Idempotency-Key header.
5. The table: one live rule for a school, draft to live to ended only, no rewrite, direct access denied. Does migration 20261230031400 hold on a database that already has kept reports?
6. Expiry is set from the live rule at the moment of keeping and never later. Ending a rule stops new keeps and changes no kept report.
7. Both screens are reached from the account menu by a person with only the stored grants; a drafter without the publish grant sees the draft; results and refusals are told apart. FINAL yes or no for J203.

## Limits
No hosted service, never an .env file, a key or a settings file. You may install what the tests need in your own container, a PostgreSQL server too, for the questions about two real sessions. Backend type check with NODE_OPTIONS=--max-old-space-size=8960. Files *.repo-contract.test.ts take -c jest.repo-contract.config.js. Never the whole suite. Never stop to ask.

## Report
The first line of your summary is "VERDICT: ACCEPT" or "VERDICT: FIX". Then HIGH, MEDIUM and LOW findings with file:line, the failing scenario and the smallest repair; AC1 to AC6; items with FINAL yes or no; commands with their last lines; what you could not check.

Your branch `feature/cloud-verify-b0101-j203` holds ONE new file, docs/evidence/cloud-reports/b0101-verify-j203-report.json: verdict (ACCEPT or FIX), head (full), findings (severity, file:line, scenario, repair), answers, items with FINAL yes or no, commands with last lines, not_checked.
