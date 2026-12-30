1 of 55 FINISHED from empty release-mode state; 47 of 55 historical seeded journeys (2026-12-17); round 1: 1 of 55.

# Release-mode first-school journeys — round 2, 2026-12-21

Verdict: PARTIAL. 49 BLOCKED, 1 FAILED, 4 NOT RUN. Zero Playwright tests passed: the twelve requested journey files were selected, but their prerequisite gates declared no tests. The one finished row uses the explicitly requested shipped from-zero provision/replay journey, not a browser pass. The 47-of-55 comparison is historical seeded evidence, not a like-for-like regression claim.

NEW SELFHOST TEST: deploy/selfhost/tests/practice-password.test.mjs 2

OUT-OF-LANE: scripts/ci-local-gates.sh needs the new test's literal path in section [71]'s accepted-file case and a node_test_floor call with floor 2, immediately followed by its own status check. The job's lane prohibits changing that gate; the brief explicitly assigns registration to the CTO. scripts/script-tests-registered.test.mjs checks scripts/, not this selfhost registration. No CI-wide green claim is made.

## Driver correction and falsifiable proof

The practice setup password was a bare random base64url value, which does not guarantee the classes required by backend/src/auth/password-policy.ts:14-21. The bootstrap operator generator also depended on random uppercase content. Both practice call sites now use generatePracticePassword in deploy/selfhost/practice/custodian-stack.mjs:8-10: 32 random bytes retained, with guaranteed uppercase, lowercase, digit and policy-approved symbol. No password is fixed or logged.

The seed sweep found its setup generator in deploy/selfhost/seed/e2e-principals.mjs:960-966. Its actual call-site prefixes are Stepup and Approver (:1051-1053), and its !9a suffix supplies digit/lowercase/symbol; these existing setup candidates already guarantee all policy classes. The guardian/payer/learner hex values at :1022-1024 are direct synthetic provider/SQL fixture passwords, not setup or recovery ceremony generators, and were not run or changed. first-school-onboarding.mjs receives rather than generates its caller's password. No separate recovery password generator was found under practice/ or seed/.

The new test executes both practice generation expressions and calls the actual backend PasswordPolicy.validate, rather than duplicating a regex approximation. It checks 2048 distinct random candidates at each call site and adversarial entropy whose encoding contains only one class. It never includes generated values in an assertion message. No product password policy was changed.

Command, before the driver fix:

    node --test deploy/selfhost/tests/practice-password.test.mjs
    AssertionError [ERR_ASSERTION]: backend password policy refused password candidate
    AssertionError [ERR_ASSERTION]: policy classes must not depend on random luck
    ℹ fail 2

Command, after the fix (following node --check on the three touched files):

    node --test deploy/selfhost/tests/practice-password.test.mjs
    ℹ tests 2
    ℹ pass 2
    ℹ fail 0

The initial test wiring incorrectly resolved the backend policy relative to backend/package.json; it was corrected before the meaningful failing-first run. Its exact MODULE_NOT_FOUND error is retained in the adjacent command report, not presented as the regression proof.

The existing custodian/publication/school/handoff/runbook-command tests returned ℹ pass 49, ℹ fail 0. These include spawned TLS handoff and secret-persistence instrumentation. Changed-file ESLint returned RMJ_CHANGED_FILE_LINT pass files=3. The syntax checks, security inventories, tenancy ratchet/selftest, backend mount-scope guard and scripts registration suite also ran; exact result lines and commands are in the JSON report. No backend source module changed, so backend module coverage and OpenAPI regeneration are not applicable. No threshold, baseline, generated file, product route or profile was edited.

## Runtime identity and scope

