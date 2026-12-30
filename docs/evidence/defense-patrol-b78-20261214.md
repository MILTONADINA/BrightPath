# Batch 78 sibling sweep — INV-VERIFY-013

Scope: defensive source review and bounded Jest attacks. CONFIRMED below means
reproduced through the actual helpers with the existing predicate-evaluating
in-memory grant store, not a PostgreSQL concurrency or live HTTP proof.
The attack spec deliberately remains failing; this report does not close SEC-124.

## Merge inventory

  evidence_command [R1]: git log --oneline 2c5b79d040..92b7e80ed9
  evidence_log_line: 92b7e80ed9 Merge pull request #912 from MILTONADINA/feature/batch78-section11

92b7e80ed9 Merge pull request #912 from MILTONADINA/feature/batch78-section11
f73af7f0df fix(role-grants): platform principal mirror reads only tenant-less rows (INV-TENANCY-001)
19347b5d5b test(release-authority): control-plane admission refusals are the typed INV-SEC-263 refusal
5e17337266 test(release-authority): model the columns the platform bootstrap now reads and writes
b22748a6e4 fix(release-authority): measure the typed admission-refusal helper in its engine component
903d06f2c5 fix(role-grants): a PLATFORM grant is issued only to a tenant-less account (INV-AUTHZ-174)
b8d4d04f4e chore(derived): regenerate generated files from the current sources (O14)
3e01616154 fix(domain-persistence): first-school provisioning is authorized from the grant store, not a role label (INV-AUTHZ-173)
b5bfe9a1cc docs(runbook): restore the password field in the shared elevate helper
d2d942841f Merge dev 2c5b79d040 (batch 77 merge) into batch 78
6a63445218 docs(runbook): section 12 practice provisioning action; call() returns its code
49c6f36ba2 chore(derived): regenerate generated files from the current sources (O14)
fb0b426092 fix(release-authority): admission refusals are typed refusals, not the unavailable 503 (INV-SEC-263)
1921619e27 docs(runbook): step-up diagnostic captures release-authority denial tokens
63927cb1da docs(runbook): Appendix A runs scheduler jobs in a one-shot container
59ef8b324d docs(runbook): Appendix A practice stack keeps the provider-edge budget guard
3307e1fee4 docs(runbook): Appendix A step-up sends its bound operation
1fce2ca80b Revert "docs(catalogue): control_plane_pending_elevations reason names production-only helper access"
75cc7861a9 docs(catalogue): control_plane_pending_elevations reason names production-only helper access
c57353320c chore(derived): regenerate generated files from the current sources (O14)
e9e016bd38 fix(auth): section-11 step-up blockers found by the hosted-runbook trial
14296620dd chore(scripts): one-step new-table checklist (check-new-table.mjs)
  evidence_command [R2]: git diff --stat 2c5b79d040..92b7e80ed9
  evidence_log_line:  44 files changed, 2413 insertions(+), 81 deletions(-)

The complete stat and commit bodies are preserved in the companion command log.
Historical proof paragraphs in commit bodies are historical statements, not
claims that those gates ran during this patrol.

## Security-fix shapes and reviewed supporting commits

1. e9e016bd38 / INV-AUTHZ-172: operator grant writers assumed a profile/grant
   implied the users mirror consumed by the authorization snapshot; a missing
   mirror instead made the operator inactive/revoked.
  evidence_command [R3]: git log --format='%h %s%n%b' 2c5b79d040..92b7e80ed9 --no-merges
  evidence_log_line: inactive and revoked and the control-plane prerequisite admission refused

2. e9e016bd38 / INV-SEC-262: an assurance-raising handle rotation invalidated
   the held CSRF proof without returning the new proof on the rotating response;
   status was unavailable before release admission.
  evidence_command [R3]: git log --format='%h %s%n%b' 2c5b79d040..92b7e80ed9 --no-merges
  evidence_log_line: handle; the new CSRF value had no admitted carrier before activation

