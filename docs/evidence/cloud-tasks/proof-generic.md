# proof-generic: one real-route test that lets an item be entered (cloud form of the CTO's proof builder brief, 2026-12-29)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Every per-item proof brief names the item, its audit row and the delivery branch, and points here. Base `dev` (current `origin/dev`); push only the
> delivery branch; open no pull request; merge nothing. Call no MCP tool.

WHAT YOU BUILD: a PROOF, test-only: ONE new test file for your item that an independent auditor will accept under the six-point bar:
1. the test goes through the REAL route (HTTP against the real application or the item's real module graph, the way the model test below builds it);
2. NO guard is overridden or stubbed: not SupabaseGuard, not RolesGuard, none; the caller is admitted by a STORED holder on the real guard chain;
3. the capability ids come from the real GET /me/capabilities answer (staging adapter), never typed by hand;
4. the admitting grant is WRITTEN BY THE PRODUCT'S OWN CHAIN: operator bootstrap (the CLI's --principal is its install-time input), administrator invitation, acceptance, and, where the role needs it, the school administrator's own grant or nomination flow through its real routes. `seedGrant`, a direct insert of a grant row, or a role label is exactly what the auditor refuses;
5. the way in exists (the audit row says whether the menu or screen entry is there: if it says no, report it, do not build it);
6. no hand-typed id anywhere on the path: every id is taken from a previous real answer.
Cases: the item's routes answer 200 with the stored data for the admitted person; one refusal: a signed-in person WITHOUT the grant is refused with the typed error.

MODEL (on dev): backend/src/auth/web-ceremonies/bff-ceremony-routes.p1-item-2.repo-contract.test.ts, and the invitation chain proof it builds on (`git grep -l "invitation" backend/src --and -e "repo-contract" | head`). Copy its way of signing in and of obtaining the session, not its routes.

IF THE CHAIN CANNOT WRITE THE GRANT YOUR ITEM NEEDS on today's dev (for instance the role is granted only through staff admission, which is not on dev yet): STOP and send "BLOCKED proof <item>: needs <what, which piece>". Do not seed it.
IF THE TEST SHOWS A PRODUCT DEFECT (a route refuses the rightful holder, or admits the person without the grant): STOP and send "DEFECT proof <item>: <route> <what>". Do not change product code.

In the cloud, "send" means: the BLOCKED or DEFECT line, word for word as above, is your final message and the `verdict` of your report.

RULES OF FORM: PGlite or the in-memory harness only (no PostgreSQL server); the application's own pipe (BrightPathValidationPipe); no direct read of DATABASE_URL, ENCRYPTION_KEY or any secret environment variable in the test file (the fr-020 scan covers tests); no `as any` / `as unknown as`; title each case with its requirement id as the row-proof convention in the repo does (see the model).
RUNS before your line: the new test green three times in a row; the whole unit and repo-contract jest of the folder you put it in; backend tsc; sections 36, 43, 44; `git diff --stat origin/dev` shows test files and your report only.
Report `docs/evidence/cloud-reports/b1229-proof-<item>-report.json`: verdict, head, test file, cases, how the grant was written, runs. No attribution lines in commits.
Your final message is one line: "FOR VERDICT proof <item> <full head>: <test file>; cases; how the grant was written; runs", or the BLOCKED or DEFECT line.

MODEL OF A PASSING PROOF (main, 12-29 21:23; merged, passes all six points): `backend/src/academic-publication/academic-publication-policy.p1-58.repo-contract.test.ts` (branch `feature/proof-p1-58-publication-policy-20261229`, on dev since 21:21). Read it first: `git show origin/dev:<that path>` (or the same path on that branch).