- Launch HEAD: 1aba00af4c42a631c9f2fe4f8e8c32bdb1397bf1, current branch ops/release-mode-journey-20261221. The requested image/source predates round-1 evidence only.
- Reused backend image: sha256:c358211f9219f5733d163692fc56cdccfefb26d87678e6bb1dcf1fcf4386201f. Its OCI source revision is 1e0d2dc6957d6e3f135b6f129f9caef3ca42e541. Driver changes are mounted/sent from this checkout; backend product bytes were not rebuilt or repaired.
- Reused provider-edge image: sha256:ca4ee3b06ac8882e3e1279730cd8ef1ba26e1d18296acab84eabba1d91847d61. Portal build output from round 1 was reused, with unchanged portal source.
- Own project: rmj-1221-r2-0z1ppi. Own run directory: /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi. Origin: https://bp-job.localhost:8080.
- Base compose plus deploy/selfhost/docker-compose.practice-release.yml and local private-volume/origin/public-root/proxy overlays; no staging overlay or development phase.
- Runtime observation: RMJ_RUNTIME NODE_ENV=production practice_marker=practice-evidence-only-never-ac-012 jwt_validation=enforce. Runtime image inspection matched the reused image and reported healthy.
- Memory-only, network-disabled practice v4 publication-school signer; no owner's key or signature. Whole public root and measured build allowlist (100 entries) installed, no placeholder school or domain SQL stand-in. SCHOOL signing used this run's provisioning result, leaving boot policy unchanged.
- Synthetic provisioned tenant: 4e38a2fc-53dc-4e31-8bb9-1d955813821f; leaf school: c57c6395-abdd-446e-9112-c0a097d1403a.

The source transport used is retained in release-mode-journey-20261221-r2-transport.mjs. It does not contain generated credentials. It selects this owned project, preserves the canonical exported from-zero/publication/custodian logic and logs request status/code only. It is an evidence capture, not a reusable invocation against the torn-down database: a new run requires fresh volumes and a new in-memory bootstrap.

## Bootstrap actually used

1. Repository generate-secrets.sh into this fresh scratch directory; session keys and local TLS material generated by the reviewed runbook recipe. No previously existing secret/env/private-key file was opened by the agent.
2. Original memory-only v4 practice publication-school signer, network none, own named container, measured candidate-image root and allowlist; no owner key/signature, no stand-in activation SQL.
3. Fresh named database volume. Started db/auth/rest/storage so provider schemas existed, then all 734 repository migrations; no seed.sh, synthetic-seed.sql or e2e-principals SQL.
4. Canonical custodian-run preparation program and custodian-stack createOperator: confirmed synthetic provider account, password sign-in, provider-generated TOTP enrol/challenge/verify, protected hosted operator/release-owner grant and factor bootstrap, identical repeat refusal with unchanged read-only counts, BFF sign-in. All credentials remained in the private pipe/process memory.
5. Production backend recreated; original publicationDriver and practiceFromZero exports used with project-scoped transport. Publication admission/transitions/readbacks, provision/replay, original signer SCHOOL signing, cohort change and STAGED transition/readbacks.
6. Enabled platform administrator invitation, setup/complete with the corrected random password, fresh administrator BFF sign-in. Status readback returned 503. Independent operator activation-choice/restriction-elevation and legacy audit probes continued before custody ended.

The fresh database check returned RMJ_RETRY_EMPTY_DATABASE application_tables=0 before the successful migration replay. The first preparation attempt had started only db/auth, so migration 20260904220000 stopped with:

    ERROR:  Supabase boundary preflight: Storage bucket/object contract is missing
    2026-12-22T05:01:25Z failed: 20260904220000_emergency_supabase_boundary_containment.sql (applied 211 before it)

The owned project's volumes were discarded, then db/auth/rest/storage were started before migrations. The fresh retry completed:

    RMJ_MIGRATIONS_RETRY exit_code=0
    2026-12-22T05:02:38Z applied 734 migration(s) from /Users/milton/Projects/BrightPath-runtime/work/w-ops-release-journey-1221/deploy/selfhost/../../supabase/migrations

No partial database was resumed with a new operator identity. The same network-disabled memory signer remained alive; its public root had no database-specific domain state. The final backend/proxy boot and verified-TLS JWKS probe completed before operator creation. A read-only pre-bootstrap check returned RMJ_BOOTSTRAP_EMPTY provider_users=0.

Two later diagnostic SELECTs guessed an app_private table name and an invitation status column; they received relation/column-not-found errors, wrote nothing, and were corrected using actual table metadata/state. These are diagnostic mistakes, not product failures.

## Decisive live result

The password input defect is resolved in the served setup operation. The run advanced beyond round 1:

    PRACTICE_HTTP method=POST path=/api/v1/auth/web-session/setup/complete status=200 code=none sender=onboarding
    PRACTICE_HTTP method=POST path=/api/v1/auth/web-session/login status=200 code=none sender=onboarding
    PRACTICE_HTTP method=GET path=/api/v1/auth/web-session/status status=503 code=RELEASE_AUTHORITY_UNAVAILABLE sender=onboarding
    RMJ_FROM_ZERO_REFUSED phase=onboarding code=First-school onboarding did not complete; preserve the intent and reconcile through the authorized invitation journey.