3. fb0b426092 / INV-SEC-263: a transport trusted a REFUSED outcome to contain
   code, while admission returned findings, disguising an expected refusal as
   unavailable and losing its diagnostic cause.
  evidence_command [R3]: git log --format='%h %s%n%b' 2c5b79d040..92b7e80ed9 --no-merges
  evidence_log_line: outcome carrying a code, and the store refuses with findings, so every

4. 3e01616154 / INV-AUTHZ-173: provisioning required a legacy user_roles label
   that bootstrap did not issue, rather than accepting the live grant-store
   authority; seeded-label fixtures hid the fail-closed availability defect.
  evidence_command [R3]: git log --format='%h %s%n%b' 2c5b79d040..92b7e80ed9 --no-merges
  evidence_log_line: RolesGuard required platform_admin from user_roles; the product's operator

5. 903d06f2c5 / SEC-123 / INV-AUTHZ-174: issuance and local bootstrap trusted
   active/unarchived profile status without requiring a tenant-less grantee,
   allowing school identities to acquire PLATFORM authority.
  evidence_command [R3]: git log --format='%h %s%n%b' 2c5b79d040..92b7e80ed9 --no-merges
  evidence_log_line: grantee, including a tenant-bound school account. Every live PLATFORM-grant

6. f73af7f0df / INV-TENANCY-001: identity attachment read profile/users by id
   and users by email without a tenant predicate before collision handling.
  evidence_command [R3]: git log --format='%h %s%n%b' 2c5b79d040..92b7e80ed9 --no-merges
  evidence_log_line: profiles and public_users by id and public_users by e-mail with no tenant

Supporting security-related commits (no new independent hole shape):
  b22748a6e4 adds the admission-failure helper to the measured engine closure;
  19347b5d5b updates admission-refusal assertions to the typed refusal;
  5e17337266 aligns the release-control database fixture with mirror columns.
  evidence_command [R1]: git log --oneline 2c5b79d040..92b7e80ed9
  evidence_log_line: b22748a6e4 fix(release-authority): measure the typed admission-refusal helper in its engine component
  evidence_command [R1]: git log --oneline 2c5b79d040..92b7e80ed9
  evidence_log_line: 19347b5d5b test(release-authority): control-plane admission refusals are the typed INV-SEC-263 refusal
  evidence_command [R1]: git log --oneline 2c5b79d040..92b7e80ed9
  evidence_log_line: 5e17337266 test(release-authority): model the columns the platform bootstrap now reads and writes

Runbook-only security-adjacent changes were also included in the merge inventory:
  3307e1fee4 carries the bound operation into step-up;
  59ef8b324d retains the provider-edge budget service;
  63927cb1da isolates scheduler resource usage from the running server;
  1921619e27 improves denial-token diagnostics.
These descriptions are from commit subjects/bodies, not executed deployments.
  evidence_command [R1]: git log --oneline 2c5b79d040..92b7e80ed9
  evidence_log_line: 3307e1fee4 docs(runbook): Appendix A step-up sends its bound operation
  evidence_command [R1]: git log --oneline 2c5b79d040..92b7e80ed9
  evidence_log_line: 59ef8b324d docs(runbook): Appendix A practice stack keeps the provider-edge budget guard
  evidence_command [R1]: git log --oneline 2c5b79d040..92b7e80ed9
  evidence_log_line: 63927cb1da docs(runbook): Appendix A runs scheduler jobs in a one-shot container
  evidence_command [R1]: git log --oneline 2c5b79d040..92b7e80ed9
  evidence_log_line: 1921619e27 docs(runbook): step-up diagnostic captures release-authority denial tokens

## Searches and call-site decisions

The companion .commands.log records full commands and outputs under R1–R3,
S1–S6, E1–E5, T1–T5 and L1. Search coverage is bounded by these literal queries,
not a claim of exhaustive absence of vulnerabilities.

