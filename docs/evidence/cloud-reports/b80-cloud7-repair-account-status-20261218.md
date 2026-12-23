REPAIR account-status: 0 blockers fixed, 2 should-fix fixed, 0 left; notes 3 and 4 fixed (4 for passkey sign-in), 5-6 environment only; decisions needed: none

DELIVER `feature/b80-cloud7-repair-account-status-20261218`, BASE c19ed5833b83 (tip of `feature/b80-cloud5-account-status-20261218`, matches). Cloud R run 2026-12-18.
Verdict: `feature/b80-cloud3-verdict-account-status-20261217:docs/evidence/verdicts/account-status.md`.

## Findings and repairs
- F1 should-fix (copy detector only matched one literal order). Reproduced: replacing the spread in `passkey-registration.helper.ts`
  with `['locked','archived','suspended','disabled']` was not caught by the old regex (verdict M3). Fix: the regex is replaced by an
  AST detector (`statusListCopies` in `account-access-status.INV-AUTHZ-195.spec.ts`, TypeScript compiler API). It flags every array
  literal, bare or inside `new Set(...)`, whose string literals name a list member together with another access-ending state, or any
  member other than `suspended`. Order, quoting and container do not matter. A list naming `active` is a vocabulary. A new test gives
  the detector 5 copies (must flag) and 5 allowed lists (spreads, both tenant lifecycle lists, ACCOUNT_STATUSES), so it is proven both ways.
- F2 should-fix (`auth-ceremonies/authorization-snapshot.service.ts` kept its own `REVOKED_STATUSES`). The new detector found it, and
  nothing else. Fix (stricter, fail-closed): `new Set(['locked','revoked',...DISABLED_PROFILE_STATUSES])`, so compromised and archived
  `public_users` rows now also revoke the snapshot session. New test: `snapshotRevokedFromRow` is true for every list state plus
  locked/revoked, and false for active. INV-AUTHZ-195 Applies-to/Normative now name the `public_users` path and `revoked`.
- F3 note (legacy members not pinned): the list must now exactly equal decided (`suspended`,`compromised`) + legacy (`archived`,`disabled`).
  Legacy states must not be in ACCOUNT_STATUSES.
- F4 note: new behavioural passkey sign-in test "never binds a compromised account (INV-AUTHZ-195) to a ceremony, even with live
  credentials" (no credential lookup, ceremony user_id/tenant_id null). It is cited in the clause's Enforced by. Registration and impersonation
  have no new behavioural test. They spread the list (detector) and impersonation has a list-coverage test.
- F5/F6 environment notes: backend deps came from the frozen pnpm install, not from `npm ci`. tsc needed 12288 MB, as the verdict found.

## Commands (last lines)
- `npx jest src/auth/account-access-status.INV-AUTHZ-195.spec.ts src/auth/passkey-authentication.helper.spec.ts src/auth/fr-014-snapshot-across-guards.spec.ts` -> EXIT 0, `Tests: 25 passed, 25 total`
- every backend spec naming a changed or list-reading file (73 suites, grep account-access-status|impersonation-authority.helper|passkey-*.helper|
  request-authorization-snapshot.helper|supabase.strategy|authorization-snapshot) -> EXIT 0, `Tests: 1138 passed, 1138 total`
- `NODE_OPTIONS=--max-old-space-size=12288 tsc --noEmit -p tsconfig.json` -> EXIT 0 (no output)
- `npx eslint` on the 3 changed backend files -> EXIT 0; `prettier --check` clean after `--write` on the edited spec only
- `node scripts/check-spec-traceability.mjs` -> EXIT 0, `PASS`; `bash -n scripts/ci-local-gates.sh` -> EXIT 0 (no gate/floor touched)

## Mutation proofs (each file saved to scratch, mutated, restored by cp; final run EXIT 0, 15/15 and 10/10)
- M1 verdict M3 reordered copy in passkey-registration -> EXIT 1, `1 failed, 14 passed` (detector)
- M2 authorization-snapshot.service.ts restored to BASE -> EXIT 1, `2 failed, 13 passed` (snapshot revocation + detector)
- M3 `'archived'` removed from the canonical list -> EXIT 1, `2 failed, 13 passed`
- M4 passkey-authentication `DISABLED` replaced by literal `['locked','suspended','archived','disabled']` -> EXIT 1, `1 failed, 9 skipped`
  (-t compromised). First I extended the indistinguishability test instead. It survived this mutation (EXIT 0), so I dropped it and
  wrote the discriminating test above.

## Not run in the cloud
Docker backend battery (`canonical-backend-verification.mjs`), pglite/repo-contract runners, selfhost logout test: no Docker daemon.

## Collisions
INV-AUTHZ-195 is unchanged (B3 reservation, collision-free per verdict). No new clause id, no gate number.

## LESSONS
- a regex copy check only caught one literal order | AST detector + both-ways fixture test | spec.ts:26 (BASE) text regex, order-sensitive |
  `statusListCopies` fixture test (5 copies flagged, 5 legitimate lists passed) | M1, plus the detector found F2's live instance
- an added behavioural test did not tell the mutation apart (the credential-less path already looks identical) | replaced by a test that checks
  the binding | the test asserted indistinguishability, not refusal | every new test in this repair has a mutation run | M4
- the verdict reports the brief's tsc heap (6656 MB) OOMs on this 15 GB host (not re-run by me) | used 12288 | RULES.md install line | none added (environment); CTO may raise the brief value
