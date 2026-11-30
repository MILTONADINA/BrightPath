# Practice target: the path to ENABLED, eight prerequisites (2026-11-29)

Status: engineering evidence on a branch. Nothing signed, no ADR or receipt edited
(`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` still hashes to `004d69fb2fc0...`).
Practice material only: it never satisfies RELEASE-AUTH-AC-012 (ADR BR-16, TRUST-R2 item 4).
Source of the six missing prerequisites: `docs/evidence/staging-target-receipt-draft-20261129.md`
(from `w-staging-target-receipt-draft-1129`), "What must be true before the staging manifest can reach ENABLED", items 3 to 8.

Quotations are `ADR:<line>` of the signed ADR file, one source line each.

## Result in one table

| # | Prerequisite | Outcome |
| --- | --- | --- |
| 3 | Signer roles | Fixed on the generator side. Test first. |
| 4 | Baseline manifest | Built. Accepted by the real stores on PostgreSQL (PGlite). |
| 5 | Artifact evidence in the flow | Built (generator runs the proof script; flow tests). |
| 6 | A way to run a transition | Adapter built and proven with a test double. Driver NOT built: question. |
| 7 | A signer that outlives the generator | NOT built: the ADR is silent. Question. |
| 8 | Sign-in in production mode | Proven by test; README corrected. |
| e2e | One repository-level test | Built. |

Two questions go to the second amendment (items 6 and 7). They are at the end.

## Item 3. Signer roles

ADR lines that decide it:

- `ADR:207`: "- D-CP-4 Root versus online keys: following O §3 literally, widening, re-enable,"
- `ADR:208`: "  recovery, cohort widening and key revocation require a receipt verifiable"
- `ADR:209`: "  against the root key. An online owner key may sign only narrowing transitions"
- `ADR:210`: "  and disable receipts. Helpers that accept OWNER_APPROVER for WIDEN or"
- `ADR:211`: "  ANTI_ROLLBACK must require the root-key class."
- `ADR:358` (release-approver row): "(a widening addition needs the root-class key, D-CP-4)"

Reading: a WIDEN receipt needs the root class AND the role the widening quorum names (`OWNER_APPROVER`).
`authorizeTransition` (narrow to `RECOVERY_ROOT`, then the quorum role) implements exactly that, so the CHECK is right.
The generator was wrong: it gave `OWNER_APPROVER` to the online key and `RECOVERY_ROOT` to a different key, so no key
could ever sign a receipt that passes.

Built: the root key now holds `['RECOVERY_ROOT', 'OWNER_APPROVER']`; the online owner key keeps
`['ARTIFACT_SIGNER','PROFILE_SIGNER','OWNER_APPROVER']` and never gains `RECOVERY_ROOT`
(`deploy/selfhost/practice/practice-root-core.cjs`, formerly inline in `gen-practice-release-root.mjs`).
Boot receipt rule `ADR:1172` (BR-2, a root-class key signs it) and D-AC12-2 (root_key_id equals `recovery_root`) are unchanged.

Test: `practice-release-root.repo-contract.test.ts`, "ADR-007 D-CP-4: the installed root key also holds the role
the widening quorum names". Red before: `Tests: 1 failed, 10 passed, 11 total`. Green after: `Tests: 11 passed, 11 total`.
The end-to-end test also fails (5 failed) if the generator drops the role again.

## Item 4. Baseline manifest

ADR lines:

- `ADR:642`: "  deployment-target key of the first bullet, so \"one baseline per environment\""
- `ADR:643`: "  (D10-9 option (a)) means one baseline per deployment target, and a practice"
- `ADR:644`: "  stack's target is such a target;"
- `ADR:685`: "and every cohort manifest each list all three, because manifests are complete,"
- `ADR:603` to `ADR:605`: a transition of the baseline to `ENABLED` is refused until the artifact set serves the response rule.

Built: `backend/src/release-authority/practice-baseline-manifest.helper.ts`: `practiceBaselineBody` and
`practiceBaselineContract`. Cohort-free, scope `PUBLICATION` with `publication_id` equal to the target key, listing exactly
`PRE_PRINCIPAL_EXECUTION_IDS` from the single leaf `backend/src/common/release-pre-principal-ids.ts` (no second list).
It holds no key and signs nothing; the caller signs.

