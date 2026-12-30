# T5 / item 16 — Catalogued invitation denial auditing

## Scope and disposition

Source base: `f6c382cbaa858222b436611c415dac76c41bf364`, branch
`feature/p16-invitation-denial-audit-20261206`. This report belongs to the
implementation commit containing it; the source hashes below bind the tested
backend inputs without requiring a self-referential commit hash.

Scoped result: locally verified service-boundary denial auditing for
`identity.invitation.issue` / `BP-INVITATION-ISSUE-001` and
`identity.invitation.revoke` / `BP-INVITATION-REVOKE-001`. This is not a
canonical backend, convergence, release, staging or production receipt.

The premise was checked against
`backend/src/release-catalogue/release-catalogue.entries.ts:1826-1905`: both
operations declare `audit_policy: 'denial-audited-no-payload'`. The existing
issue and revoke helpers write success facts, but did not audit their refusals.
The issuer context comes from the verified request, not the invitation body
(`backend/src/identity/identity-invitation-issuer-context.helper.ts:10-23`).

The smallest equivalent of the planned helper changes is a shared wrapper on
`IdentityInvitationsService.issue` and `.revoke`; the underlying issue/revoke
helpers remain unchanged. This keeps denial insertion outside the failed revoke
transaction and does not duplicate or alter their transactional success facts.
The platform-administrator path retains its separate control-plane refusal
audit; acceptance and pre-service route/guard refusals are not changed by this
task.

## Implementation and acceptance boundary

- New `identity-invitation-denial-audit.helper.ts` awaits one denial audit for a
  service refusal represented by an HTTP 4xx exception and rethrows the exact
  original exception object. Configuration unavailability (503) and unexpected
  infrastructure errors remain failures, not falsely labelled policy denials.
- Attribution is restricted to the verified context's tenant and actor. School
  and resource identifiers are explicitly null, including for tenant-wide
  callers. The operation type, fixed `request_refused` reason class and numeric
  HTTP status are the only change fields. No request, exception body/message,
  mailbox, token, intent, digest, ceiling or requested resource is serialized.
- A failed audit insert emits only `Invitation denial audit write failed.` and
  preserves the refusal; the warning does not interpolate even the error name.
  There is no claim of durable audit delivery while the audit sink is down.
- The regression instantiates the real service through Nest's testing module,
  with real issue/revoke helpers and ceremony configuration parsing. Only
  persistence and policy/delivery collaborators are doubled. It exercises
  out-of-scope issue, ceiling and duty refusals, guardian shape/binding, quota,
  issue/revoke intent conflict, foreign-tenant/sibling/missing revoke, stale
  version, trusted attribution in both tenant directions, tenant-wide redaction,
  audit failure, unavailable configuration, unexpected database failure and
  successful issue/revoke preservation. Refusals before mutation assert no
  invitation create/update, grant, mail or transactional success-audit effect.
  Rollback/audit ordering is asserted on the transaction double, not claimed as
  a real-PostgreSQL persistence proof.
- Fixture-only additions in `identity-invitations.service.cov.spec.ts` and
  `identity-invitation-revoke.g43-idempotency.spec.ts` supply the newly
  exercised root audit delegate separately from transactional success audits.
  Their existing assertions are unchanged; none encoded an insecure outcome
  needing replacement. The initial combined run exposed missing-delegate
  warnings; after the fixture additions, the same selection reported zero
  invitation audit-failure warnings.

## Environment and retained output

Session commands reported Node `v26.14.0` and pnpm `9.15.4`. All Jest
invocations use `--maxWorkers=3`; no whole-backend suite was run. Logs are
retained locally in `backend/.p16-denial-audit.268lMe/` (ignored, not release
artifacts).

For Jest, the session exported the repository's installed tslib directory:

```sh
export NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules"
```

The following are actual session results, not copied historical receipts.

### Test-first refusal proof