Mirror/PLATFORM writers and tenant scope (shapes 1, 5, 6): S3 searches backend/src,
deploy/selfhost and supabase/functions for PLATFORM scope and both mirror/bootstrap
helpers; E1 traces the two affected writers into the mirror; E2 inspects the
hosted script's profile and users locking. Read the entire mirror, local
bootstrap, API issuer, release-owner writer, resolver and predicate-aware fixture,
and the hosted bootstrap transaction through mirror/grant insertion.
  evidence_command [S3]: git grep -n -E 'ensurePlatformPrincipalMirror|writeBootstrapReleaseOwner|scope_kind: .PLATFORM.' -- backend/src deploy/selfhost supabase/functions ':!*.spec.ts' ':!*.test.*' ':!*_test.ts'
  evidence_log_line: backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts:113:    const mirror = await ensurePlatformPrincipalMirror(raw, input.principalId);
  evidence_command [E1]: git grep -n -E 'if \(!profile\)|tenant_id: null|profiles.findUnique' -- backend/src/auth/role-grants/platform-principal-mirror.helper.ts; git grep -n -E 'profiles.findUnique|tenant_id !== null|ensurePlatformPrincipalMirror|access_grants.create' -- backend/src/auth/role-grants/platform-grant-issue.helper.ts backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts
  evidence_log_line: backend/src/auth/role-grants/platform-principal-mirror.helper.ts:45:  if (!profile) return null;
  evidence_command [E2]: git grep -n -E 'FOR UPDATE|SELECT 1 FROM public.users WHERE email' -- backend/scripts/bootstrap-hosted-operator.mjs; git grep -n -E 'csrfToken|Set-Cookie' -- backend/src/auth/bff-web-session.response.ts; git grep -n -E 'role label|user_roles|platformGranted' -- backend/src/cohort-profiles/cohort-profiles-access.service.ts; git grep -n -E 'label|empty|denied by default' -- backend/src/release-control/release-control-capability.helper.ts
  evidence_log_line: backend/scripts/bootstrap-hosted-operator.mjs:110:      'SELECT tenant_id, school_id, organization_id, status, archived_at FROM public.profiles WHERE id = $1::uuid FOR UPDATE',

  CONFIRMED: the first-tenant-binding interleaving below bypasses both repaired
  writers (SEC-124). It also recreates shape 1: authority is written with no
  mirror. The hosted bootstrap is not this same existing-profile race candidate:
  its profile read has FOR UPDATE. This was source inspection, not execution.
  evidence_command [E2]: git grep -n -E 'FOR UPDATE|SELECT 1 FROM public.users WHERE email' -- backend/scripts/bootstrap-hosted-operator.mjs; git grep -n -E 'csrfToken|Set-Cookie' -- backend/src/auth/bff-web-session.response.ts; git grep -n -E 'role label|user_roles|platformGranted' -- backend/src/cohort-profiles/cohort-profiles-access.service.ts; git grep -n -E 'label|empty|denied by default' -- backend/src/release-control/release-control-capability.helper.ts
  evidence_log_line: backend/scripts/bootstrap-hosted-operator.mjs:110:      'SELECT tenant_id, school_id, organization_id, status, archived_at FROM public.profiles WHERE id = $1::uuid FOR UPDATE',

  UNCONFIRMED: hosted bootstrap users reads still have no tenant predicate in
  the SQL text, analogous to shape 6. Read id/email lookup, tenant/status refusal
  and insert; no failing attack was run against this .mjs database path under
  the no-database-runner constraint. This is a review question, not a confirmed
  disclosure or newly assigned SEC id.
  evidence_command [E2]: git grep -n -E 'FOR UPDATE|SELECT 1 FROM public.users WHERE email' -- backend/scripts/bootstrap-hosted-operator.mjs; git grep -n -E 'csrfToken|Set-Cookie' -- backend/src/auth/bff-web-session.response.ts; git grep -n -E 'role label|user_roles|platformGranted' -- backend/src/cohort-profiles/cohort-profiles-access.service.ts; git grep -n -E 'label|empty|denied by default' -- backend/src/release-control/release-control-capability.helper.ts
  evidence_log_line: backend/scripts/bootstrap-hosted-operator.mjs:145:      'SELECT tenant_id, status, deleted_at FROM public.users WHERE id = $1::uuid FOR UPDATE',
  evidence_command [E2]: git grep -n -E 'FOR UPDATE|SELECT 1 FROM public.users WHERE email' -- backend/scripts/bootstrap-hosted-operator.mjs; git grep -n -E 'csrfToken|Set-Cookie' -- backend/src/auth/bff-web-session.response.ts; git grep -n -E 'role label|user_roles|platformGranted' -- backend/src/cohort-profiles/cohort-profiles-access.service.ts; git grep -n -E 'label|empty|denied by default' -- backend/src/release-control/release-control-capability.helper.ts
  evidence_log_line: backend/scripts/bootstrap-hosted-operator.mjs:158:        'SELECT 1 FROM public.users WHERE email = $1',

  No new resolver finding: profile-liveness reads remain broader than tenant-less
  scope, but the SEC-123 commit explicitly preserves them for recovery ceilings.
  Do not "fix" this by narrowing the read without reviewing recovery authority.
  evidence_command [E5]: git grep -n -E 'where: \{ id: \{ in: ids|select: \{ id: true, status|return .platform_operator.' -- backend/src/auth/role-grants/role-grant.resolver.ts backend/src/auth/role-grants/role-grant-rules.helper.ts
  evidence_log_line: backend/src/auth/role-grants/role-grant.resolver.ts:201:    where: { id: { in: ids } },
  evidence_command [R3]: git log --format='%h %s%n%b' 2c5b79d040..92b7e80ed9 --no-merges
  evidence_log_line: The live grant reads are deliberately unchanged: narrowing them made a