firstSchoolOnboarding at deploy/selfhost/seed/first-school-onboarding.mjs:60-65 requires the fresh administrator's same-tenant session readback. That supporting read now blocks the complete acceptance journey. Its response is not another password-policy refusal, and no missing school principal is inferred: the read-only database evidence proves one school grant and two provider users.

Independent operator probes continued before custody ended:

    PRACTICE_HTTP method=GET path=/api/v1/platform/tenants/4e38a2fc-53dc-4e31-8bb9-1d955813821f/activation-offers status=403 code=AUTH.ELEVATION.REQUIRED sender=activation-offers
    PRACTICE_HTTP method=POST path=/api/v1/auth/web-session/elevate status=503 code=RELEASE_AUTHORITY_UNAVAILABLE sender=restriction
    PRACTICE_HTTP method=GET path=/api/v1/audit-logs status=404 code=RELEASE.OPERATION.DISABLED sender=operator-audit-search

The backend logged two closed denial-reason lines:

    RMJ_BACKEND_REASON release_authority_denied_total{reason=EXECUTION_IDENTITY_UNRESOLVED}
    RMJ_BACKEND_REASON release_authority_denied_total{reason=EXECUTION_IDENTITY_UNRESOLVED}

This names the measured refusal class, not an invented underlying implementation diagnosis. The diagnostic extraction retained no private payload or identifier. Product/execution-boundary repair is outside this task and was not attempted. The purpose-elevation refusal is assigned to row 53; the supporting status refusal blocks other journeys rather than being duplicated as a failed setup, recovery or session-create mutation.

The legacy audit probe is the binding the portal's auditEvidence.ts:174 calls and backend/release-catalogue-unmapped.baseline:347 lists. The canonical list-A row-45 binding is GET /audit/search (release-catalogue.entries.ts:4665-4667). That canonical operation was not attempted: the legacy 404 is retained in the request census but is not misreported as a failure of GET /audit/search.

Final read-only database evidence:

    RMJ_FINAL_DATA tenants=1 school_grants=1 pending_invitations=0 provider_users=2 commercial_offers=0 academic_years=0 learners=0 enrolment_memberships=0 student_enrollments=0 academic_publication_policies=0
    RMJ_BOOT_INSTALLATIONS count=1
    RMJ_LIVE_SCOPE grants=1
    RMJ_FINAL_CONTROL kind=PROFILE scope=unspecified cohort=school state=STAGED count=1
    RMJ_FINAL_CONTROL kind=PROFILE scope=unspecified cohort=none state=ENABLED count=1
    RMJ_FINAL_CONTROL kind=PROFILE scope=unspecified cohort=none state=REVOKED count=1

The scope=unspecified text is the diagnostic query's fallback when it found no scope_kind in that JSON projection; it is not a claim that the signed profile lacks its canonical scope contract.

## All 55 list-A rows

FINISHED requires a completed asserted journey with this run's enabled-operation preconditions. Accepted setup and successful bootstrap/control substeps are not enough to credit a full browser journey. BLOCKED identifies an unavailable prerequisite or required readback, FAILED identifies an operation actually attempted with existing prerequisites, and NOT RUN identifies a verification omission. No skipped or undeclared browser test counts as passed.

