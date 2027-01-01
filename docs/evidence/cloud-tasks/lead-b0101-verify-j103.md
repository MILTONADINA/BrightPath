# Verdict: J103: faculties, departments, courses and their publication by stored duties

You are an independent, read-only checker. You wrote none of this code. Branch origin/feature/ready-j103-20261231; check out its commit 4468a193e703f197a2d5b84edcba8bd3dcc8d803 detached, in your own container. You change nothing that stays: no commit, no push, no switch of branch. A file changed for a proof is restored exactly, and `git status --porcelain` prints nothing at the end. Judge the whole difference origin/dev...4468a193e7 (three dots: what the branch adds to dev).

Earlier work: the branch itself and the verdict files named below.
PREDECESSOR-ANSWERED: none; this job asks the builder nothing.
LIST-C-AUTHORIZED: none. This job only reads and judges; it enables, admits or activates no disabled row.
Items: J103

## What to decide
ACCEPT or FIX for merging this head into dev. The builder's claims are claims until you tested them. FIX only for a HIGH: money billed or counted wrongly, a person admitted who may not be, data of another school or tenant readable or writable, a write repeated or lost, a migration that changes one already on dev, a removed or weakened refusal or test. MEDIUM and LOW are listed and do not stop the merge.

AC1. Admission on the real guard chain: a holder of the stored grant alone is admitted; no grant, a role label alone, another school, another tenant, a support (impersonated) session and a missing or old step-up are refused. Name the test through the HTTP route for each, or write your own probe and give its last line.
AC2. Every read and write carries its tenant and school predicate; two-person acts refuse the same person, also by a second session.
AC3. A refusal before any write lets the same intent succeed once afterwards; a repeated or racing request leaves one effect.
AC4. For every item above: FINAL yes or no when this head is on dev. Yes means: reached from the menu, no typed identifier, every list filled by a product route, admitted by the stored grant, refused without it. Release admission is not counted. If no: exactly what is missing.
AC5. The questions below, each with its answer and evidence (file:line, or a command and its last line).
AC6. Reds: run the specs of the touched folders you rely on; a red counts only if origin/dev does not have it, by name.

## Questions
1. The earlier verdict is docs/evidence/cloud-tasks/earlier-verdicts/verifier-j103-d86c013f13-FIX.txt (on origin/chore/b86-cloud-briefs-20261222, read with git show) (FIX, five HIGH, programme authoring incomplete). Close or reopen each finding by name with its own probe; the finishing commit is cb549e864f, the landing head only renumbers and regenerates.
2. HIGH 1 and 4, replay: other content under the same request id is refused on every faculty, department and course write; a stored answer is given only while its record is still in a school the caller holds (move the department to a sibling school, then repeat the old request).
3. HIGH 2 and 5, races: every structure write takes one tenant lock and reads the live duty again behind it. End the grant, or move the faculty, while the request waits: no row, no audit, and the request id is free again. Publication of a course version after the publisher's grant ended is refused.
4. HIGH 3: no rename or move answer names a dean, a chair or another person of a sibling school.
5. Deletion of a faculty stays with the administrator; deletion of a department with a chair, a programme or a course is refused without an effect and frees the request id.
6. The institution rules are read through stored grants: a holder of the curriculum grant can draft a programme on a department created here. Judge the binding for every caller it changed, not only for this screen.
7. Course page: each change is sent with one request id, and a double press sends once. No typed identifier, menu entry for a person with only the stored grant.
8. PGlite has one connection; say what is not proven about two real sessions. FINAL yes or no for J103.

## Limits
No hosted service, never an .env file, a key or a settings file. You may install what the tests need in your own container, a PostgreSQL server too, for the questions about two real sessions. Backend type check with NODE_OPTIONS=--max-old-space-size=8960. Files *.repo-contract.test.ts take -c jest.repo-contract.config.js. Never the whole suite. Never stop to ask.

## Report
The first line of your summary is "VERDICT: ACCEPT" or "VERDICT: FIX". Then HIGH, MEDIUM and LOW findings with file:line, the failing scenario and the smallest repair; AC1 to AC6; items with FINAL yes or no; commands with their last lines; what you could not check.

Your branch `feature/cloud-verify-b0101-j103` holds ONE new file, docs/evidence/cloud-reports/b0101-verify-j103-report.json: verdict (ACCEPT or FIX), head (full), findings (severity, file:line, scenario, repair), answers, items with FINAL yes or no, commands with last lines, not_checked.