Test harness (new, test only): `testing/release-authority-pglite.server.mjs` + `.fixtures.ts` run the repository's own
migrations in PGlite in a child process (jest cannot load PGlite) and connect the REAL `PrismaService` over `pg`.
No store is a double. `testing/practice-flow.fixtures.ts` holds the practice target and in-memory practice signers.

Tests: `practice-baseline-manifest.spec.ts`, `Tests: 5 passed, 5 total`: baseline shape; refused when signed by a stranger
(`SIGNER_UNKNOWN`), when its publication id is not its target key (`PUBLICATION_SCOPE_NOT_TARGET_KEY`), when one of the three
is missing (`BASELINE_PRE_PRINCIPAL_MISSING`); admitted by the real store, stored `DISABLED` with `cohort_id` null.
Mutation (builder cut to two ids): `Tests: 2 failed, 3 passed, 5 total`.

## Item 5. Artifact evidence in the flow

ADR lines: `ADR:603` to `ADR:605` (above) and the response rule of section 7; T5 as the code names it in
`pre-principal-response-evidence.helper.ts`.

Built: the generator (`--artifact-root <built backend> --response-proof-script <scripts/pre-principal-response-proof.mjs>`,
both or neither) measures the built tree with that script, puts the measured digest in the artifact's backend member, runs
`node scripts/pre-principal-response-proof.mjs <built backend> <artifact body json>` exactly as the script's own command
line is used, builds the baseline with the proof's digest, signs it with the online practice key and writes
`baseline-profile.json`, `baseline-contract.json` (the reviewed contract that carries the proof) and `response-proof.json`.
The generator was split: `practice-root-core.cjs` builds, `gen-practice-release-root.mjs` is the command line.
The core touches no disk and returns the in-memory keys to an in-process caller (a test); the CLI never writes or prints them.

Tests:

- `practice-evidence-flow.spec.ts`, `Tests: 9 passed` with the baseline file (14 passed together): the good proof commits
  `DISABLED -> STAGED -> ENABLED`; no proof in the contract is `FORBIDDEN_EDGE` at ENABLED; a self-consistent proof for another
  artifact digest, one with the observations in the wrong order, and an evidence window shorter than the baseline's are each
  refused (admission: `PRE_PRINCIPAL_RESPONSE_EVIDENCE_INVALID`, `EVIDENCE_STALE:...`); the same checks in isolation on
  `prePrincipalResponseProven` (order reversed, window ends early, window begins late). The verifier's digest test
  (`adr007-preprincipal-evidence-digest-binding.spec.ts`, commit 7b933b5bc1) is untouched and still covers the digest alone.
- `practice-release-root.repo-contract.test.ts`, `Tests: 13 passed`: the generator runs the proof script on a built artifact
  fixture, the baseline lists the three ids, the proof's artifact digest equals the artifact's, flags without their pair are refused.
- Mutation (order and window checks removed from `prePrincipalResponseProven`): `Tests: 4 failed, 5 passed, 9 total`.

Note: with the flags, the artifact's backend member is the measured tree, not the catalogue digest the generator used before.
Nothing in non-test code sets `AdmissionContext.observed_build` (see question 6c).

## Item 6. A way to run a transition

ADR lines:

- `ADR:193`: "  carries authority, and an authenticated platform-operator session carries"
- `ADR:194`: "  ingress accountability (MFA step-up, CSRF on the BFF channel, rate limit, and"
- `ADR:195`: "  an idempotency key bound to the evidence digest). A relayed machine"
- `ADR:196`: "  submission without an operator session is refused. A session alone never"
- `ADR:197`: "  authorizes widening, re-enable, recovery or key registration."
- `ADR:123`: "An operator session alone never authorizes widening, re-enabling, recovery, key"
- `ADR:199`: "  stepped-up owner operator session and no fresh signature (O §3), and the" (owner disable)
- `ADR:388` to `ADR:392`: "... no agent holds, drives or signs with a real key."