| # | Operation | State | Result or first missing/refused step |
| --- | --- | --- | --- |
| 1 | `BP-TENANT-PROVISION-001` | FINISHED | Shipped from-zero provision/replay journey: two independently elevated POST /platform/tenants/provision responses were 201 with identical tenant and school ids; only documented operator bootstrap was exempted. |
| 2 | `BP-TENANT-RESTRICT-001` | BLOCKED | S1b: operator restriction required fresh PLATFORM_TENANT_LIFECYCLE elevation; POST /auth/web-session/elevate returned 503 RELEASE_AUTHORITY_UNAVAILABLE. Restriction itself was not sent. |
| 3 | `BP-SAAS-ACTIVATE-001` | BLOCKED | S2: no approved commercial offer existed (commercial_offers=0). Supporting GET activation-offers returned 403 AUTH.ELEVATION.REQUIRED, and the subsequent elevation attempt returned 503. No offer or subscription was fabricated; activation was not sent. |
| 4 | `BP-PRINCIPAL-BIND-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 5 | `BP-IDENTITY-PASSWORD-001` | NOT RUN | Operator and invitee BFF password logins returned 200, but the complete teacher password-sign-in browser journey was not declared; no teacher principal was created. |
| 6 | `BP-IDENTITY-RECOVERY-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 7 | `BP-SESSION-CREATE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 8 | `BP-SESSION-REFRESH-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 9 | `BP-SESSION-REVOKE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 10 | `BP-INVITATION-ISSUE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 11 | `BP-INVITATION-ACCEPT-001` | BLOCKED | S1: invitation issue returned 201, setup/complete returned 200, and fresh login returned 200; the shared onboarding journey still failed its required status readback with 503. Accepted setup alone is not a finished acceptance journey. |
| 12 | `BP-INVITATION-REVOKE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 13 | `BP-GRANT-ISSUE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 14 | `BP-GRANT-REVOKE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 15 | `BP-ACADEMIC-CALENDAR-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 16 | `BP-ACADEMIC-LEVEL-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 17 | `BP-ACADEMIC-SUBJECT-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 18 | `BP-ACADEMIC-COHORT-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 19 | `BP-ACADEMIC-ASSIGNMENT-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 20 | `BP-ASSESSMENT-POLICY-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 21 | `BP-ENROLMENT-CREATE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 22 | `BP-PROGRESSION-WITHDRAW-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 23 | `BP-ATTENDANCE-POLICY-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 24 | `BP-ATTENDANCE-SESSION-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. S3 legacy roster placement was not reached; both enrolment stores remained empty. |
| 25 | `BP-ATTENDANCE-CAPTURE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. S3 legacy roster placement was not reached; both enrolment stores remained empty. |
| 26 | `BP-ATTENDANCE-COMMIT-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. S3 legacy roster placement was not reached; both enrolment stores remained empty. |
| 27 | `BP-ATTENDANCE-CORRECT-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. S3 legacy roster placement was not reached; both enrolment stores remained empty. |
| 28 | `BP-ATTENDANCE-PROJECTION-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. S3 legacy roster placement was not reached; both enrolment stores remained empty. |
| 29 | `BP-ASSESSMENT-DEFINE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 30 | `BP-GRADE-DRAFT-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. S4 publication-policy seed/signing was not reached and no policy was signed. |
| 31 | `BP-GRADE-SUBMIT-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. S4 publication-policy seed/signing was not reached and no policy was signed. |
| 32 | `BP-GRADE-APPROVE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. S4 publication-policy seed/signing was not reached and no policy was signed. |
| 33 | `BP-GRADE-PUBLISH-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. S4 publication-policy seed/signing was not reached and no policy was signed. |
| 34 | `BP-GRADE-CORRECT-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. S4 publication-policy seed/signing was not reached and no policy was signed. |
| 35 | `BP-GRADE-WITHDRAW-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. S4 publication-policy seed/signing was not reached and no policy was signed. |
| 36 | `BP-FEE-ITEM-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 37 | `BP-INVOICE-ISSUE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 38 | `BP-FIN-MANUAL-SETTLEMENT-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 39 | `BP-PAYMENT-ALLOCATE-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 40 | `BP-FIN-CORRECTION-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 41 | `BP-STATEMENT-VIEW-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 42 | `BP-FIN-VIEW-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 43 | `BP-REPORT-VIEW-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 44 | `BP-AUDIT-WRITE-001` | NOT RUN | No row-wide atomic-audit journey ran. Successful provisioning/control writes do not prove every protected mutation writes its required audit facts. |
| 45 | `BP-AUDIT-SEARCH-001` | NOT RUN | The independent operator probe of the portal legacy GET /audit-logs returned 404 RELEASE.OPERATION.DISABLED. The canonical list-A GET /audit/search was not attempted before custody ended; school audit search was blocked by S1. Do not count the legacy denial as failure of the canonical operation. |
| 46 | `BP-OPS-SIGNAL-001` | BLOCKED | S6: E2E_OPS_SIGNAL_JOURNEY did not name an approved operations-signal inventory; the shipped collection gate did not declare the journey. No inventory was fabricated. |
| 47 | `BP-PAYMENT-REVERSAL-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 48 | `BP-FEE-POLICY-DRAFT-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 49 | `BP-FEE-POLICY-PUBLISH-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 50 | `BP-LEARNER-ONBOARD-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 52 | `BP-IDENTITY-MFA-001` | BLOCKED | S1: administrator setup returned 200 and created a live school grant, but its required GET /auth/web-session/status readback returned 503 RELEASE_AUTHORITY_UNAVAILABLE (EXECUTION_IDENTITY_UNRESOLVED). No verified school-session journey or dependent domain setup completed. |
| 53 | `BP-SESSION-ELEVATE-001` | FAILED | Existing operator cookie/CSRF, verified provider factor and prior successful elevations existed; the fresh PLATFORM_TENANT_LIFECYCLE elevation request itself returned 503 RELEASE_AUTHORITY_UNAVAILABLE. Earlier successful control-bound elevations are not full browser-journey credit. |
| 54 | `BP-CRASH-EVENT-001` | NOT RUN | No scrubbed crash-event journey ran; no deliberate crash was injected. |
| 55 | `BP-ENROLMENT-BATCH-001` | BLOCKED | S5: shipped list-a-learners.spec.ts collection emitted NOT_PROVEN because the portal has no enrolment-batch client/screen; S1 also prevented school-session setup. |

