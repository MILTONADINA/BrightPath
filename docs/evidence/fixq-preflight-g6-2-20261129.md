# G6 second pass (fixq-preflight-g6-2, 2026-11-29)

This record replaces the earlier "blocked" note of this file. Clause for G6.3:
INV-TENANCY-001/002/013 (tenant and school predicates on every write; the
session claim is never the authority). Clause for G6.2: INV-VERIFY-001.

## G6.3 invitation acceptance is bound to the invitation tenant

Chain tested: the real `acceptIdentityInvitation` (controller passes
`req.user.tenant_id`, `sub`, `email`; the controller has no path parameter and
the DTO has only `intent_id` and `token`), the real
`roleGrantInvitationPorts.grantOnAcceptance` and the real `writeRoleGrant`,
over the repository's in-memory grant store (`grantStoreFake`) which evaluates
the same where-clauses. The existing accept specs
(identity-US-21.2-US-21.3-invitation-flow, the proof spec) use this double; the
only PGlite spec for the accept chain covers the invitee mirror helper, so this
pass did not add a PGlite proof of the grant write. The transactional roll-back
itself is the database's job; the specs assert the absence of the grant, event,
mirror and acceptance-audit rows, and the in-memory store does not undo the
invitation consumption that a real transaction would roll back.

Reading taken (CTO clarification d): a tenant-less session is NOT refused. The
shipped design (FR-009/FR-019, `identity-invitation-accept.helper.ts`, bind of
a tenant-less profile in the same transaction) lets a tenant-less invitee join
the invitation's own tenant; refusing it would change behaviour no document
asks to change. Case (b) therefore asserts: grant only for the invitation's
tenant and school, the profile is bound to the invitation's tenant, and a
tenant-less claim whose stored profile already belongs to another tenant is
refused as an unknown token.

Verdicts per case, on the code as it was:

- (a) tenant A invitation, tenant B session: ENFORCED. `wrongTenant` in
  `acceptanceRefusalReason` (identity-invitation-accept.helper.ts:125-126, 135)
  refuses before any transaction; same 409 body as an unknown token.
- (b) tenant-less session: ENFORCED for the bind (helper:249-258 binds with a
  predicate `OR tenant null / tenant = invitation tenant`).
- (b2) session claims tenant A but the STORED profile belongs to tenant B:
  DEFECT. The session claim was trusted; nothing read the profile, and
  `grantOnAcceptance` did not check the grantee's tenant (unlike
  `issueRoleGrant`, which calls `assertGranteeInTenant`). A role grant for a
  tenant-B principal was written in tenant A and the invitation was consumed.
- (c) body or path naming tenant B: ENFORCED. The lookup key is the token
  hash only (helper:173-175), every tenant and school used afterwards is read
  from the stored row (helper:223-290); the global pipe refuses a body that
  names `tenant_id` or `organization_id`.
- (d) school 1 invitation granting school 2: ENFORCED. The grant's
  `organization_id` is the row's (helper:277); an inviter who administers only
  school 2 fails `grantorAuthorized` and is refused.

Fix (lowest layer first):
1. `role-grant-invitation.ports.ts`: `grantOnAcceptance` now calls
   `assertGranteeInTenant(tx, tenantId, subjectId)` before the write, so the
   grant write itself predicates the grantee's tenant (a refusal answers null,
   the acceptance rolls back).
2. `identity-invitation-accept.helper.ts`: for a session that carries a tenant,
   the transaction now reads the stored profile with `tenant_id = invitation
   tenant`; no row throws `TenantMembershipLost`, which is answered with the
   generic refusal (`wrong_tenant` internally). Without this, layer 1 alone
   would have answered the distinguishable RELEASE.OPERATION.DISABLED.

Specs added: `identity-invitation-accept.tenant-binding.spec.ts` (8 cases),
`role-grant-invitation.ports.spec.ts` (direct assertion in the grant port's own
spec: other-tenant grantee, other-tenant id, school of another tenant). Two
existing specs were adjusted for the new read: the self-grant proof now seeds
the inviter's profile in the tenant, the mocked-helper cov spec registers
`assertGranteeInTenant`; no assertion was deleted.

Sweep (accept/redeem paths under identity and auth):
- identity-invitation-guardian-binding.helper.ts: predicates `tenant_id` and
  `user_id: null` on the party update; runs in the same transaction, now also
  behind the profile-tenant read. Clean.