CSRF rotation (shape 2): S1 searches all three requested roots for cookie/rotation
producers and sinks. Read custody grant/recording and each rotating controller,
plus issueSession/rotateSession/status and the deployment web-session client.
S5 had no exact backend-helper matches in deployment/Edge; S6 broadened to
csrf/rotate/PLATFORM/outcome. Normal issueSession returns the new proof, while
the deployment client adopts it when supplied. None found for the exact missing
CSRF-carrier shape in the inspected producers; existing rotation regression
suite is included in T2.
  evidence_command [S1]: git grep -n -E 'writeMfaHandleCookie|recordMfaHandleRotation|sessionCookie\(|rotateHandle' -- backend/src deploy/selfhost supabase/functions ':!*.spec.ts' ':!*.test.*' ':!*_test.ts'
  evidence_log_line: backend/src/auth/web-ceremonies/elevation-ceremony.controller.ts:95:    const csrfToken = writeMfaHandleCookie(ctx, this.runtime.policy, res);
  evidence_command [E2]: git grep -n -E 'FOR UPDATE|SELECT 1 FROM public.users WHERE email' -- backend/scripts/bootstrap-hosted-operator.mjs; git grep -n -E 'csrfToken|Set-Cookie' -- backend/src/auth/bff-web-session.response.ts; git grep -n -E 'role label|user_roles|platformGranted' -- backend/src/cohort-profiles/cohort-profiles-access.service.ts; git grep -n -E 'label|empty|denied by default' -- backend/src/release-control/release-control-capability.helper.ts
  evidence_log_line: backend/src/auth/bff-web-session.response.ts:79:    csrfToken: runtime.policy.csrfToken(session.handle),
  evidence_command [S6]: git grep -n -E 'csrf|rotate|PLATFORM|access_grants|platform_operator|outcome|REFUSED' -- deploy/selfhost/seed/web-session-client.mjs supabase/functions/_shared/test-connection-auth.ts supabase/functions/cleanup-test-users/authorization.ts
  evidence_log_line: deploy/selfhost/seed/web-session-client.mjs:22:    if (typeof data?.csrfToken === 'string' && session.cookie) session.csrf = data.csrfToken;

  UNCONFIRMED related ordering concern: issueSession publishes Set-Cookie before
  deriving CSRF, unlike the repaired MFA helper. Source trace only; no reachable
  real CSRF-derivation failure with an authentic generated handle was established,
  so this is not reported as a security exploit or failing attack.
  evidence_command [E2]: git grep -n -E 'FOR UPDATE|SELECT 1 FROM public.users WHERE email' -- backend/scripts/bootstrap-hosted-operator.mjs; git grep -n -E 'csrfToken|Set-Cookie' -- backend/src/auth/bff-web-session.response.ts; git grep -n -E 'role label|user_roles|platformGranted' -- backend/src/cohort-profiles/cohort-profiles-access.service.ts; git grep -n -E 'label|empty|denied by default' -- backend/src/release-control/release-control-capability.helper.ts
  evidence_log_line: backend/src/auth/bff-web-session.response.ts:74:    'Set-Cookie',
  evidence_command [E2]: git grep -n -E 'FOR UPDATE|SELECT 1 FROM public.users WHERE email' -- backend/scripts/bootstrap-hosted-operator.mjs; git grep -n -E 'csrfToken|Set-Cookie' -- backend/src/auth/bff-web-session.response.ts; git grep -n -E 'role label|user_roles|platformGranted' -- backend/src/cohort-profiles/cohort-profiles-access.service.ts; git grep -n -E 'label|empty|denied by default' -- backend/src/release-control/release-control-capability.helper.ts
  evidence_log_line: backend/src/auth/bff-web-session.response.ts:79:    csrfToken: runtime.policy.csrfToken(session.handle),