## Complete refused-request census for this run

The wire code for the registered 503 is RELEASE_AUTHORITY_UNAVAILABLE (underscores), not the brief's dotted RELEASE.AUTHORITY.UNAVAILABLE spelling. It is preserved exactly, with both 503s included below. The only discarded preparation attempt stopped at migration preflight before any product/principal request; therefore the final ledger covers every portal/harness product request made in this round. Zero portal test bodies ran.

| Method | Route | Status/code | Sender | Count |
| --- | --- | --- | --- | --- |
| GET | `/api/v1/auth/web-session/status` | 503 RELEASE_AUTHORITY_UNAVAILABLE | onboarding | 1 |
| POST | `/api/v1/auth/web-session/elevate` | 503 RELEASE_AUTHORITY_UNAVAILABLE | restriction | 1 |
| GET | `/api/v1/audit-logs` | 404 RELEASE.OPERATION.DISABLED | operator-audit-search | 1 |

The 403 activation-choice response is recorded separately in the ledger; it is not falsely added to the requested 404/503 census. No shell/teacher browser denial count was inferred from source or from an empty reporter.

## Forbidden or unavailable setup inventory

| ID | Evidence level | Step/source | Outcome without it |
| --- | --- | --- | --- |
| S1 | OBSERVED | deploy/selfhost/seed/first-school-onboarding.mjs:60-65 | Setup accepted and school grant exists, but the required same-tenant administrator session readback failed. No smoke or school domain journey followed. |
| S1b | OBSERVED | POST /api/v1/auth/web-session/elevate | No fresh tenant-lifecycle elevation, so restriction was not sent. |
| S2 | EMPTY_DB_AND_SUPPORTING_READ | deploy/selfhost/seed/synthetic-seed.sql:110-132; apps/portal/e2e/list-a-platform.spec.ts:58-77 | No commercial offer exists. Forbidden synthetic SQL offer was not installed. Activation operation not attempted. |
| S3 | NOT_REACHED | apps/portal/e2e/roles/admin.spec.ts:20-24; deploy/selfhost/seed/synthetic-seed.sql:293 | No learner/cohort journey reached. Both stores are empty; no old-store placement executed. |
| S4 | NOT_REACHED | deploy/selfhost/seed/e2e-principals.mjs:879-898 | No publication policy exists; the synthetic seed/signing step did not run. |
| S5 | COLLECTION_FINDING | apps/portal/e2e/list-a-learners.spec.ts | NOT_PROVEN emission says the portal has no client/screen; no browser test can drive row 55. |
| S6 | COLLECTION_FINDING | apps/portal/e2e/list-a-operator.spec.ts:20-22,31-51 | E2E_OPS_SIGNAL_JOURNEY not supplied; no approved inventory fabricated. |
| S7 | OBSERVED_LEGACY_CALLER | apps/portal/src/lib/api/auditEvidence.ts:174; backend/release-catalogue-unmapped.baseline:347 | Legacy supporting read denied. Canonical list-A GET /audit/search not run; no row-45 failure assigned to this different binding. |

The approved offer, legacy roster placement, publication-policy signing and teacher navigation gaps were not all reached live. Only their upstream blockers/empty tables and the explicit collection findings are reported. No synthetic-seed.sql domain data, e2e-principals SQL, old-store bulk-student placement, academic-policy signature or invented signal inventory was used to jump past a refusal.