```sh
pnpm --dir backend exec jest --maxWorkers=3 --runTestsByPath \
  src/identity/identity-invitation-denial-audit.spec.ts
```

Before implementation, `red-configured.log`, process exit 1:

```text
Test Suites: 1 failed, 1 total
Tests:       15 failed, 4 passed, 19 total
```

An earlier `red.log` had 16 failures / 3 passes because the new success fixture
also lacked the test-only invitation key
(`Invitation token key is unavailable`). The fixture was corrected by replacing
the test environment with explicit test configuration, not by reading an
environment file or weakening an assertion. The configured red result above
isolated the missing denial audits. The initial implementation then passed
19/19; three attribution/conflict regressions were added before the final proof
below.

### Mutation proof — audit call removed

Temporarily replaced the helper's `await prisma.audit_logs.create({` with
`await Promise.resolve({`, leaving both service paths and all refusals intact.
Ran the same named Jest command on the final 22-test regression.
`mutation-no-audit.log`, expected process exit 1:

```text
Expected number of calls: 1
Received number of calls: 0
Test Suites: 1 failed, 1 total
Tests:       18 failed, 4 passed, 22 total
```

Restored the real audit call immediately. The same command was run three times
in fresh Jest processes, `restored-1.log` through `restored-3.log`; each process
exited 0 and each reported:

```text
Test Suites: 1 passed, 1 total
Tests:       22 passed, 22 total
```

### Existing invitation and catalogue preservation selection

```sh
pnpm --dir backend exec jest --maxWorkers=3 --runTestsByPath \
  src/identity/identity-invitation-denial-audit.spec.ts \
  src/identity/identity-invitations.service.cov.spec.ts \
  src/identity/identity-invitation-issue.helper.cov.spec.ts \
  src/identity/identity-US-21.2-US-21.3-invitation-flow.spec.ts \
  src/identity/identity-BP-INVITATION-US-21.2-US-21.3-proof.spec.ts \
  src/identity/identity-feature-21-invitation-rows.spec.ts \
  src/identity/identity-FR-020-G-10-guardian-invitation.spec.ts \
  src/identity/identity-invitation-revoke.g43-unique.spec.ts \
  src/identity/identity-invitation-revoke.g43-idempotency.spec.ts \
  src/identity/platform-administrator-invitation.BP-INVITATION-ISSUE-001.spec.ts \
  src/release-catalogue/release-catalogue-rows10-14.spec.ts
```

`relevant-final.log`, process exit 0:

```text
Test Suites: 11 passed, 11 total
Tests:       131 passed, 131 total
Snapshots:   0 total
```

The log inspection printed `INVITATION_AUDIT_FAILURE_WARNINGS=0`. The
guardian-binding negative cases still emit their existing fixed refusal warning;
those warnings are not suppressed.

### Formatting and lint

From the repository root, both commands exited 0 (`FORMAT_EXIT=0`,
`LINT_EXIT=0`); lint output was empty:

```sh
pnpm --dir backend exec prettier --write \
  src/identity/identity-invitations.service.ts \
  src/identity/identity-invitation-denial-audit.helper.ts \
  src/identity/identity-invitation-denial-audit.spec.ts \
  src/identity/identity-invitations.service.cov.spec.ts \
  src/identity/identity-invitation-revoke.g43-idempotency.spec.ts
NODE_OPTIONS=--max-old-space-size=8192 pnpm --dir backend exec eslint --max-warnings=0 \
  src/identity/identity-invitations.service.ts \
  src/identity/identity-invitation-denial-audit.helper.ts \
  src/identity/identity-invitation-denial-audit.spec.ts \
  src/identity/identity-invitations.service.cov.spec.ts \
  src/identity/identity-invitation-revoke.g43-idempotency.spec.ts
```

`git diff --check` exited 0. Source inspection reported
`SERVICE_LINES=98 (cap=200)` and found no forbidden casts, skips or suppressions
in the changed/new production boundary and regression.