Label gates (shape 4): S2 searches lifecycle, legacy release-control, Edge
platform authorization and the deployment seed; the earlier broad platform-role
search covered the three requested roots. Read both release-control controllers,
cohort platform capability access, legacy capability gate, RolesGuard and the
Edge connection-test role lookup. New provisioning read/write use SkipRoles;
legacy release-control and Edge still use legacy labels.
  evidence_command [S2]: git grep -n -E 'platform_admin|platform_operator|Roles\(' -- backend/src/domain-persistence/tenant-platform-lifecycle.controller.ts backend/src/release-control/release-control.controller.ts supabase/functions/_shared/test-connection-auth.ts deploy/selfhost/seed/synthetic-seed.sql
  evidence_log_line: backend/src/domain-persistence/tenant-platform-lifecycle.controller.ts:84:  @SkipRoles()
  evidence_command [S2]: git grep -n -E 'platform_admin|platform_operator|Roles\(' -- backend/src/domain-persistence/tenant-platform-lifecycle.controller.ts backend/src/release-control/release-control.controller.ts supabase/functions/_shared/test-connection-auth.ts deploy/selfhost/seed/synthetic-seed.sql
  evidence_log_line: backend/src/release-control/release-control.controller.ts:60:@Roles(UserRole.PLATFORM_ADMIN)
  evidence_command [S6]: git grep -n -E 'csrf|rotate|PLATFORM|access_grants|platform_operator|outcome|REFUSED' -- deploy/selfhost/seed/web-session-client.mjs supabase/functions/_shared/test-connection-auth.ts supabase/functions/cleanup-test-users/authorization.ts
  evidence_log_line: supabase/functions/_shared/test-connection-auth.ts:229:    .in("role", [...PLATFORM_ADMIN_ROLE_VALUES]);

  UNCONFIRMED / already documented: legacy release-control has the same role-label
  front gate, but its operation capabilities are denied by default and require
  a separate authority decision. No attack demonstrating an enabled authorized
  journey was run; no new confirmed sibling is claimed. Edge connection tests
  similarly need authority/deployment and runner review; source read only, no
  Deno or network execution. Synthetic platform_admin seed rows are fixtures,
  not evidence that production bootstrap creates that label.
  evidence_command [E4]: git grep -n -E 'found the same label-only|decision, so they stay listed|INV-AUTHZ-173' -- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md
  evidence_log_line: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:18815:found the same label-only gate on the five catalogued `release-control` routes
  evidence_command [E4]: git grep -n -E 'found the same label-only|decision, so they stay listed|INV-AUTHZ-173' -- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md
  evidence_log_line: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:18820:decision, so they stay listed as open rather than being rewired here.
  evidence_command [E2]: git grep -n -E 'FOR UPDATE|SELECT 1 FROM public.users WHERE email' -- backend/scripts/bootstrap-hosted-operator.mjs; git grep -n -E 'csrfToken|Set-Cookie' -- backend/src/auth/bff-web-session.response.ts; git grep -n -E 'role label|user_roles|platformGranted' -- backend/src/cohort-profiles/cohort-profiles-access.service.ts; git grep -n -E 'label|empty|denied by default' -- backend/src/release-control/release-control-capability.helper.ts
  evidence_log_line: backend/src/release-control/release-control-capability.helper.ts:13: * decides OWNER-GRANT-001, so every operation below is denied by default.
  evidence_command [S2]: git grep -n -E 'platform_admin|platform_operator|Roles\(' -- backend/src/domain-persistence/tenant-platform-lifecycle.controller.ts backend/src/release-control/release-control.controller.ts supabase/functions/_shared/test-connection-auth.ts deploy/selfhost/seed/synthetic-seed.sql
  evidence_log_line: deploy/selfhost/seed/synthetic-seed.sql:51:  (1, 'synthetic.operator@example.org',  'Synthetic Platform Operator',  'platform_admin', NULL,                   :'seed_pw_operator'),

