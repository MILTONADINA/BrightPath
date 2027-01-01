# Verdict: Operator release control, trials, suspensions and invitations at the landing head

You are an independent, read-only checker. You wrote none of this code. Branch origin/feature/ready-oprelease-20261231; check out its commit f84ab751d2f24a56686d4a4c751e70e65a03254e detached, in your own container. You change nothing that stays: no commit, no push, no switch of branch. A file changed for a proof is restored exactly, and `git status --porcelain` prints nothing at the end. The state 192eb45455 has already been judged; read merge-receipts of it if the questions name one, and judge ONLY the difference 192eb45455..f84ab751d2, plus whether an older finding is really closed.

Earlier work: the branch itself and the verdict files named below.
PREDECESSOR-ANSWERED: none; this job asks the builder nothing.
LIST-C-AUTHORIZED: none. This job only reads and judges; it enables, admits or activates no disabled row.
Items: J028 J029 J030 J031 J032 J034

## What to decide
ACCEPT or FIX for merging this head into dev. The builder's claims are claims until you tested them. FIX only for a HIGH: money billed or counted wrongly, a person admitted who may not be, data of another school or tenant readable or writable, a write repeated or lost, a migration that changes one already on dev, a removed or weakened refusal or test. MEDIUM and LOW are listed and do not stop the merge.

AC1. Admission on the real guard chain: a holder of the stored grant alone is admitted; no grant, a role label alone, another school, another tenant, a support (impersonated) session and a missing or old step-up are refused. Name the test through the HTTP route for each, or write your own probe and give its last line.
AC2. Every read and write carries its tenant and school predicate; two-person acts refuse the same person, also by a second session.
AC3. A refusal before any write lets the same intent succeed once afterwards; a repeated or racing request leaves one effect.
AC4. For every item above: FINAL yes or no when this head is on dev. Yes means: reached from the menu, no typed identifier, every list filled by a product route, admitted by the stored grant, refused without it. Release admission is not counted. If no: exactly what is missing.
AC5. The questions below, each with its answer and evidence (file:line, or a command and its last line).
AC6. Reds: run the specs of the touched folders you rely on; a red counts only if origin/dev does not have it, by name.

## Questions
1. The earlier verdict is docs/evidence/cloud-tasks/earlier-verdicts/verifier-operator-release-ee0e7c4766.json (on origin/chore/b86-cloud-briefs-20261222, read with git show) (FIX, findings F1 to F5); docs/evidence/cloud-tasks/earlier-verdicts/verifier-operator-release-delta-192eb45455.json (on origin/chore/b86-cloud-briefs-20261222, read with git show) judged a later delta. Say for each of F1 to F5 whether it is closed on this head, with its own probe repeated.
2. The signed roster duty is asked twice: at the door (PlatformOperatorGrantGuard with OperatorWriteDuty, OperatorPickerGuard, InvitationManagementGuard) and again inside the write transaction (requireOperatorAtEffect, withinInviterCeiling with tx). End the grant or the duty between the two for each write: manifest draft, admit, transition, trial start, suspension, lift, invitation revoke and re-issue. Nothing may be stored.
3. Two people: the drafter never admits, neither drafter nor admitter transitions, the operator who suspended never lifts. Try a second session of the same person, and a replay by another person.
4. No role label alone, no tenant-bound person, no support session is admitted on any of the ten new or rebound operations. GET /platform/tenants/:tenantId/subscription left RolesGuard (SkipRoles) and rests on PlatformOperatorGrantGuard plus the saas.suspend duty: is anything wider than before?
5. DECIDE, do not assume: INV-AUTHZ-350 is red on this head for the routes below, because no review has covered them in PLATFORM_ROUTES_OUTSIDE_ROLES_GUARD (backend/src/auth/platform-routes-outside-roles-guard.spec-helper.ts). The author added no entry. If you accept them, say so per route; each would be listed as { guard: PlatformOperatorGrantGuard } citing your receipt, ledger BM-163. GET /platform/tenant-choices; GET /platform/tenants/:tenantId/subscription; GET and POST /platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions; POST the same with /:suspensionId/lift; GET /platform/tenants/:tenantId/trial-offers; POST /platform/tenants/:tenantId/trials; GET /platform/tenants/:tenantId/administrator-invitations; POST the same with /:id/revoke and /:id/reissue. The same question for the pin of routes where RolesGuard checks no role (the subscription read).
6. The tenant picker now reads one page and searches names on the server (100 characters, bounded). Does any answer show more than id, name and domain? Does the invitation list ever show an address, a token or a link?
7. J030 and J031: with no release and with no installed roster the screen says so honestly and is not an error page. UnavailableReleaseAncestryFacts stays bound; nothing is signed or activated.
8. The items from the menu, by people with only a live stored operator grant and the duty: J028 draft and admit, J029 transition, J030 and J031 reads, J032 trial start from approved terms, J034 suspend, list, lift by a second operator, and the invitation list with revoke and re-issue. FINAL yes or no for each. Known and not this lane's: the Dart projection is regenerated once later (BM-341).

## Limits
No hosted service, never an .env file, a key or a settings file. You may install what the tests need in your own container, a PostgreSQL server too, for the questions about two real sessions. Backend type check with NODE_OPTIONS=--max-old-space-size=8960. Files *.repo-contract.test.ts take -c jest.repo-contract.config.js. Never the whole suite. Never stop to ask.

## Report
The first line of your summary is "VERDICT: ACCEPT" or "VERDICT: FIX". Then HIGH, MEDIUM and LOW findings with file:line, the failing scenario and the smallest repair; AC1 to AC6; items with FINAL yes or no; commands with their last lines; what you could not check.

Your branch `feature/cloud-verify-b0101-oprelease` holds ONE new file, docs/evidence/cloud-reports/b0101-verify-oprelease-report.json: verdict (ACCEPT or FIX), head (full), findings (severity, file:line, scenario, repair), answers, items with FINAL yes or no, commands with last lines, not_checked.
