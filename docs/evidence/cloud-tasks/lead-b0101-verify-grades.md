# Verdict: Grade decision, publication and published versions

You are an independent, read-only checker. You wrote none of this code. Branch origin/feature/ready-grades-20261231; check out its commit 75770f44464009eb5c0b3d96342caac9c04e5c67 detached, in your own container. You change nothing that stays: no commit, no push, no switch of branch. A file changed for a proof is restored exactly, and `git status --porcelain` prints nothing at the end. Judge the whole difference origin/dev...75770f4446 (three dots: what the branch adds to dev).

Earlier work: the branch itself and the verdict files named below.
PREDECESSOR-ANSWERED: none; this job asks the builder nothing.
LIST-C-AUTHORIZED: none. This job only reads and judges; it enables, admits or activates no disabled row.
Items: J006 J051 J052

## What to decide
ACCEPT or FIX for merging this head into dev. The builder's claims are claims until you tested them. FIX only for a HIGH: money billed or counted wrongly, a person admitted who may not be, data of another school or tenant readable or writable, a write repeated or lost, a migration that changes one already on dev, a removed or weakened refusal or test. MEDIUM and LOW are listed and do not stop the merge.

AC1. Admission on the real guard chain: a holder of the stored grant alone is admitted; no grant, a role label alone, another school, another tenant, a support (impersonated) session and a missing or old step-up are refused. Name the test through the HTTP route for each, or write your own probe and give its last line.
AC2. Every read and write carries its tenant and school predicate; two-person acts refuse the same person, also by a second session.
AC3. A refusal before any write lets the same intent succeed once afterwards; a repeated or racing request leaves one effect.
AC4. For every item above: FINAL yes or no when this head is on dev. Yes means: reached from the menu, no typed identifier, every list filled by a product route, admitted by the stored grant, refused without it. Release admission is not counted. If no: exactly what is missing.
AC5. The questions below, each with its answer and evidence (file:line, or a command and its last line).
AC6. Reds: run the specs of the touched folders you rely on; a red counts only if origin/dev does not have it, by name.

## Questions
Earlier verdicts of this piece are named in /Users/milton/Library/Application Support/BrightPath/tools/workers/tasks/codex-grades-finish-1231.md; read them first and say for each HIGH and MEDIUM whether it is closed.
1. J006 (grade decision), J051 (grade publication) and J052 (the published version and its withdrawal): the whole journey from the menu by people with only stored grants, nothing typed that is an id.
2. backend/src/academic-publication/academic-publication-intent.helper.ts runs its effects at ReadCommitted under the school lock; it was Serializable. Is there an effect of this feature or of another caller of runAcademicIntentOnce that depended on the stronger level, for example two publications of one grade, a correction beside a publication, or writers that do not take the school lock?
3. backend/src/auth/mfa-policy.guard.ts answers a step-up refusal for the grade, policy and assessments?publication routes. Does any other route change its answer, and can the query parameter on /assessments change what an ordinary reader may see or do?
4. backend/src/assessments/assessments-list-read.guard.ts: the new publication view. Who gets in, which schools are in the answer, with one value, two values and an array as parameter?
5. A refusal that recorded a conflict (grade_conflicts) is an effect: does the key stay used there, and is it released for a true refusal before any write?
6. Second factor: required only for the school_administrator grant. Is that what feature 01 and 30 ask, and can another grant of the same person be used to get past it?
7. FINAL yes or no for each of J006, J051, J052.

## Limits
No hosted service, never an .env file, a key or a settings file. You may install what the tests need in your own container, a PostgreSQL server too, for the questions about two real sessions. Backend type check with NODE_OPTIONS=--max-old-space-size=8960. Files *.repo-contract.test.ts take -c jest.repo-contract.config.js. Never the whole suite. Never stop to ask.

## Report
The first line of your summary is "VERDICT: ACCEPT" or "VERDICT: FIX". Then HIGH, MEDIUM and LOW findings with file:line, the failing scenario and the smallest repair; AC1 to AC6; items with FINAL yes or no; commands with their last lines; what you could not check.

Your branch `feature/cloud-verify-b0101-grades` holds ONE new file, docs/evidence/cloud-reports/b0101-verify-grades-report.json: verdict (ACCEPT or FIX), head (full), findings (severity, file:line, scenario, repair), answers, items with FINAL yes or no, commands with last lines, not_checked.
