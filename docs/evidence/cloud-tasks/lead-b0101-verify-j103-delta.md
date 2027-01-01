# Verdict: J103: faculties, departments, courses and their publication by stored duties

You are an independent, read-only checker. You wrote none of this code. Branch origin/feature/ready-j103-delta-0101; check out its commit bac091bdaa70e96f84d4125f64a5bbafdff6b5e5 detached, in your own container. You change nothing that stays: no commit, no push, no switch of branch. A file changed for a proof is restored exactly, and `git status --porcelain` prints nothing at the end. This is the SECOND check: judge the difference 4468a193e7..bac091bdaa and whether each earlier finding is closed; look further only where the change reaches.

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
The earlier verdict is docs/evidence/cloud-tasks/earlier-verdicts/verifier-j103-4468a193e7-FIX.txt (on origin/chore/b86-cloud-briefs-20261222, read with git show).
1. Is each HIGH and MEDIUM of it closed? Look at the difference 4468a193e7..HEAD without what dev brought.
2. Department deletion (backend/src/university/university-department-delete.helper.ts) left deleteParentWithLockedGuard for a transaction lock plus lockDepartmentSchool. Can a programme, course, course version or programme draft still be created by any writer between the counts and the deletion, and would it be erased by a cascade? Name the writers that do not take the structure lock.
3. academic_programme_drafts is counted with the tenant, the other children are not. Can a draft of a drifted tenant be lost?
4. backend/src/institution-rules and tvet-certification-decision.service.ts changed too: does every caller that could act before still can, with its stored grant?
5. FINAL yes or no for J103.

## Limits
No hosted service, never an .env file, a key or a settings file. You may install what the tests need in your own container. Backend type check with NODE_OPTIONS=--max-old-space-size=8960. Files *.repo-contract.test.ts take -c jest.repo-contract.config.js. Never the whole suite; never start jest from `node -e`. Never stop to ask.

## Report
`docs/evidence/cloud-reports/b0101-verify-j103-delta-report.json` on your own branch: verdict ACCEPT or FIX (one word), head judged (full), findings (severity, file:line, failing scenario, smallest repair), AC1 to AC6, answers to the questions, items with FINAL yes or no and what is missing, commands with their last lines, what you could not check.
