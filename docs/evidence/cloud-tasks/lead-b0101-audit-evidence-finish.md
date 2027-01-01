# b0101 audit-evidence-finish: Audit evidence: who may read it, its menu entry, and the canary sources (P6-46 P6-53)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101.
> Deliver ONE new branch `feature/cloud-b0101-audit-evidence-finish`. Report `docs/evidence/cloud-reports/b0101-audit-evidence-finish-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

## The task
Older attempts: `origin/feature/cloud-b1229-b3-audit-export-download` and `origin/feature/cloud-b1229-b3-start-now-items`. Carry what fits by hand; do NOT merge them.
1. P6-46: `backend/src/audit/audit.module.ts:123-125` binds `deniedByDefaultSecurityAuditCapabilities`: bind a source that reads the stored grants of the person's school (or the live operator grant for the platform trail). The signer and the write-once mirror (`:115-122`) stay refusing until the owner gives a key and an account: do not replace them with a stand-in; the screen says in plain words that checkpoints are not signed yet.
2. `/admin/security/audit-evidence` exists (`apps/portal/src/routes/admin.routes.tsx:182`) and has no menu entry: add it, bound to the operations it calls.
3. P6-53: `scripts/secret-canary-scan.mjs:58` takes the secret names from 3 example files; the older branch takes 9 sources. Bring the 9 with their tests. Never read a real .env file; names only.
4. `backend/src/common/security-content/response-policy-evidence.service.ts:40-50` has no caller: give it the one the specification names (a recorded capture of the response headers on a local run), with its command and test. Edit no workflow, no gate and no baseline.
AC1: one HTTP journey over the real guard chain from an empty school to the finished act, by people who hold only the stored grant. AC2: for each write, a refusal test for: a role label only, another school's grant, another tenant, a missing second factor, a grant ended while waiting for the lock, the author approving their own, the same intent from another person. AC3: a repeated request with the same key gets the stored answer from the response envelope (`storedAnswer`, or read `data` from it) and only after the same live read. AC4: a portal test that the person who holds only the grant reaches the page from the menu and completes the act, and a person without it sees no entry.
Look first: `git grep` the tables, routes and screens named here on the base. What exists is used, never built a second time. If the whole item is already there, report DONE with file:line and build nothing.
Backend and portal type checks and lint are clean. No assertion is weakened, no list that may only shrink grows, no applicability cell is set to APPLIES.
Commit and push after every finished point, so that a stop loses nothing.
