P3: setup ceremony admitted by practice profile no, delivery through transport to the practice sink not observed, production refuses the sink not proven, remaining 7 items

# P3 invitation delivery admission — partial implementation, 2026-12-10

## Step 0 — inventory before building (baseline e5f51cd158)

This inventory was read before implementation and is reproducible without
looking at another surface's source:
`node scripts/p3-invitation-delivery-proof.mjs --inventory`.
The line numbers below are baseline line numbers, not post-edit positions.

| Draft operation | Existing/wired | Dark or missing |
| --- | --- | --- |
| `identity.invitation.issue` | USER, exact-school HTTP row at `backend/src/release-catalogue/release-catalogue.entries.ts:2454`; controller/issuer/grant ports exist | No system-mail dependencies (`:2468`); restricted delivery unconditionally refused at `backend/src/identity/invitation-setup-link-delivery.adapter.ts:138` and the outer capture selector at `backend/src/identity/invitation-capture-delivery.adapter.ts:78` |
| `auth.bff.setup_complete` | Controller at `backend/src/auth/web-ceremonies/recovery-ceremony.controller.ts:111`; invitation setup helper at `backend/src/auth/web-ceremonies/invitation-setup.helper.ts:122` | No typed catalogue/admission; setup only ensures subject/profile, does not consume/grant; separate acceptance has no PRE_PRINCIPAL exemption |
| `auth.bff.recovery_start` | Existing ceremony route/helper at `backend/src/auth/web-ceremonies/recovery-ceremony.controller.ts:79` | No typed catalogue/admission; recovery remains out of this implementation slice |
| `auth.bff.recovery_complete` | Existing completion route at `backend/src/auth/web-ceremonies/recovery-ceremony.controller.ts:96` | No typed catalogue/admission; existing completion/session fences are not a combined admitted-route proof |
| `communication.system_email.account_setup` | Candidate compiled function at `backend/src/communication/email/system-email/system-email-release-admission.helper.ts:10`; existing purpose boundary/resolver | Production catalogue/definitions absent; definitions only in `backend/src/communication/email/system-email/production-mail.spec-helper.ts:56` |
| `communication.system_email.password_recovery` | Candidate compiled function at `backend/src/communication/email/system-email/system-email-release-admission.helper.ts:13`; existing recovery resolver | Same TEST-ONLY registry, no production catalogue/definitions |
| `communication.system_email.resend` | Candidate compiled function at `backend/src/communication/email/system-email/system-email-release-admission.helper.ts:7`; existing real HTTP transport | Same TEST-ONLY registry, no production catalogue/definitions; no configurable practice endpoint |
| `auth.bff.mfa_challenge` | Batch 71 already has `auth.bff.web_session_mfa_challenge` at `backend/src/release-catalogue/release-catalogue.entries.ts:1169` | Existing row is CONTROL_PLANE/prerequisite for pending elevation, not the draft's USER/BFF_SESSION row; draft alias is absent, so do not mint a parallel ceremony |
| `auth.bff.mfa_verify` | Batch 71 already has `auth.bff.web_session_mfa_verify` at `backend/src/release-catalogue/release-catalogue.entries.ts:1240` | Same CONTROL_PLANE/USER distinction; draft alias is absent |

## Implemented, not activated

Authority: CTO-MAIL-ADMISSION-001 and the unchanged DRAFT status of Amendment 3.
This is an implementation increment, not first-school completion, admission,
owner acceptance, code convergence or release readiness.

- The one shared invitation-ports factory selects a guarded system-mail adapter
  in restricted runtimes with a valid portal origin. It still invokes the
  existing capture selector, so restricted capture configuration refuses.
- The adapter checks the existing signed child gate before custody/source
  access, then calls the existing ACCOUNT_SETUP_LINK boundary. No child
  definition or production catalogue entry was installed: real module wiring
  therefore still refuses. The signed-three PRE_PRINCIPAL leaf is unchanged.
- The existing account-setup resolver now also understands invitation-backed
  links. It checks the persisted pending staff invitation, tenant and school,
  token/contact digests, lifetime and actual school leaf on both resolutions.
  Its current persisted inviter/tenant/school and version bind the fingerprint.
