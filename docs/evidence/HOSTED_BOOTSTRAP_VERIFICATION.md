# Hosted bootstrap — bounded local verification

This record covers the hosted-bootstrap engineering task, not graph admission,
release approval or a live hosted-school claim. The operator SQL runs in PGlite;
the compiled production boot/HTTP test uses an explicit database/clock/install
recorder double. Its bundle copies the paths declared by backend/vercel.json.
Practice keys and signatures are disposable test fixtures, never hosted owner
signatures. The procedure and remaining OPEN findings are in
[HOSTED_BOOTSTRAP.md](../deployment/HOSTED_BOOTSTRAP.md).

## Decisions taken

- Use a protected, one-shot backend operations CLI rather than an HTTP bootstrap
  exemption. ADR-006 item 5, OWNER-GRANT-001 Option A, OWNER-IDENTITY-001 Option
  A and feature 21 FR-010/FR-023 retain separate provider identity, unscoped
  profile, fixed PLATFORM grant and release authority. The CLI binds by the
  exact administratively created provider subject, never by contact equality.
- Reuse the shared PLATFORM advisory lock and append-only control-plane audit as
  the spent marker. No new migration is needed. Revocation and profile disable
  cannot reopen either bootstrap path.
- Produce unsigned deterministic provenance and payloads; only the owner runs
  show then SIGN. Independently installed root public material and pins are not
  copied from bundle claims. The signed directory is excluded from measured
  build inputs; executable/package/catalogue/allow-list changes need new owner
  review and signatures.
- Register the two new Node test files in gate [6], preserving all existing
  floors. Add INV-AUTHZ-090 and INV-VERIFY-118 and the corresponding feature
  references. At task start the origin/dev maxima were AUTHZ=70 and VERIFY=98;
  the requested +20 allocation produced these clause identifiers.
- Do not invent a group operation: ADR-006 item 4 permits the admitted
  standalone root to be its leaf. Group provisioning, typed provisioning/cron
  admission and release-control ingress remain explicitly OPEN with source
  locations in the procedure. They are separate vertical changes, not safe
  wildcard additions.

## Executed positive evidence

The command log for this worker retains the full commands and outputs. Recorded
result lines include:

- Backend type check
  (`NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`):
  `HOSTED_BOOTSTRAP_TYPECHECK exit_code=0`.
- Compiled Nest build and both artifact checks: `HOSTED_NEST_BUILD exit_code=0`.
- Operator SQL attacks
  (`node --test --test-concurrency=2 scripts/hosted-operator-bootstrap.test.mjs`):
  `RESTORED_HOSTED_OPERATOR_TESTS exit_code=0`, seven tests.
- Six directly affected Jest suites, capped at two workers:
  `RESTORED_HOSTED_BOOTSTRAP_JEST exit_code=0`;
  `Tests:       96 passed, 96 total`.
- Same-shape sibling grant-review suite:
  `SIBLING_BOOTSTRAP_REGRESSION exit_code=0`;
  `Tests:       18 passed, 18 total`.
- Production boundary:
  `HOSTED_BOOT_HTTP_BOUNDARY production=true installed_readiness=200 missing_readiness=503 missing_product=503 database=double`.
- OpenAPI:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
  breaking and response-schema checks also returned exit code 0. No controller
  or DTO changed and no generated projection was hand-edited.
- Traceability, tenancy, behavioural-proof and ratchet-maintenance self-check
  commands each returned exit code 0. These focused checks do not establish
  CI-wide or canonical backend convergence.

## Mutation evidence

Each mutation changed production code, retained every assertion, produced the
expected failing test run, and was then restored:

- Hosted prior-operator guard removed:
  `MUTATION hosted_prior_operator_guard_removed exit_code=1 expected=1`.
- Local historical-grant/audit guard removed:
  `MUTATION local_bootstrap_spent_guard_removed exit_code=1 expected=1`.
- Shipping built-byte digest comparison removed:
  `MUTATION shipping_build_digest_guard_removed exit_code=1 expected=1`.
- Standalone authorization leaf replaced by a group root:
  `MUTATION first_school_leaf_replaced_by_group exit_code=1 expected=1`.

The first-school mutation exercises the new assertion against the real
provisioning implementation; its persistence and delivery remain explicit
fixtures, not a provider signup, email or browser journey.

## Same-shape sweep and existing assertions

The symbol-usage sweep includes bootstrap-platform-operator.ts,
platform-operator-bootstrap.capped-read.spec.ts and
grant-review.GRANT-REV-F3-F5.spec.ts. Both CLI writers share
access-role-grants:platform; the API's operator issue/revoke operations use the
same lock. Bootstrap no longer treats loss of liveness as fresh installation.

Existing insecure expectations replaced, not removed:

- backend/src/auth/role-grants/platform-operator-bootstrap.capped-read.spec.ts:84:
  revoked historical operators previously permitted success; now the same
  fixture requires BOOTSTRAP_ALREADY_USED and no audit write.
- backend/src/auth/role-grants/grant-review.GRANT-REV-F3-F5.spec.ts:320:
  disabling every historical operator previously permitted success; now it
  requires BOOTSTRAP_ALREADY_USED, unchanged grant count and no audit write.

Full backend, portal and Flutter suites: NOT RUN (orchestrator). Live staging,
provider signup-off delivery and browser acceptance remain owner/deployer
verification, not inferred from these local tests.