What the ADR says the session is: an authenticated, MFA-stepped-up platform-operator session; for a transition the control
service additionally requires `owner`. It is held by the owner/operator, never by an agent. The ADR contains NO passage that
allows a practice-only driver: the word "practice" appears only at `ADR:643` (a practice target is a target) and `ADR:1109`
("... staging or practice) without that manifest's own written live-activation receipt from the owner").
So no driver was built (question 6b).

Built: `release-authority-operator-session.adapter.ts` (`OperatorSessionControlAuthority`, `closedOperatorSession`).
It turns what a session authority answers into a closed, typed `OperatorSession` (exactly the nine fields; an unknown,
missing or mistyped field is no session; a throwing source is no session) and delegates context. It adds no authority.
`release-authority-control.providers.ts` installs it only when BOTH `RELEASE_AUTHORITY_OPERATOR_SESSION_SOURCE` and
`RELEASE_AUTHORITY_CONTROL_CONTEXT_SOURCE` are registered; none is, so production behaviour is unchanged (default: no session).

Test: `release-authority-operator-session.adapter.spec.ts`, `Tests: 14 passed, 14 total`, through the real control service,
stores and PGlite with a session-authority test double: no session writes nothing; each missing D-CP-2 fact (platform operator,
MFA, rate limit, CSRF on BFF, idempotency key, evidence digest, principal) refuses with no audit row; a non-owner is
`OWNER_REQUIRED`; an owner session WITHOUT the root receipt is `OWNER_RECEIPT_REQUIRED` (a session alone never widens);
with the receipt `DISABLED -> STAGED` commits. Mutation (closed-shape count check removed): `Tests: 3 failed, 11 passed, 14 total`.
Neighbouring suites (`control.controller`, `module.cov`, `adr007-control-plane`) pass: `Tests: 55 passed, 55 total`.

## Item 7. A signer that outlives the generator: NOT BUILT

ADR lines found by searching the terms:

- `ADR:424`: "- its bytes, digest and signing key live outside the repository on the staging"
- `ADR:426`: "  The signing key is a disposable test key: generated for staging only, trusted"
- `ADR:427`: "  by no production or pilot boot policy, never registered as release-authority"
- `ADR:428`: "  signing material, and destroyed when the staging stack is torn down;"
- `ADR:392`: "holds, drives or signs with a real key."
- `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:40`: "does **not** extend to disposable staging test keys. Such keys are:"

Every custody passage is about the STAGING boot policy (section 2a), a different stack with no receipt gate. The practice
target uses the production-format loader. No ADR line decides practice key custody. Also `ADR:427` says disposable keys are
"never registered as release-authority signing material", while the practice policy registers them as signers of a
production-format policy. I did not choose. Question 7 below. The in-memory custody that exists (keys live in the generator
process, or in a test) is unchanged; the generator still writes no private key.

## Item 8. Sign-in in production mode on the practice stack