- Existing process-local link custody also retains the invitation's delivery
  inputs during the send. A competing holder cannot replace/release that link;
  expiry, secret loss, unknown source and malformed links refuse. Nothing is
  made into a durable payload outbox.
- Both invitation delivery paths preserve INDETERMINATE ahead of a success
  flag. Initial issuance returns the existing typed
  IDEMPOTENCY.EFFECT.INDETERMINATE refusal without withdrawing the pending
  link; bootstrap provisioning remains COMMITTED/INVITED_NOT_ACCEPTED.
  Definitive failure still withdraws. A pending-row replay is not a sent claim.
- INV-AUTHZ-171 and INV-SEC-257 are appended without reformatting existing
  clauses. Gate [6] runs the three-suite diagnostic with a measured floor of
  67 and validates zero pending/todo/failed tests from Jest's JSON report.

No controller, DTO, OpenAPI contract, generated client, database schema,
production environment name, owner key, acceptance receipt or profile was
changed. Catalogue delta is +0 on this branch's 133 entries. The G3.4 helper's
inherited pin remains 124 (`supabase/migrations/tests/preflight-g3-4.helper.mjs:332`);
this change does not move that other job's census work or lower any baseline.

## Observed diagnostic evidence

All tests here are in-process. Database delegates/reservations are doubles;
the production-mail child fixture uses the real signed gate with throwaway
in-memory keys/definitions, and the real HTTP transport has mocked responses.
No own compose stack or recipient mailbox was exercised; no sink delivery,
full HTTP guard journey, setup completion or fresh sign-in is claimed.

Commands run from the repository root unless noted:

- `node scripts/p3-invitation-delivery-proof.mjs`:
  `P3_DARK_MAIL PASS tests=67/67 suites=3 floor=67 mode=in-process transport=HTTP-mocked sink=not-observed`
- Targeted Jest across the changed invitation, bootstrap and system-mail
  boundary plus directly importing companions (`--maxWorkers=3`, backend cwd):
  `Test Suites: 38 passed, 38 total`
  `Tests:       575 passed, 575 total`
- `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit -p tsconfig.json`:
  exit 0; the recorded command's explicit final line was `P3_TYPECHECK PASS errors=0`.
- `cd backend && npm run build`:
  `PASS: backend build artifact is complete (7919 source modules, 7919 emitted modules, 29072 local edges)`
- Targeted ESLint on every changed/new backend TypeScript file with
  `--max-warnings=0`: exit 0. No lint/type suppression was added.
- `node scripts/check-spec-traceability.mjs`:
  `spec traceability: 468 clauses, 107 gates, 453 mechanical, 13 PROCESS, 0 UNENFORCED, 466 falsifiable / 0 not, 466 justified`
- `node scripts/check-release-catalogue.mjs`:
  `release-catalogue: entries=133 failures=0 catalogue_unmapped_binding_total=3101 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)`
- `node scripts/check-release-authority-readiness.mjs`:
  `PASS: release security verdict BLOCKED (fail-closed, no profile approved or named): artifact_digest_missing(-), profile_missing(-), requirements_missing(-)`
- `node --test scripts/operation-catalogue.test.mjs`: `ℹ pass 23`, `ℹ fail 0`.
- `node scripts/check-production-env-census.mjs`:
  `PASS: production env census (7933 source files, 215 names in template AND backend table)`
- `node scripts/check-tenancy-invariants.mjs`: exit 0, with its existing
  ratcheted findings; no zero-findings claim.
- `python3 scripts/masterpiece/reachability.py --write`, then `--check`:
  `reachable manifest: exact current-tree match`.
- `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`:
  `PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)`.
  The ledger references the invariant spec path; no spec-byte pin was found by
  the targeted pin search. The canonical state file was not edited.

### Mutation evidence (expected failures, restored afterwards)

