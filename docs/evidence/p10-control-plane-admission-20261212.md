# P10 — closed control-plane execution admission

Scope: one release-authority finding, based on batch-75 head
`da1a4e4af1ebc2b0c2336e3d88be0c8465eae4c8`.
Authority: CTO-RELEASE-CONTROL-PREREQ-006; ADR-007 Amendment 4 sections 7/10;
INV-AUTHZ-152 and the additive INV-AUTHZ-160.

## Cause and sibling sweep

The base execution registry models BUSINESS_HTTP tenant/school entries and
exactly the three PRE_PRINCIPAL ids. All six CONTROL_PLANE_V2_ROUTES entries
are RELEASE_CONTROL / CONTROL_PLANE and are filtered out. This is not specific
to provisioning. The same missing declaration affects:

- POST /api/v1/release-authority/manifests/admit-artifact
- POST /api/v1/release-authority/manifests/admit-profile
- POST /api/v1/release-authority/manifests/transitions
- POST /api/v1/release-authority/manifests/recover
- GET /api/v1/release-authority/intents/:intentId
- POST /api/v1/platform/tenants/provision

The rehearsal's anonymous no-profile requests fail at ingress, before BFF
intake. The positive signed-profile reproducer reveals a second boundary:
with the profile naming provisioning, the real step-up guard runs, but the
undeclared execution still fails before the domain handler. It would be
incorrect to describe that positive-case 503 as occurring before all guards.

## Failing first

Before any production-source edit, from backend:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 npx jest src/release-authority/adr007-control-plane-admission.http.spec.ts --maxWorkers=3

Decisive output:

    Expected: 201
    Received: 503

The five sibling assertions also reported an undefined execution definition.
That initial run additionally found a test-harness error reading the default
Nest exception body as an application-filter envelope; the harness was corrected
without changing production exception handling.

The final regression suite was additionally rerun with all three modified
production files temporarily patched back to HEAD's exact base contents.
`git diff --quiet HEAD -- src/release-authority/release-authority-execution-registry.helper.ts src/release-authority/release-authority-execution-boundary.helper.ts src/release-authority/release-authority-decision.helper.ts`
verified the base before the same Jest command. Output:

    P10 base production files verified: HEAD
    P10 provisioning status=503 step_up_calls=1 domain_calls=0
    Tests:       8 failed, 8 passed, 16 total

Final production contents were restored immediately after that expected failure.

## Fix and boundaries

The installed registry now models only the six exact literal control bindings
whose existing typed entries have the required RELEASE_CONTROL/CONTROL_PLANE,
CONTROL_PLANE authentication, TCB_ONLY and matching control-operation metadata.
A live, unrevoked, tenant-less and school-less BFF principal resolves to the
installed target's runtime CONTROL_PLANE scope. No tenant is fabricated.

The existing signed-profile schema is unchanged. Execution selects the target's
PUBLICATION profile without relabelling execution as tenant/school scope. The
gate additionally requires the verified v2 policy to name the control operation.
The normal profile, channel, dependency, trust, selection, clock and fence checks
remain in force, as do the route's own BFF/CSRF, roles and bound step-up guards.
The point-10 fixture now uses v2 rather than implying that v1 opens a v2 route.

Other control entries, including the separate elevation/MFA prerequisite class,
legacy deny-only routes, callbacks, byte paths and jobs are not added to this
adapter. Registry membership is not an ingress exemption. A profile omitting
provisioning still produces NOT_ENABLED before BFF intake. Provisioning's bound
step-up is still required; the signed profile lifts only the first-school check.
No controller, DTO, release-catalogue entry, generated contract, ratchet or census
pin changes. No contract regeneration or pin movement is requested of integration.

## Mutation and restored passing proof

Mutation: in buildExecutionRegistry, replace
`const controlPlane = isControlPlaneExecution(entry);` with
`const controlPlane = false;`, removing registration while leaving the normal
release gate and every route guard installed. Run the same focused Jest command:

    P10 provisioning status=503 step_up_calls=1 domain_calls=0
    Tests:       8 failed, 8 passed, 16 total

Restore the line, then from backend run:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 npx jest src/release-authority/adr007-control-plane-admission.http.spec.ts --maxWorkers=3 --verbose

Output:

    P10 provisioning status=201 step_up_calls=1 domain_calls=1
    P10 omitted-profile status=503 code=RELEASE_AUTHORITY_UNAVAILABLE intake_calls=0
    Tests:       16 passed, 16 total

The HTTP suite covers the first and subsequent provisioning handler paths;
missing, mismatched and consumed elevations; CSRF and revoked operator grants;
all five sibling routes reaching validation after CONTROL_PLANE admission;
non-BFF, dead/revoked and tenant/school-bound execution identities; the unlisted
control binding; class/metadata and full-catalogue allowlist sweeps; absent target;
and v1 refusal.

## Additional verification

Every heavy command was preceded by the required memory guard and run with nice.
Dependencies were synchronized first with
`pnpm install --frozen-lockfile --prefer-offline` (lockfile already up to date).

From backend, `nice -n 10 npx jest src/release-authority src/common/guards --maxWorkers=3`:

    Test Suites: 115 passed, 115 total
    Tests:       1880 passed, 1880 total

From backend, `nice -n 10 npx jest src/release-authority/adr007-control-plane-admission.http.spec.ts src/domain-persistence/tenant-provisioning-step-up.guard.spec.ts src/domain-persistence/tenant-provisioning-elevation.point10.spec.ts --maxWorkers=3 --detectOpenHandles`:

    Test Suites: 3 passed, 3 total
    Tests:       79 passed, 79 total

An earlier parallel invocation of those three suites passed but emitted a worker
teardown warning. The detectOpenHandles rerun above completed without that warning.
An eslint invocation also timed out at 180 seconds; the subsequent 600-second
allowance completed successfully, with no suppression or code weakening.

From backend,
`NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc -p tsconfig.build.json --noEmit`
completed with exit 0; its chained receipt was:

    P10 backend tsc: PASS

From backend, eslint with `--max-warnings=0` ran on all seven changed TypeScript
files (the HTTP spec, control-plane helper/fixture, decision, boundary, registry
and point-10 spec). Its chained receipt was:

    P10 changed TypeScript eslint: PASS

From the repository root:
`node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs && node scripts/security-inventories.mjs --check`:

    selftest OK: 38 probe and ratchet cases hold
    tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9253 tenant-scoped calls scanned
    security inventories: current

## Limits and integration handoff

This is production-mode local Nest HTTP evidence, not a deployment, canonical
backend coverage receipt, graph admission or a live provider/database/owner-key
ceremony. Provider validation, durable authority/session/grant/elevation stores
and provisioning effects are doubles; the gate, signature checks, BFF policy,
authenticator/intake, SupabaseGuard, RolesGuard, provisioning step-up guard,
execution registry and fence are real. The sibling route probes deliberately
stop at DTO validation, rather than exercising release-control transactions.
Full canonical verification and any owner-approved runtime rehearsal remain with
the integration/release lanes. No live system was used or widened by this change.
