VERDICT: FIX — adding `compromised` to the one access-ending list is correct, fail-closed and document-determined, but the new "one list" check misses a reordered copy and an existing copy in its own scope, so INV-AUTHZ-195 is not enforced as written.

Branch `feature/b80-cloud5-account-status-20261218` (tip c19ed5833), base dc0ed25016 (ancestor: yes), one commit, 9 files (+258/-15).
Verifier: independent cloud V run, 2026-12-18. I did not change any product, test, gate or spec file.

## What the branch claims, and what I found
- No status edge is built: `ALLOWED_STATUS_EDGES` (`backend/src/identity/identity-account-status.rules.ts:23`) is untouched and empty, and no file under `backend/src/identity` changed. The decision record (`docs/evidence/decision-proposal-account-status-20261218.md`) says "0 of 30 edges" are determined. I agree.
- Status effects: I checked the quotes at BASE. BLUEPRINT.md:809-811 ("Logout, compromise, ... deny new NestJS-authorized work and capability issuance/renewal at the next protected boundary") and :1092-1094 ("compromise, ... account suspension ... revoke or invalidate ... sessions") do decide that suspended and compromised end access. feature-21 :58/:63/:138/:501/:552/:563/:574, OWNER-IDENTITY-001:39-42, PRODUCT_SPEC:211/:241/:902, RBAC:28/:53-57 and P3 matrix:144-146 are quoted accurately. pending/restricted/closed are correctly left OPEN, and `closed` is not added. That is right: no document says what it blocks.
- Row credit: no register cell or test title gains credit. US-21.5/FR-016 and US-21.7/FR-013 stay NOT_PROVEN. Nothing is credited beyond its proof.
- Refresh: BFF refresh (`bff-session-lifecycle.helper.ts:227`) calls `strategy.validateProviderAccessToken` -> `validate`, which reads `DISABLED_PROFILE_STATUSES` (`supabase.strategy.ts:222-224`). So a compromised account cannot renew a session either. No regression from BASE, and no security hole: the list only grows.

## Findings
1. `backend/src/auth/account-access-status.INV-AUTHZ-195.spec.ts:26`. Severity: should-fix. The copy detector `/'suspended',\s*'(?:compromised|archived)'/` matches only one literal order. A path that keeps its own reordered list without `compromised` passes every test (my mutation M3 below: EXIT 0, 13/13). That is exactly the failure INV-AUTHZ-195 "Falsified by" names. The check should instead find every literal array or Set that holds a status from the list (for example, any `'suspended'` or `'archived'` string literal next to `'locked'`/`'disabled'`) under the three roots, other than the canonical file.
2. `backend/src/auth-ceremonies/authorization-snapshot.service.ts:18-23`. Severity: should-fix (no functional hole). `REVOKED_STATUSES = new Set(['suspended','locked','revoked','disabled'])` is an access-ending status list under `auth-ceremonies`, which INV-AUTHZ-195's Applies-to names, and it is its own copy without `compromised`/`archived`. It reads `public_users.status`, not `profiles.status`, and `snapshotUserFromRow` already denies any non-`active` user, so a compromised account is still refused. Still, the clause's Normative ("every path that ends access on a profile status MUST read that one list") and the spec's claim that no such copy exists are not true of the branch. Either narrow the clause's Applies-to to profile-status paths and name this public_users list as separate, or make it read the canonical list.
3. `account-access-status.INV-AUTHZ-195.spec.ts:37`. Severity: note. The title says "the list only names vocabulary or legacy states", but the test asserts only `not.toContain('active')` and frozenness. Nothing pins the legacy members (`archived`, `disabled`).
4. Passkey sign-in and registration and the impersonation paths have no behavioural test with `status: 'compromised'`. Only the strategy and RolesGuard do (`fr-014-snapshot-across-guards.spec.ts`, new test). Severity: note. Finding 1 is the only thing that guards those spreads.
5. The brief's `npm ci --workspaces=false` fails at BASE ("`npm ci` can only install packages when your package.json and package-lock.json ... are in sync ... Missing: chokidar@4.0.3"). Severity: note (environment; not this branch: package files unchanged in range). I installed with `npm install --package-lock=false --ignore-scripts`.
6. The backend typecheck with the brief's `--max-old-space-size=6656` died with a JavaScript heap OOM (EXIT 134) on this 15 GB host, twice. Severity: note (environment). It passed with 12288 MB.

## Commands (run in a worktree at the branch tip)
- `npx jest src/auth/account-access-status.INV-AUTHZ-195.spec.ts src/auth/fr-014-snapshot-across-guards.spec.ts` -> EXIT 0, `Tests: 13 passed, 13 total`
- I ran every backend spec that names a changed file (50 suites: grep for account-access-status|impersonation-authority.helper|passkey-*.helper|request-authorization-snapshot.helper|supabase.strategy) -> EXIT 0, `Tests: 771 passed, 771 total`
- `NODE_OPTIONS=--max-old-space-size=12288 tsc --noEmit -p tsconfig.json` -> EXIT 0 (no output)
- `npx eslint <7 changed backend files>` -> EXIT 0
- `node scripts/check-spec-traceability.mjs` -> EXIT 0, `PASS` (527 clauses, 0 UNENFORCED)
- `bash -n scripts/ci-local-gates.sh` -> EXIT 0. The branch does not touch gates, floors, baselines or suppressions.
- Not run: the pglite/repo-contract runners that name changed files (`scripts/sec039-support-elevation.pglite.cjs`, `release-auth-p2-gap2-admin-leaf.repo-contract.test.ts`, `control-plane-prerequisites.repo-contract.test.ts`) and `deploy/selfhost/tests/provider-session-logout.test.mjs`. They need the Docker/Postgres battery, which is not available here.

## Mutation proofs (I restored each file by copying the saved copy back; the final run was green: EXIT 0, 13/13)
- M1: I deleted `'compromised',` from `account-access-status.ts` -> EXIT 1, `Tests: 2 failed, 11 passed`.
- M2: I replaced the spread in `passkey-registration.helper.ts` with the literal `['locked', 'suspended', 'archived', 'disabled']` -> EXIT 1, `1 failed`.
- M3: I used the same literal reordered, `['locked', 'archived', 'suspended', 'disabled']` (still without compromised) -> EXIT 0, `13 passed`. The check survived the mutation (finding 1).

## Collisions
INV-AUTHZ-195 is within the B3 reservation (195-198). It appears on no other `origin/feature/b80-*` branch and not on `origin/feature/first-school-integration-20261215`. The branch adds no gate number.

## Process note
The V brief says DELIVER holds exactly one new file. RULES.md (2026-12-18 addendum) also asks for `docs/evidence/cloud-reports/<branch>.md`. I followed the V brief: this verdict is the report.
