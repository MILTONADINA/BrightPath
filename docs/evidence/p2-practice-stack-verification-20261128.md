# Independent verification: practice-stack guard in the production boot path (2026-11-28)

Verifier record for commit `ae06596ba0`. Evidence only: nothing here signs, approves, installs or changes the
status of ADR-007; RELEASE-AUTH-AC-012 is untouched. No Docker stack was started; no key was generated outside a
test's or the generator's own temporary directory.

Verdict: ACCEPT_WITH_CHANGES.

## Result per question

1. Refusals only: holds. The loader change is one call after `verifyBootPolicy` accepts and before the receipt is
   read; it returns `refused(...)` when the helper names a finding and otherwise falls through unchanged. The added
   TCB module only changes the measured digest of component 2, so an older policy pinning that digest refuses.
   `practice-release-stack.matrix.spec.ts` runs 14 policies x 7 marker values x 8 observed runtimes (784 cells)
   through the real loader twice (guard live, guard neutralised) and finds no cell where the new result is not the
   old result or a PRACTICE_* refusal of an input the old loader verified.
2. Matrix: only `practice / marker exact / self-hosted practice target / no hosted signal` passes the guard for a
   policy with any practice name; a policy with no practice name passes only with the marker absent.
   Hosted detection matches the repository convention (`VERCEL === '1' || VERCEL_ENV !== undefined`, as in
   `release-admission.guard.ts` and `deploymentTargetFromEnvironment`). Production runs self-hosted (ADR-009), so the
   Vercel check is not what separates practice from production: the practice environment name, the marker and the
   installation inputs are.
3. Prefix: case-sensitive `practice-`. `Practice-`, `practice_`, `practiceowner` are treated as real material
   (refused on a marked stack, unchanged on an unmarked one); Cyrillic confusables and leading whitespace fail the
   ASCII identifier rule in policy verification before the guard. No real environment or key id in the repository
   begins with `practice-`, and nothing reserves the prefix in owner tooling; what keeps a practice key out of real
   trust is that an unmarked runtime refuses any policy naming one (`PRACTICE_STACK_NOT_MARKED`).
4. Marker: booting practice material on a real host needs write access to the backend environment (marker,
   `BRIGHTPATH_RELEASE_ENVIRONMENT=practice-*`, policy path and digest, receipt and digest, root key id and public
   key) and to the mounted files. That is the same capability that already lets anyone install a self-made root
   under any name, so the change adds no path; the anti-rollback record is per target key, and a practice target key
   cannot match a real one. The marker is not logged on a successful boot; a refused boot logs only its first
   finding code.
5. AC-012/readiness: `node scripts/check-release-authority-readiness.mjs` prints the same two PASS lines (verdict
   BLOCKED, fail-closed) on the merge base `ece696d166` and here.
6. Generator/overlay: keys stay in memory, no generated file or stdout line holds private material, and the overlay
   publishes no port and holds only public values. The generator creates the output directory before its git-tree
   refusal and leaves an empty directory behind.
7. Record: reproduced without Docker: `allowlist=54 enabled=51`, `ℹ pass 23`/`ℹ fail 0`,
   `release-catalogue: entries=96 failures=0`, `ℹ pass 6`, `214 current / 214 recorded identities`, spec
   traceability `PASS`, readiness `PASS: release security verdict BLOCKED`, and the deploy tests' one pre-existing
   failure (`BP_GUARDED_HISTORY_POSTGRES_URL`; 48 pass plus 1 skipped here, 49 pass in the record). Every HTTP status
   in sections 4.1 to 4.3 rests only on the builder's Docker run. From the code: sign-in is refused because the
   installed adapter models only `BUSINESS_HTTP` and the BFF entries are `AUTHENTICATION_BFF`; build-absent handlers
   have their route metadata deleted, so Nest's own 404 maps to `NOT_FOUND`. Finding 5.2's cause is imprecise: the
   leaf school comes from exactly one `user_roles.organization_id` (`resolveLeafSchool`); the profile's organization
   can only veto a mismatch, so "profile names no school" alone does not explain it.
8. Mutations: removing each of the five refusals or the loader call fails at least two tests. Removing
   `PRACTICE_STACK_MARKER_OUTSIDE_PRACTICE_TARGET` changes only finding codes: once the policy verifies, target
   binding plus `PRACTICE_POLICY_MIXED`/`PRACTICE_STACK_REFUSES_NON_PRACTICE_POLICY` already refuse every cell it
   covers (defence in depth).

## Changes made here

- `backend/src/release-authority/practice-release-stack.matrix.spec.ts`: the full matrix above.
- `backend/src/release-authority/practice-release-root.repo-contract.test.ts`: the two test recorders returned `{ ok: true }`
  without `replay`, a type error that transpile-only ts-jest hid; they now return `{ ok: true, replay: false }`.

## Changes still required (outside this verifier's paths or authority)

1. Log the marker's presence at boot (one code-only line, success or refusal) so an operator sees a marked runtime.
2. `deploy/selfhost/practice/gen-practice-release-root.mjs`: run the git-tree check before `mkdirSync`, so a
   refused run leaves nothing in the tree (the spec currently leaves `backend/practice-root-must-not-exist/`).
3. Correct finding 5.2 in `p2-production-mode-practice-run-20261127.md` to name the `user_roles` leaf rule.
4. Owner: the practice-stack paragraph needs its receipt; until then the run record's TRUST-R2 reading is an open
   owner question.

The full semgrep ratchet did not pass on this host (load average about 70): the first run hit the tool's 420 s limit
and the re-run reported three per-file timeouts in unchanged files. The same config on the six changed backend files
reports zero findings and zero errors.