ADR lines: `ADR:603` to `ADR:605` (the baseline serves the response rule), `ADR:685` to `ADR:690` (baseline and cohort list the
three; a cohort `DISABLED -> STAGED` needs the baseline `ENABLED`), `ADR:1108` to `ADR:1111` (each ENABLED needs the owner's receipt).

Test: `practice-production-signin.spec.ts`, `Tests: 10 passed, 10 total`. Real: the generator's own builder (in-process),
`bootReleaseAuthority` (probe, policy, root-signed boot receipt, practice marker, execution registry, durable boot record),
the admission and transition stores, PGlite with the repository's migrations, `ReleaseAdmissionGuard`, `ReleaseAuthorityGate`.
No persistence double. Results: the generated root installs under `NODE_ENV=production`; BEFORE an ENABLED baseline, sign-in is the
registered 503; after the receipted `DISABLED -> STAGED -> ENABLED`, login, refresh and logout answer 2xx and the status read,
version check, contact and OAuth callback answer the registered 503 with no handler run.

README: `deploy/selfhost/practice/README.md` step 2 no longer says production mode cannot sign anyone in; it says sign-in is admitted
only while the owner-receipted baseline is ENABLED, and the closing paragraph says what still cannot run (items 6 and 7).

## End to end

`backend/src/release-authority/practice-path-to-enabled.repo-contract.test.ts`, `Tests: 7 passed, 7 total` (repo-contract config).
Generates the practice root (keys in memory), admits artifact, baseline and a one-school cohort, then through the control service
and the operator-session adapter: cohort `DISABLED -> STAGED` before the baseline is ENABLED is `FORBIDDEN_EDGE`; baseline
`DISABLED -> STAGED` with no receipt, a receipt for another target, and an online-key receipt (D-CP-4) is `OWNER_RECEIPT_REQUIRED`;
the root-signed receipt stages it; `STAGED -> ENABLED` with no receipt is refused and with evidence for another artifact digest is
`FORBIDDEN_EDGE`; the root-signed receipt with the real proof enables it; the cohort with no receipt and with another target's receipt is
refused; the cohort then stages. Mutation (generator drops the root key's `OWNER_APPROVER`): `Tests: 5 failed, 2 passed, 7 total`.

## The owner's single act, and what stays undone

The real act is the owner's one signed commit that carries the owner receipt for the target (trace, "The owner's single act", O1).
This work builds no real signature and uses no real key. Signing the three envelopes with the practice key AFTER the owner's commit
(trace E8) needs a key that outlives the generator, which is question 7, so it is not built. The filled copy of the draft (E5) and the
commit-signature check (E7) are also not built.

## Questions for the second amendment

### Question 6 (operator session and driver)

6a. Who is the owner operator session and how is `owner` derived? ADR:193 to :197 and :199 name an authenticated, MFA-stepped-up
platform-operator session and an "owner operator session" but no owner designation, and `elevation-purpose-routes.ts` has no
release-authority purpose (`PLATFORM_*` purposes exist for tenants and role grants). Candidates: (1) add a closed elevation purpose
for the release-authority control plane plus an owner designation row; (2) reuse a `PLATFORM_*` purpose and take `owner` from the boot
policy's `owner_ref`; (3) an owner-only `OPERATOR` channel session fed by the owner's hardware-token login.

6b. May a practice-only driver exist? The ADR has no passage that allows one (ADR:123, ADR:196, ADR:388 to :392). Candidates:
(1) none: only the owner's own session runs a transition (current state); (2) an amendment allowing a driver for `practice-` targets
that calls the same `ReleaseAuthorityStore.transition`, never writes audit or activation rows by SQL, and is evidence only;
(3) the driver stays inside tests (current state of this work).

6c. Where do `observed_build` and the reviewed `profile_contract` come from at runtime? Nothing outside tests sets
`AdmissionContext.observed_build`, and the contract is "never populated from candidate declarations". Candidates: (1) the adapter's
context source measures the running build (as `scripts/pre-principal-response-proof.mjs` measures a tree) and reads a reviewed
contract file bound by digest to the boot policy; (2) the owner supplies the contract with the receipt; (3) a separate reviewed-evidence
store.

### Question 7 (key custody on the practice stack)

ADR:424 to :428 and TRUST-R2 item 4 cover disposable keys for the STAGING boot policy only; ADR:427 forbids registering them as
release-authority signing material, which the practice policy does. Does staging custody extend to practice? Candidates:
(a) a host-only key file, mode 0600, in the stack's ignored runtime directory, created by the generator, never in a git tree, deleted at
teardown (the staging generator does this for its own key); (b) the generator stays alive and signs only after it sees the owner's signed
commit, keys in memory; (c) the owner generates the practice key, which makes it a real-key act and keeps agents out entirely.
README lines "the generator never wrote a practice private key" would change under (a).

## Notes that are not decisions

- Wire shapes: no controller, DTO or route changed; `backend/openapi.json` and the Dart SDK were not regenerated; no wire shape changed.
- `pglite-socket` is resolved through the `prisma` CLI package's own dependency (`@prisma/dev`); it is not a declared dependency of
  this repository. PGlite takes the host time zone, so the harness sets UTC (otherwise the pg adapter reads `now()` hours off).
- The existing SQL stand-in cohort variants are unchanged and are an alternative to the baseline path: they bypass admission and are
  not chained after the baseline's sequence.
- The new end-to-end test is a `.repo-contract.test.ts` (it reads files outside `backend/`); it runs under `jest.repo-contract.config.js`.
  I did not verify that gate [84] of `scripts/ci-local-gates.sh` picks it up.