Typed refusals (shape 3): broad findings/REFUSED search in release-authority,
then S4/E3 trace sibling transition, lookup, revocation and cohort producers
through controlEffect. Read control service/transport and complete cohort-change
and revocation helpers. Inspected sibling outcomes carry code alongside findings;
none found for the findings-only admission/transport mismatch in those paths.
S5/S6 provide deployment/Edge negative/broadened shape searches, not proof of
all external error contracts. T2 exercises the repaired admission contract.
  evidence_command [E3]: git grep -n -E "code: '|findings:|outcome: 'REFUSED'" -- backend/src/release-authority/release-authority-cohort-change.helper.ts backend/src/release-authority/release-authority-revocation.helper.ts backend/src/release-authority/release-authority-store-transition.helper.ts backend/src/release-authority/release-authority-store.service.ts
  evidence_log_line: backend/src/release-authority/release-authority-cohort-change.helper.ts:60:      code: 'DOCUMENT_INVALID',
  evidence_command [E3]: git grep -n -E "code: '|findings:|outcome: 'REFUSED'" -- backend/src/release-authority/release-authority-cohort-change.helper.ts backend/src/release-authority/release-authority-revocation.helper.ts backend/src/release-authority/release-authority-store-transition.helper.ts backend/src/release-authority/release-authority-store.service.ts
  evidence_log_line: backend/src/release-authority/release-authority-revocation.helper.ts:104:      code: 'DOCUMENT_INVALID',
  evidence_command [E3]: git grep -n -E "code: '|findings:|outcome: 'REFUSED'" -- backend/src/release-authority/release-authority-cohort-change.helper.ts backend/src/release-authority/release-authority-revocation.helper.ts backend/src/release-authority/release-authority-store-transition.helper.ts backend/src/release-authority/release-authority-store.service.ts
  evidence_log_line: backend/src/release-authority/release-authority-store-transition.helper.ts:224:          code: 'INTENT_CONFLICT',
  evidence_command [S4]: git grep -n -E "outcome: 'REFUSED'|controlAdmissionOutcome" -- backend/src/release-authority/release-authority-control.service.ts backend/src/release-authority/release-authority-cohort-change.helper.ts backend/src/release-authority/release-authority-revocation.helper.ts backend/src/release-authority/release-authority-store-transition.helper.ts backend/src/release-authority/release-authority-store.service.ts
  evidence_log_line: backend/src/release-authority/release-authority-control.service.ts:90:    return controlAdmissionOutcome(out);