## Playwright result and retained artifacts

The isolated configuration selected list-a-*.spec.ts, used the owned loopback HTTPS origin and 2 workers, with no global setup, webServer or domain seed. Both fixture-file variables pointed at deliberately nonexistent paths in this run. No existing seed credentials or fixtures from another checkout were opened. The bootstrap and accepted administrator inputs had already left the in-memory custody closure; no credential file was created for Playwright. Missing fixture credentials are therefore a verification limitation, not proof that the accepted principal/grant does not exist.

The collection printed NOT VERIFIED prerequisite lines, the row-55 NOT_PROVEN message, and Error: No tests found. The unmodified JSON reporter has suites=[], expected=0, unexpected=0, skipped=0 and that exact error. This is not a green suite and not skipped-test credit.

- release-mode-journey-20261221-r2-playwright.json: raw reporter.
- release-mode-journey-20261221-r2-http.log: complete status-only served-request ledger, including bootstrap responses.
- release-mode-journey-20261221-r2-report.json: all row states, refusal counts, bootstrap/setup inventory, source/image identities and command results.
- release-mode-journey-20261221-r2-transport.mjs: exact scratch transport source used.
- Scratch directory above: public compose overlays and transient migration logs. Generated provider/session secrets and TLS private key were deleted after teardown. No generated operator/admin credential capture exists.

## Commands and last lines

The adjacent report JSON gives the full command strings, exit codes, result lines and any wrapper/log distinction. Heavy invocations were preceded by the memory guard and nice-prefixed; Compose parallelism was 2. No full preflight or whole unit suite ran. The original rehearsal CLI pins another historical project, so the transport used its exported components rather than repinning that CLI or touching another stack.