1. Removed `if (result.effectState === 'INDETERMINATE') return 'indeterminate'`
   from `invitation-delivery-outcome.helper.ts`. Ran, in backend cwd:
   `npx jest --runTestsByPath src/identity/p3-invitation-system-email.spec.ts --testNamePattern='effect state takes precedence over a success flag' --maxWorkers=3`.
   Expected failing output: `Expected: "indeterminate"`, `Received: "sent"`,
   `Tests:       1 failed, 21 skipped, 22 total`. The filter, not source-level
   skipped tests, accounts for the other 21 cases.
2. Removed the adapter's pre-custody `admission.assertPurpose(context)` call.
   Ran:
   `npx jest --runTestsByPath src/identity/p3-invitation-system-email.spec.ts --testNamePattern='setup child absent: refusal precedes custody' --maxWorkers=3`.
   Expected failing output: `Expected: "failed"`, `Received: "indeterminate"`,
   `Tests:       1 failed, 21 skipped, 22 total`.
3. Restored both conditions and reran the unfiltered diagnostic:
   `P3_DARK_MAIL PASS tests=67/67 suites=3 floor=67 mode=in-process transport=HTTP-mocked sink=not-observed`.

These are two mutation proofs for this increment, not the requested complete
per-condition HTTP mutation battery.

### Required checks reporting inherited failures (not waived or weakened)

- `node scripts/check-migration-only-ddl.mjs`:
  `FAIL: executable SQL bypasses the tracked migration chain:`
  `  backend/src/release-authority/testing/boot-sign-in.fixtures.ts:38: direct DDL through .query()`
- `node scripts/check-cross-surface-source-proofs.mjs`:
  `FAIL: cross-surface source-only proof debt increased (INV-VERIFY-024):`
  `  backend backend/src/release-authority/boot-baseline-v2.repo-contract.test.ts: 3 > 0`
- `node scripts/check-guard-preservation.mjs`:
  `FAIL: 1 guard-preservation problem(s):`
  `  backend/src/domain-persistence/tenant-provisioning-step-up.guard.ts is a guard with no admission proof and is NOT in scripts/.guard-preservation-baseline.json. Add a test that declares and asserts the admitting path — the debt set may shrink, never grow.`

`git diff --quiet e5f51cd158 --` on exactly those three inputs succeeded and
printed `P3_BASELINE_GATE_INPUTS unchanged=e5f51cd158 ddl_fixture,source_proof,step_up_guard`.
They remain open; passing local mail tests does not satisfy these checks.

## Remaining acceptance work (7 items)

- [ ] P3-1: Install the exact production typed setup/system-mail catalogue and compiled child definitions, parent dependencies, live inviter/effect authority, durable provenance audit and census/authority scenarios. Catalogue delta in this increment is +0.
- [ ] P3-2: Combine invitation setup and acceptance through existing primitives, with persisted tenant/school/grant, single-use concurrency, uniform invalid links, no session, and fresh sign-in proof; keep separate accept without an exemption.
- [ ] P3-3: Implement signed-profile-named endpoint/credential configuration and an own bp-job-p3-* compose mailbox sink on the same real HTTP transport path; prove production rejects the sink and practice roots cannot authorize production boot.
- [ ] P3-4: Run the complete authenticated HTTP issue-to-mailbox-to-setup-to-fresh-sign-in/grant journey through real guards and all requested named refusal/mutation tests. Mocked HTTP and a TEST-ONLY child registry do not satisfy it.
- [ ] P3-5: OWNER ONLY accept/sign Amendment 3, produce the superseding receipt and exact profile rows, and approve purpose limits plus provider funding/headroom. An Amendment 3 show/SIGN helper is not implemented; agents must not sign or activate.
- [ ] P3-6: Resolve the three inherited verification failures without weakening their gates or touching canonical ledger state. No CI-wide green or code-convergence claim is available.
- [ ] P3-7: Needs separately authorized live deployment: owner-controlled trust installation/ENABLED transition, actual provider/sender/account availability, reviewed operational budgets and retention, and real delivery plus first-school acceptance observations.

Containment/recovery: keep these operations disabled in installed profiles.
Do not add generic SMTP, development capture, public signup or another grant
path. Reconcile unknown effects by their original identity; never reopen them
or create a new intent to force a resend. A code rollback does not undo a
provider effect; it must preserve durable uncertainty and link single use.