### Production build typecheck and build

From `backend/`, launched in the background with a 900-second command timeout:

```sh
NODE_OPTIONS=--max-old-space-size=8192 npx --no-install tsc -p tsconfig.build.json --noEmit
```

`typecheck.log`, process exit 0, no TypeScript errors:

```text
TYPECHECK_EXIT=0
```

The first background launch failed before tsc because its relative log variable
was absent in that shell: `zsh:2: read-only file system: /typecheck.log`. The
retry used the absolute in-repository log path and produced the result above.

From the repository root, also launched in the background with a 900-second
command timeout:

```sh
pnpm --dir backend build
```

`build.log`, process exit 0:

```text
PASS: backend build artifact is complete (7801 source modules, 7801 emitted modules, 28468 local edges)
PASS: operation catalogue matches the built artifact (sha256:7e0632feee290fc1a19e87fe41cea4e9c0b52c4c2c677ce2690bc6e7a31987a2 count=3317 built_routes=2908 withheld=325); receipt dist/operation-catalogue.build.json
BUILD_EXIT=0
```

The build uses Nest's preview artifact path; no provider construction,
credential validation, environment-file load, database connection, deployment or
migration application is needed for that check.

## Tested source binding (SHA-256)

Measured with `shasum -a 256` after restoring the mutation:

```text
bfa3483153df4f9a879b199a7cbe609bc3e73d91769f62734d9ee1d193017124  backend/src/identity/identity-invitations.service.ts
8b0cc2915bc964bd296e7278000469a070e8c9bb36e7ac917223bbc3bcca3fe0  backend/src/identity/identity-invitation-denial-audit.helper.ts
7e79f22f58218b63a1c492aff8c36baade27f65d5bc2e0eb7befb55c9b6af102  backend/src/identity/identity-invitation-denial-audit.spec.ts
fd659eb8618ce951e0a2e356eb27ed8718ba3efda0a5503302416509b38648be  backend/src/identity/identity-invitations.service.cov.spec.ts
51c1efa0ba4f34ce5c64fef27db2ca04549570e682f1a89e7c203b0663a36a30  backend/src/identity/identity-invitation-revoke.g43-idempotency.spec.ts
```

## Preflight, remaining work and recovery

- The catalogued issue/revoke denial-audit sub-obligation has local passing,
  mutation-proven evidence. The existing requirement and operation identifiers
  are unchanged; no release admission is added.
- `G8.1` remains `PARTIAL` in `docs/evidence/preflight-v1-rows-20261130.json`;
  `onboarding-14` remains `HYPOTHESIS` in the machine ledger. Neither file nor
  `docs/architecture/PREFLIGHT_CHECKLIST.md` was edited. No row is marked MET or
  CLOSED by this task. The unnumbered Gate 8 convergence criteria still require
  the canonical ledger/Tier A evidence, not this focused selection.
- Legacy onboarding create/resend/cancel disposition stays OPEN. Exact act: the
  responsible owner must decide the uncatalogued legacy-route disposition noted
  in R6 of `preflight-g8-1-ledger-rulings-20261202.md`; any subsequent
  implementation/catalogue admission and ledger transition must use the
  authorized control plane, not a hand edit by this worker.
- Canonical Docker backend verification/coverage, real PostgreSQL persistence,
  staging and live receipts are NOT RUN. Exact acts, if required for broader
  closure: the canonical runner owner runs the backend verification battery and
  checks its exact-tree receipt; an authorized isolated database runner proves
  real transaction/audit persistence; the staging/production owner promotes and
  observes the exact artifact. No device boundary is changed here.
- Operational signal: a sink failure retains the original refusal and emits the
  fixed `InvitationDenialAudit` warning. Operators must restore audit-sink
  availability; no automatic replay/durable delivery claim is introduced. Local
  recovery is to revert this bounded implementation through the normal
  feature-branch workflow; success transaction logic and schema are unchanged.
