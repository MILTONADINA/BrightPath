# Portal Sentry SDK compatibility maintenance specification

Status: prospective maintenance requirement and declaration, awaiting independent semantic acceptance and canonical task publication. No completion, telemetry activation, provider approval or release is claimed.

## PORTAL-SENTRY-SDK-COMPAT-001

The configured production reporter must use the public API of the frozen @sentry/browser10.69.0 SDK to set severity before capture. Preserve low→info, medium→warning, high→error, critical→fatal and existing fallback error; preserve context fields, capture before backend audit, absent-context behavior, development behavior, ignored-error refusal and contained reporting failure. Replace the nonexistent top-level setLevel with getCurrentScope().setLevel. Dependencies, baselines, compiler scope, initialization, transmission policy and scope lifetime remain unchanged.

BP-CRASH-EVENT-001 and BP-CRASH-DIAGNOSTICS-001 remain separate requirements with their full privacy/provider/retention/routing/kill-switch obligations. This repair does not satisfy or supersede them. Tests use synthetic inputs, actual SDK scope exports, mocked initialization/capture transport and a mocked backend; they cannot authorize real telemetry.

## Acceptance cases

Each exact case below must pass on the corrected reporter. The four severity cases must fail on the retained original reporter, establishing the concrete swallowed-error path. No mocked top-level setLevel, suppressed diagnostic or broadened baseline may substitute for the real frozen API.

### PORTAL-SENTRY-SDK-COMPAT-AC-001

Require low is info. Observe the actual scope at capture, the exact error and context, and one later backend audit call. Execution identity: `VITEST-CASE apps/portal/src/tests/lib/monitoring/portal-sentry-sdk-contract.test.ts::frozen Sentry reporter compatibility captures low severity using the actual current scope`.

### PORTAL-SENTRY-SDK-COMPAT-AC-002

Require medium is warning. Observe the actual scope at capture, the exact error and context, and one later backend audit call. Execution identity: `VITEST-CASE apps/portal/src/tests/lib/monitoring/portal-sentry-sdk-contract.test.ts::frozen Sentry reporter compatibility captures medium severity using the actual current scope`.

### PORTAL-SENTRY-SDK-COMPAT-AC-003

Require high is error. Observe the actual scope at capture, the exact error and context, and one later backend audit call. Execution identity: `VITEST-CASE apps/portal/src/tests/lib/monitoring/portal-sentry-sdk-contract.test.ts::frozen Sentry reporter compatibility captures high severity using the actual current scope`.

### PORTAL-SENTRY-SDK-COMPAT-AC-004

Require critical is fatal. Observe the actual scope at capture, the exact error and context, and one later backend audit call. Execution identity: `VITEST-CASE apps/portal/src/tests/lib/monitoring/portal-sentry-sdk-contract.test.ts::frozen Sentry reporter compatibility captures critical severity using the actual current scope`.

### PORTAL-SENTRY-SDK-COMPAT-AC-005

Require absent context leaves the cleared scope level unset and still captures/audits. Execution identity: `VITEST-CASE apps/portal/src/tests/lib/monitoring/portal-sentry-sdk-contract.test.ts::frozen Sentry reporter compatibility captures absent context without assigning a severity`.

### PORTAL-SENTRY-SDK-COMPAT-AC-006

Require development skips SDK initialization/capture but preserves backend audit. Execution identity: `VITEST-CASE apps/portal/src/tests/lib/monitoring/portal-sentry-sdk-contract.test.ts::frozen Sentry reporter compatibility keeps development capture disabled and backend audit intact`.

### PORTAL-SENTRY-SDK-COMPAT-AC-007

Require ignored errors stop before capture and audit. Execution identity: `VITEST-CASE apps/portal/src/tests/lib/monitoring/portal-sentry-sdk-contract.test.ts::frozen Sentry reporter compatibility ignores filtered errors before SDK capture and backend audit`.

### PORTAL-SENTRY-SDK-COMPAT-AC-008

Require capture failure remains contained and cannot claim subsequent backend audit. Execution identity: `VITEST-CASE apps/portal/src/tests/lib/monitoring/portal-sentry-sdk-contract.test.ts::frozen Sentry reporter compatibility contains a capture failure without claiming a backend audit`.

All cases also require the unchanged complete app/E2E/Stripe compiler ratchet: full source membership, no new/increased diagnostic identity, no skips/abnormal exit, and unchanged dependencies, baseline and configuration. The focused private recipe is useful evidence, not a replacement for the complete code-owned CANONICAL-WEB-V1 runner or independent completion.

## PRODUCT-D3-PORTAL-SENTRY-SDK-COMPAT::approved_spec

This source is the exact proposed semantic subject. Only a separately admitted independent semantic receipt can make it effective; this field name is not approval.

## PRODUCT-D3-PORTAL-SENTRY-SDK-COMPAT::outcome

Configured reporter uses the frozen public Scope API and preserves the existing capture and audit sequence.

## PRODUCT-D3-PORTAL-SENTRY-SDK-COMPAT::decision

Bounded engineering maintenance only; exact write ceiling is reporter.ts and the dedicated SDK compatibility regression. Existing crash/privacy outcomes remain open independently.

## PRODUCT-D3-PORTAL-SENTRY-SDK-COMPAT::verification

Run the eight exact cases and existing fourteen reporter cases using an offline immutable image; prove original failure first, then candidate success, then unchanged full ratchet. Canonical completion still needs the admitted full CANONICAL-WEB-V1 execution and independent review.

## PRODUCT-D3-PORTAL-SENTRY-SDK-COMPAT::production_signal

No live signal is asserted. Any later production use requires its separate profile/provider/privacy authority; capture/audit failure and type incompatibility are maintenance signals only.

## PRODUCT-D3-PORTAL-SENTRY-SDK-COMPAT::recovery

Keep exact before/after hashes; restore only a file still matching the admitted after-image. Preserve unrelated edits and original failed evidence; stop on any unexpected failure without widening gates.

