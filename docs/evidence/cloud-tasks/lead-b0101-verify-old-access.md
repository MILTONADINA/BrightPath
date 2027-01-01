# Verdict: Guardian access to learning material and accommodation decisions

You are an independent, read-only checker. You wrote none of this code. Branch origin/feature/ready-old-access-20261231; check out its commit 150193620fd974c044da1697b41074718365c132 detached, in your own container. You change nothing that stays: no commit, no push, no switch of branch. A file changed for a proof is restored exactly, and `git status --porcelain` prints nothing at the end. Judge the whole difference origin/dev...150193620f (three dots: what the branch adds to dev).

Earlier work: the branch itself and the verdict files named below.
PREDECESSOR-ANSWERED: none; this job asks the builder nothing.
LIST-C-AUTHORIZED: none. This job only reads and judges; it enables, admits or activates no disabled row.
Items: J145 J146

## What to decide
ACCEPT or FIX for merging this head into dev. The builder's claims are claims until you tested them. FIX only for a HIGH: money billed or counted wrongly, a person admitted who may not be, data of another school or tenant readable or writable, a write repeated or lost, a migration that changes one already on dev, a removed or weakened refusal or test. MEDIUM and LOW are listed and do not stop the merge.

AC1. Admission on the real guard chain: a holder of the stored grant alone is admitted; no grant, a role label alone, another school, another tenant, a support (impersonated) session and a missing or old step-up are refused. Name the test through the HTTP route for each, or write your own probe and give its last line.
AC2. Every read and write carries its tenant and school predicate; two-person acts refuse the same person, also by a second session.
AC3. A refusal before any write lets the same intent succeed once afterwards; a repeated or racing request leaves one effect.
AC4. For every item above: FINAL yes or no when this head is on dev. Yes means: reached from the menu, no typed identifier, every list filled by a product route, admitted by the stored grant, refused without it. Release admission is not counted. If no: exactly what is missing.
AC5. The questions below, each with its answer and evidence (file:line, or a command and its last line).
AC6. Reds: run the specs of the touched folders you rely on; a red counts only if origin/dev does not have it, by name.

## Questions
There is no earlier verdict on this head; the code comes from an old lane (199bad164c) and was moved onto dev and finished.
1. J145 (guardian access to learning material) and J146 (accommodation decisions): the whole journey, policy, decision, withdrawal and history, by two people who hold only the stored nomination, from the menu, with nothing typed that is an id, starting from a school without any record.
2. What a guardian reads: a dispute, a custody restriction, a withdrawn or expired decision, a newer policy, a new publication version, another learner's grant. Each ends the read at once, in lists, detail and content. Can a summary grant ever give full content, also for a person who is both guardian and staff?
3. backend/src/lms/access-grants/access-guard.ts asks for no second factor, although accommodation records are protected data. How do dev's other named-approver families of the same weight handle it (names, files)? Is the missing factor a HIGH by the same rule?
4. The interceptor's stored answer (same key): the guard runs before it, without the school lock. Withdraw the nomination between guard and lookup, for draft and publication. Another acting school with the same key?
5. access-decisions.service.ts publish(): the LEFT JOIN takes one row of several (pub.draft_id = d.id OR pub.intent_id = key) with LIMIT 1. Can a draft that is published, together with a key used for another draft, give a wrong answer or a second effect?
6. Is there an audit entry of each act that the school's audit reader finds, without the protected text? If not, does the requirement ask for one?
7. lms-accommodation-partition.helper.ts now refuses partitions without a decision. Which existing caller on dev loses something it could do before, and is that what feature 66 and 71 ask?
8. The four tables: tenant and school on each row, no direct access, append-only, and the JSON payload holds free text only.
9. Nothing is admitted in a release runtime. FINAL yes or no for each of J145 and J146.
10. Registration entries: judge exactly these and say safe or not safe for each: the decider LmsAccessGuard in G3.3.catalogue-scope-census.spec-helper.ts (added by the orchestrator); the kind LMS_ACCESS in G3.3.first-half-operations.spec.ts; the rows lms.access.* in separation-of-duty.census.spec.ts.

## Limits
No hosted service, never an .env file, a key or a settings file. You may install what the tests need in your own container, a PostgreSQL server too, for the questions about two real sessions. Backend type check with NODE_OPTIONS=--max-old-space-size=8960. Files *.repo-contract.test.ts take -c jest.repo-contract.config.js. Never the whole suite. Never stop to ask.

## Report
The first line of your summary is "VERDICT: ACCEPT" or "VERDICT: FIX". Then HIGH, MEDIUM and LOW findings with file:line, the failing scenario and the smallest repair; AC1 to AC6; items with FINAL yes or no; commands with their last lines; what you could not check.

Your branch `feature/cloud-verify-b0101-old-access` holds ONE new file, docs/evidence/cloud-reports/b0101-verify-old-access-report.json: verdict (ACCEPT or FIX), head (full), findings (severity, file:line, scenario, repair), answers, items with FINAL yes or no, commands with last lines, not_checked.
