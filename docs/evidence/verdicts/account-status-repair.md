VERDICT: ACCEPT — all four findings of the account-status FIX verdict are repaired (finding 4 only for passkey sign-in), with no regression and no new security hole; one enforcement gap of a narrower shape remains as a note.

Branch `feature/b80-cloud7-repair-account-status-20261218` at afedf3b56. Independent verifier, cloud V run, 2026-12-18. I changed no product, test, gate or spec file.
Base: the task names BASE=3cb2ce2e9d, but it is NOT an ancestor of this branch (`git merge-base --is-ancestor` exit 1; merge-base c3de3d9e8). The branch descends from dc0ed2501, the base the old verdict used. I reviewed `dc0ed2501..afedf3b56` (2 commits, 12 files, +424/-17), and the repair commit alone `c19ed5833..afedf3b56` (5 files, +173/-9). The branch lacks the 7 commits in `dc0ed2501..3cb2ce2e9` (deploy/selfhost, scripts); it touches none of those files.

## Old findings (docs/evidence/verdicts/account-status.md on origin feature/b80-cloud3-verdict-account-status-20261217)
1. Copy detector missed a reordered copy: REPAIRED. `account-access-status.INV-AUTHZ-195.spec.ts:41-62` now walks the TypeScript AST and flags any array literal (bare or inside `new Set(...)`) that names a list member plus another access-ending state, or any member other than `suspended`; order, quoting and container no longer matter. The old surviving mutant (reordered literal in `passkey-registration.helper.ts`) now fails (M1 below). A self-test pins five copies and five allowed shapes (`:109-129`).
2. `authorization-snapshot.service.ts` kept its own `REVOKED_STATUSES` copy: REPAIRED. `:23-27` is now `['locked','revoked', ...DISABLED_PROFILE_STATUSES]`; the clause's Applies-to names this `public_users` path and allows `revoked` beside `locked`. A new test calls `snapshotRevokedFromRow` for every list member (`:94-99`). Behaviour only widens (adds `compromised`, `archived`); `snapshotUserFromRow` already denied every non-active row.
3. Legacy members unpinned: REPAIRED. `:78-83` asserts the list equals exactly `suspended, compromised, archived, disabled` and that the legacy pair is outside the feature-21 vocabulary (M3).
4. No compromised behavioural test for passkey/impersonation: PARTLY repaired. `passkey-authentication.helper.spec.ts:178` proves a compromised profile never binds to a sign-in ceremony. Passkey registration and impersonation still have no compromised behavioural test (see finding A).
5/6. Environment notes (npm ci lock drift, tsc heap): not branch defects. I installed with `CI=true pnpm install --frozen-lockfile --prefer-offline` (EXIT 0) and ran tsc at 12288 MB.

## New findings
A. note: `backend/src/auth/passkey-registration.helper.ts:56`. The detector inspects only array literals, as the narrowed Falsified-by now says ("literal array or Set copy"). A path that ends access with a comparison chain instead, e.g. `(profile.status === 'suspended' || profile.status === 'locked')`, drops `compromised` and every test stays green (M4: EXIT 0, 32/32), although the Normative still says every path MUST read the one list. Today no path does this (grep of `'suspended'|'compromised'` under the three roots shows only the canonical list, the vocabulary, tenant-status lists and one transition rule). A behavioural compromised test for registration and impersonation target refusal would close it independently of code shape.
B. note: the detector deliberately ignores a single-member `['suspended']` list (tenant lifecycle lists also name it), so a copy reduced to that one member would pass. Documented in the helper's comment; acceptable.
C. note: the repair also adds `docs/evidence/cloud-reports/b80-cloud7-repair-account-status-20261218.md` (report only).

## Commands (worktree at afedf3b56, backend/)
- `npx jest src/auth/account-access-status.INV-AUTHZ-195.spec.ts src/auth/fr-014-snapshot-across-guards.spec.ts src/auth/passkey-authentication.helper.spec.ts` -> EXIT 0, `Tests: 25 passed, 25 total`
- Every backend spec naming a changed file (56 suites: grep -E account-access-status|impersonation-authority.helper|passkey-(authentication|registration).helper|request-authorization-snapshot.helper|supabase.strategy|authorization-snapshot.service) -> EXIT 0, `Tests: 886 passed, 886 total`
- `NODE_OPTIONS=--max-old-space-size=12288 ./node_modules/.bin/tsc --noEmit -p tsconfig.json` -> EXIT 0 (no output)
- `npx eslint` on the 3 changed backend .ts files -> EXIT 0
- `node scripts/check-spec-traceability.mjs` -> EXIT 0, `PASS`
- `bash -n scripts/ci-local-gates.sh` -> EXIT 0. No file under scripts/ or any baseline changed in range; no suppression added (grep of added lines for eslint-disable|ts-ignore|as any|as unknown as|.skip(|.only(||| true: none). No assertion deleted: the old regex check is replaced by the stricter AST check.

## Mutation proofs (files saved to scratch, restored with cp, cmp identical; final runs green)
- M1 `passkey-registration.helper.ts`: spread replaced by `['locked', 'archived', 'suspended', 'disabled']` (the old surviving mutant) -> EXIT 1, `1 failed, 24 passed`.
- M2 `authorization-snapshot.service.ts`: spread replaced by own literal `'suspended','disabled'` -> EXIT 1, `2 failed, 23 passed`.
- M3 `account-access-status.ts`: `'archived'` deleted -> EXIT 1, `2 failed, 30 passed`.
- M4 `passkey-registration.helper.ts`: list replaced by `(profile.status === 'suspended' || profile.status === 'locked')` -> EXIT 0, `32 passed` (survives; finding A).
- M5 `passkey-authentication.helper.ts`: `new Set(['locked']).add('suspended')` -> EXIT 1, `1 failed, 31 passed`.

## Collisions
INV-AUTHZ-195 appears only on this branch's lineage (cloud5-account-status, its verdict, this repair) among all `origin/feature/b80-*` refs and `feature/first-school-integration-20261215`. The repair adds no clause id and no gate number.

## Could not run here
The canonical Docker backend battery and the pglite/repo-contract runners (no Docker daemon). `deploy/selfhost/tests/provider-session-logout.test.mjs` (needs the Postgres battery).

## Process note
As in the earlier verdicts, the V brief's "exactly one new file" wins over the RULES.md report-file addendum: this verdict is the report.