## CONFIRMED failing attack: SEC-124 (not a novel ledger id)

Source locations:
  backend/src/auth/role-grants/platform-principal-mirror.helper.ts:45
  backend/src/auth/role-grants/platform-grant-issue.helper.ts:136,164–166
  backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts:98,113–122

Shape: initial profile eligibility is trusted after an intervening first tenant
binding; the scoped mirror re-read misses that now-tenant-bound profile and
returns null (success), so the callers still create PLATFORM grant/audit effects.
  evidence_command [E1]: git grep -n -E 'if \(!profile\)|tenant_id: null|profiles.findUnique' -- backend/src/auth/role-grants/platform-principal-mirror.helper.ts; git grep -n -E 'profiles.findUnique|tenant_id !== null|ensurePlatformPrincipalMirror|access_grants.create' -- backend/src/auth/role-grants/platform-grant-issue.helper.ts backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts
  evidence_log_line: backend/src/auth/role-grants/platform-principal-mirror.helper.ts:45:  if (!profile) return null;
  evidence_command [E1]: git grep -n -E 'if \(!profile\)|tenant_id: null|profiles.findUnique' -- backend/src/auth/role-grants/platform-principal-mirror.helper.ts; git grep -n -E 'profiles.findUnique|tenant_id !== null|ensurePlatformPrincipalMirror|access_grants.create' -- backend/src/auth/role-grants/platform-grant-issue.helper.ts backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts
  evidence_log_line: backend/src/auth/role-grants/platform-grant-issue.helper.ts:166:    const grant = (await tx.access_grants.create({
  evidence_command [E1]: git grep -n -E 'if \(!profile\)|tenant_id: null|profiles.findUnique' -- backend/src/auth/role-grants/platform-principal-mirror.helper.ts; git grep -n -E 'profiles.findUnique|tenant_id !== null|ensurePlatformPrincipalMirror|access_grants.create' -- backend/src/auth/role-grants/platform-grant-issue.helper.ts backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts
  evidence_log_line: backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts:122:    const grant = await tx.access_grants.create({

Attack artifact:
  backend/src/auth/role-grants/b78-patrol-platform-binding-race.spec.ts:75
  issuance assertion :89; bootstrap assertion :106.

The seam returns the original fixture's projected eligibility result and then
sets the stored profile tenant before the actual helper's next read. The scoped
re-read is asserted to have occurred. Both tests invoke the production writers,
mirror and grant-store predicates; neither mocks a refusal/grant decision.
Stationary tenant-less issuance/bootstrap controls exercise the same fixtures.
These are deterministic interleaving unit attacks, not real SQL locking proofs.

Observed issuance: GRANTED, one new grant and one audit, no mirror.
Observed bootstrap: ok=true, two grants and two audits, no mirror.
  evidence_command [T1]: cd backend && npx --no-install jest --runTestsByPath src/auth/role-grants/b78-patrol-platform-binding-race.spec.ts --maxWorkers=2
  evidence_log_line:     +   "outcome": "GRANTED",
  evidence_command [T1]: cd backend && npx --no-install jest --runTestsByPath src/auth/role-grants/b78-patrol-platform-binding-race.spec.ts --maxWorkers=2
  evidence_log_line:     +   "grants": 2,
  evidence_command [T1]: cd backend && npx --no-install jest --runTestsByPath src/auth/role-grants/b78-patrol-platform-binding-race.spec.ts --maxWorkers=2
  evidence_log_line: Tests:       2 failed, 2 passed, 4 total

Ledger attribution is a read-only file-tool observation, not a claim of a local
ledger update or independent database confirmation:
  evidence_command [L1]: functions.read_file(path="/Users/milto/Projects/BrightPath-runtime/security-lab/findings/FINDINGS-LEDGER.md", offset=685, limit=3)
  evidence_log_line: | SEC-124 | Medium | PLATFORM grant issuance and operator bootstrap can grant to a profile that becomes tenant-bound mid-transaction: both check tenant_id IS NULL on one read, then ensurePlatformPrincipalMirror re-reads with tenant_id: null and returns success (null) when the row is no longer tenant-less (platform-principal-mirror.helper.ts 'if (!profile) return null'); the transaction is READ COMMITTED (platform-grant-issue.helper.ts:120) and no read locks the profile row, so a concurrent first binding defeats INV-AUTHZ-174 | Codex verifier gate-verify-b79-role-grants-2034 (interleaving probe on f73af7f0df + 3ed83c2763), CTO read the code 2026-12-14 21:20 CST | CONFIRMED (code): batch 78 code (f73af7f0df added the tenant-less filter that fails open); not on dev; no regression against dev, which has no INV-AUTHZ-174 check at all | fix in batch 79: lock the target profile row for the transaction in issuance and bootstrap, make the mirror refuse a missing tenant-less profile; real-PostgreSQL interleaving test |

## Verification and limits

New attack intentionally red:
  evidence_command [T1]: cd backend && npx --no-install jest --runTestsByPath src/auth/role-grants/b78-patrol-platform-binding-race.spec.ts --maxWorkers=2
  evidence_log_line: Test Suites: 1 failed, 1 total

Existing targeted mirror/rotation/admission/route-authority regressions:
  evidence_command [T2]: cd backend && npx --no-install jest --runTestsByPath src/auth/role-grants/platform-principal-mirror.INV-AUTHZ-172.spec.ts src/auth/web-ceremonies/rotation-csrf-delivery.spec.ts src/release-authority/release-authority-admission-refusal.INV-SEC-263.spec.ts src/release-authority/control-plane-route-authority.INV-AUTHZ-173.spec.ts --maxWorkers=2
  evidence_log_line: Test Suites: 4 passed, 4 total
  evidence_command [T2]: cd backend && npx --no-install jest --runTestsByPath src/auth/role-grants/platform-principal-mirror.INV-AUTHZ-172.spec.ts src/auth/web-ceremonies/rotation-csrf-delivery.spec.ts src/release-authority/release-authority-admission-refusal.INV-SEC-263.spec.ts src/release-authority/control-plane-route-authority.INV-AUTHZ-173.spec.ts --maxWorkers=2
  evidence_log_line: Tests:       34 passed, 34 total

New spec lint and formatting:
  evidence_command [T3]: cd backend && npx --no-install eslint src/auth/role-grants/b78-patrol-platform-binding-race.spec.ts --max-warnings=0 && printf "Patrol spec ESLint: PASS\n" && npx --no-install prettier --check src/auth/role-grants/b78-patrol-platform-binding-race.spec.ts
  evidence_log_line: Patrol spec ESLint: PASS
  evidence_command [T3]: cd backend && npx --no-install eslint src/auth/role-grants/b78-patrol-platform-binding-race.spec.ts --max-warnings=0 && printf "Patrol spec ESLint: PASS\n" && npx --no-install prettier --check src/auth/role-grants/b78-patrol-platform-binding-race.spec.ts
  evidence_log_line: All matched files use Prettier code style!

Initial optional typecheck exhausted the default Node heap (exit 134); retry
with an explicit 8192 MiB heap completed successfully. No default-heap pass
is asserted.
  evidence_command [T4]: cd backend && npx --no-install tsc --noEmit --pretty false && printf "Backend TypeScript noEmit: PASS\n"
  evidence_log_line: FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
  evidence_command [T5]: cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx --no-install tsc --noEmit --pretty false && printf 'Backend TypeScript noEmit (8192 MiB heap): PASS\n'
  evidence_log_line: Backend TypeScript noEmit (8192 MiB heap): PASS

No canonical backend receipt, PostgreSQL race pass, deployment verification or
release readiness is claimed. The permitted local Jest attack is the deliverable;
production remediation and a database interleaving proof remain owner follow-up.