- identity-invitation-accept-user-mirror.helper.ts: tenant in the read
  predicate, never rehomes. Clean.
- identity-invitation-tenant-open.helper.ts: reads the row's tenant. Clean.
- auth/web-ceremonies/invitation-setup.helper.ts: creates the tenant-less
  profile; the tenant is bound only by the accept path above. Clean.
- onboarding-principal-invitation.helper.ts (outside the named grep, same
  shape): tenant from the invitation row. Clean.
- the other files the grep lists (custody, MFA, impersonation, threat
  helpers) use "accept" in a non-invitation sense and are not accept/redeem
  paths for invitations.

Wire shape: unchanged. OpenAPI and the Dart SDK were not regenerated.

Checks run for G6.3 (backend, this tree):
- the two specs: 17 passed, 17 total; the identity and role-grants folders ran
  once: 923 passed, 6 failed; the 6 failures were the two specs adjusted above
  (fixed, then 17 passed together) and role-grants-candidates.spec.ts, which
  timed out at 60 s under a host load average above 100 and does not import
  the invitation code (second run alone: 2 timeouts, 18 passed); not proven
  unrelated by a run at HEAD, so it stays open.
- `npm run build` ended with both PASS lines (artifact and catalogue).
- prettier and eslint --max-warnings=0 clean on the six files.
- vacuous ratchet PASS; spec traceability PASS; gitleaks no leaks; forbidden
  cast count 0.
- semgrep ratchet did NOT pass: "Semgrep scan errors: 1 (baseline 0)", a
  timeout scanning backend/src/financial/financial.service.spec.ts, a file this
  pass did not touch; load-induced, rerun needed on a quiet host.
- `node scripts/check-ratchet-maintenance-policy.mjs | tail -1` does NOT print
  PASS on this tree: it lists seven unregistered maintenance paths
  (scripts/masterpiece/control_plane.py, graph_blueprint_capture.py,
  graph_ge_bridge.py, graph_generated.py, loop.py, scripts/mpesa-mutation-proof.py,
  scripts/semgrep-baseline.py), none of which this pass changed. Not fixed here
  (registering ratchet maintenance paths is a policy decision for the CTO).

## G6.2 remaining gate scripts

Done this pass, one commit each, hostile fixture must fail, clean must pass,
mutation proven (test disabled -> SELFTEST FAIL, restored -> SELFTEST PASS):
check-react-router-rsc-exposure.mjs [7b], check-migration-order.mjs [69],
check-declared-paths-exist.py [67], check-portal-csp.mjs [29],
test-portal-vitest-discovery.mjs [21]. Inventory:
"INVENTORY: INV-VERIFY-001 — 21 of 140 checker invocations (19 scripts) have no
in-gate mutation proof (--selftest)" (was 26 of 135, 24 scripts).

Not done (19 scripts; the host load made each script cost many minutes, and
the job stopped here rather than ship unproven selftests): code-quality-subgates.py
[5], portal-typecheck-ratchet.sh [9] (needs a stubbed pnpm/tsc and a fixture repo
layout), validate-mpesa-allowlist.sh [12] (needs the pinned Deno),
test-flutter-workflow-guards.sh [22], the five test-*.py guards [30],
check-masterpiece-lifecycle.mjs, build_blueprint_task_catalog.py,
blueprint_reconciliation.py [41], scan-edge-unchecked-writes.mjs [45],
reachability.py, loop.py --self-test, loop.py status [48],
secret-canary-scan.mjs [76], check-supply-chain-exceptions.mjs [77], sbom.mjs
[79], check-container-iac-scan.mjs [81]. No script was found vacuous so far;
no fixture was written for these, so no vacuity verdict exists for them.

## G6.6 independent reviewer

Nothing to build. The reviewer is a fresh-context review job the CTO
dispatches on the candidate; its report must live under docs/evidence/ and be
cited from docs/release/V1_PREFLIGHT_EVIDENCE.md; an owner signature, where
the row asks for one, lives under docs/product/owner-decisions/. This record
is not that review and claims no independent review.

## Verdicts

G6.3: the four requested cases are now proven by spec; one real defect (case b2)
was found, fixed and mutation-proven. Row stays PARTIAL until the semgrep
ratchet and the full canonical backend run pass on a quiet host.
G6.2: PARTIAL, 19 scripts remain. G6.6: unchanged, awaiting the CTO's review job.
Wire shape: no change; backend/openapi.json and the Dart SDK were not regenerated.