| # | Command/phase | Exit | Last line |
| --- | --- | --- | --- |
| 1 | `pwd && git status --short && git branch --show-current && git log -3 --oneline && git rev-parse HEAD` | 0 | `1aba00af4c42a631c9f2fe4f8e8c32bdb1397bf1` |
| 2 | `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && CI=true timeout 300 nice -n 10 pnpm install --frozen-lockfile... (full command in JSON)` | 0 | `v26.14.0` |
| 3 | `initial test wiring mistake, corrected before red/green proof` | 1 | `  'test failed'` |
| 4 | `before driver fix, expected failure` | 1 | `  }` |
| 5 | `after driver fix` | 0 | `ℹ duration_ms 270.335833` |
| 6 | `node --test deploy/selfhost/tests/custodian-run.test.mjs deploy/selfhost/tests/publication-driver.test.mjs deploy/selfhost/tests/practice-school.test.mjs dep... (full command in JSON)` | 0 | `ℹ duration_ms 1042.875375` |
| 7 | `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 docker image inspect rmj-1221-ljp6ws:candidate --f... (full command in JSON)` | 0 | `2026-12-21 22:59:05 CST` |
| 8 | `mktemp -d "$TMPDIR/rmj-1221-r2-XXXXXX"` | 0 | `/var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T//rmj-1221-r2-0Z1pPi` |
| 9 | `mv /var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T//rmj-1221-r2-0Z1pPi /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi && printf 'RMJ_RUN=/Users/milt... (full command in JSON)` | 0 | `RMJ_RUN=/Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi` |
| 10 | `bash deploy/selfhost/generate-secrets.sh /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/provider.private` | 0 | `no default in backend/src, set it yourself (owner value, unset refuses the operation):BP_API_REPLAY_RETENTION_MS TRANSCRIPT_RETENTION_MS TRANSCRIPT_RETRIEVAL_TTL_MS` |
| 11 | `node /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/materialize.mjs` | 0 | `RMJ_MATERIALIZED project=rmj-1221-r2-0z1ppi fresh_db_volume=rmj-1221-r2-0z1ppi_db-data NODE_ENV=production secrets=not-printed` |
| 12 | `node /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/configure-proxy.mjs` | 0 | `RMJ_PROXY_MATERIALIZED origin=https://bp-job.localhost:8080 private_material=not-printed TLS=verified` |
| 13 | `nice -n 10 docker run -d --no-healthcheck --name rmj-1221-r2-0z1ppi-practice-signer --label com.docker.compose.project=rmj-1221-r2-0z1ppi --rm --network none... (full command in JSON)` | 0 | `787b099d39ee4ef33f99da44653770985767d2af25087537f912662279aa8c49` |
| 14 | `nice -n 10 docker logs rmj-1221-r2-0z1ppi-practice-signer` | 0 | `PRACTICE_ROOT_SIGNER_READY private_material=memory_only socket_mode=0600` |
| 15 | `nice -n 10 docker run --rm --name rmj-1221-r2-0z1ppi-allowlist --label com.docker.compose.project=rmj-1221-r2-0z1ppi --no-healthcheck --network none --user r... (full command in JSON)` | 0 | `RMJ_ALLOWLIST entries=100` |
| 16 | `node /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/configure-authority.mjs` | 0 | `RMJ_AUTHORITY_OVERLAY whole_public_root=true measured_allowlist_entries=100` |
| 17 | `mkdir /private/tmp/bp-supabase-stack.lock && printf 'RMJ_STACK_LOCK acquired\n'` | 0 | `RMJ_STACK_LOCK acquired` |
| 18 | `BP_DB_CONTAINER=rmj-1221-r2-0z1ppi-db-1 nice -n 10 bash deploy/selfhost/migrate.sh > /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/migrations.log 2>&1` | 1 | `RMJ_MIGRATIONS exit_code=1` |
| 19 | `bash /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/compose.sh down --volumes --timeout 30 && bash /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z... (full command in JSON)` | 0 | `RMJ_RETRY_EMPTY_DATABASE application_tables=0` |
| 20 | `BP_DB_CONTAINER=rmj-1221-r2-0z1ppi-db-1 nice -n 10 bash deploy/selfhost/migrate.sh > /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/migrations-retry.... (full command in JSON)` | 0 | `RMJ_MIGRATIONS_RETRY exit_code=0` |
| 21 | `bash /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/compose.sh up -d --wait --wait-timeout 180 --no-build api-gw backend provider-edge caddy` | 0 | ` Container rmj-1221-r2-0z1ppi-db-1 Healthy ` |
| 22 | `nice -n 10 node /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/journeys.mjs` | 1 | `RMJ_CUSTODY_END operator_inputs=discarded school_inputs=discarded` |
| 23 | `env -i PATH="$PATH" HOME="$HOME" TMPDIR=/Users/milton/.hermes/cache/scratch CI=true APP_URL=https://bp-job.localhost:8080 E2E_LIST_A_JOURNEYS=true BP_SEED_CR... (full command in JSON)` | 1 | ` ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: playwright test --config /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/playwright.config.mjs --workers=2` |
| 24 | `node /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/inspect-logs.mjs` | 0 | `RMJ_LOG_SCAN exit_code=0` |
| 25 | `node scripts/security-inventories.mjs --check && node scripts/check-backend-jest-mount-scope.mjs` | 0 | `PASS: 7002 backend jest specs read only inside backend/ (INV-VERIFY-097)` |
| 26 | `nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest && nice -n 10 node scripts/check-tenancy-invariants.mjs` | 0 | `tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9271 tenant-scoped calls scanned` |
| 27 | `node --test scripts/script-tests-registered.test.mjs` | 0 | `ℹ duration_ms 156.105667` |
| 28 | `pnpm exec eslint deploy/selfhost/practice/custodian-stack.mjs deploy/selfhost/practice/rehearsal.mjs deploy/selfhost/tests/practice-password.test.mjs --max-w... (full command in JSON)` | 0 | `RMJ_CHANGED_FILE_LINT pass files=3` |
| 29 | `bash /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi/compose.sh down --volumes --timeout 30; nice -n 10 docker stop --time 30 rmj-1221-r2-0z1ppi-pract... (full command in JSON)` | 0 | `RMJ_TEARDOWN project=rmj-1221-r2-0z1ppi compose_exit=0 signer_exit=0 lock_release=0` |
| 30 | `nice -n 10 docker ps -a --filter label=com.docker.compose.project=rmj-1221-r2-0z1ppi --format '{{.ID}}'; nice -n 10 docker network ls --filter label=com.dock... (full command in JSON)` | 0 | `RMJ_TEARDOWN_VERIFIED containers=0 networks=0 volumes=0` |

The source-bound driver tests are local evidence only; no convergence/release/live approval is claimed. This evidence commit is discoverable by git log -1 --format=%H -- docs/evidence/release-mode-journey-20261221-r2.md; the runtime image remains bound to the earlier product source commit.

## Teardown

Only the owned rmj-1221-r2-0z1ppi Compose project was stopped/removed with its volumes; then its exact named memory signer was stopped, the acquired shared-stack lock released, and the generated provider/session/TLS private files removed. The command returned:

    RMJ_TEARDOWN project=rmj-1221-r2-0z1ppi compose_exit=0 signer_exit=0 lock_release=0

Independent label-scoped container/network/volume lists were all empty:

    RMJ_TEARDOWN_VERIFIED containers=0 networks=0 volumes=0

No broad stop/prune/name-pattern kill, unrelated project lifecycle command, hosted service, email delivery, production change, owner signature or GitHub write was used.

## LESSONS

| Anomaly | Instance fix/handling | Tool/source cause | Earliest class check | Proof |
| --- | --- | --- | --- | --- |
| Policy-dependent random setup password | Fixed both practice generator call sites; live setup accepted | rehearsal.mjs:171 and custodian-stack.mjs:48 formerly depended on random class coverage | New two-test file checks actual backend policy, many random samples and adversarial entropy | Before: fail 2; after: pass 2; live setup/complete 200 |
| Wrong backend policy test require path | Resolved relative to backend/package.json correctly before red/green proof | New test initially used a repository-relative path against a backend-scoped require | Test load itself refuses immediately; policy behaviour proof is the subsequent expected failure | Initial MODULE_NOT_FOUND retained; corrected old generator failed policy assertions; fixed generator passed |
| Unexpected host TMPDIR | Moved the just-created empty directory to the explicit Hermes scratch root | Shell TMPDIR differed from the runtime-context claim | Explicit absolute scratch paths for every later artifact | RMJ_RUN points to /Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi |
| Provider Storage schema absent at migration preflight | Discarded own partial volumes; started rest/storage with db/auth before retry | First local preparation omitted provider services the canonical migration boundary requires | Existing migration 20260904220000 refuses missing Storage contract | Missing-contract error before; fresh retry applied all 734 migrations |
| Diagnostic schema/column guesses | Used actual metadata and corrected read-only probes | Scratch diagnostics, not product SQL | Postgres relation/column checks fail before a read can be mistaken for evidence | Incorrect relation/status SELECTs refused; corrected final count lines retained |
| Served administrator status and later elevation unavailable | Stopped dependent journeys, preserved exact refusals; no product repair authorized | Server logs identify EXECUTION_IDENTITY_UNRESOLVED; deeper cause unproven | Existing firstSchoolOnboarding status/tenant assertion prevents false completion; negative live result is the class refusal | Setup/login 200 followed by status 503; later elevate 503; no restored product-green proof is claimed |
| Legacy audit supporting read is unmapped | Counted its 404, did not misattribute it to canonical audit search | auditEvidence.ts:174 versus catalogue row-45 binding /audit/search | Release-operation guard refuses the legacy binding before domain work | Live GET /audit-logs 404; canonical /audit/search remains NOT RUN |
| Empty browser suite after custody ended | Zero browser credit and PARTIAL verdict, raw reporter retained | list-a-gate.ts:58-91 refuses missing principals/fixtures; harness creates no credential capture | Reporter must contain actual suites/results, not merely load files | suites=[], Error: No tests found; no fabricated passing report |

The live product refusals and source-only gaps are deliberately not repaired: this task authorizes only the password driver correction and its regression test. The lesson rule does not turn a verification lane into product/security decision authority.

## Unrun and handoff

- All twelve browser journey files collected but declared zero tests; no browser test body ran.
- First-school smoke and all dependent school domain journeys after the live status readback refusal.
- Canonical GET /audit/search and complete atomic-audit/crash journeys.
- Live reproduction of legacy roster-store, publication-policy UX, teacher navigation and approved operations-signal journey.
- Whole backend/portal suites, full preflight, production changes, hosted services and owner signing.

The next authorized run must investigate the live execution-identity refusal and supply valid in-memory browser custody without using forbidden domain seed state. It still must reach the commercial-offer boundary, old/new enrolment stores, academic-policy authoring/signing, enrolment-batch caller, operations inventory, shell denials and teacher navigation. These remain open; the driver fix does not establish product completeness.

RELEASE-MODE-JOURNEY-R2 PARTIAL finished=1 blocked=49 failed=1 not_run=4 total=55 historical_seeded=47 round1=1
