# Feature: Keys, Secrets, Transport Trust and Supply-Chain Integrity

**Feature ID:** 80
**BrightPath feature:** BPB-SECURITY-KEYS-SUPPLY-CHAIN
**Branch pattern:** `feature/80-security-keys-supply-chain`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Encryption is designed per data class with versioned keys that survive rotation and backup restore, secrets live only in owner-bound server stores with inventory and compromise recovery, dependency and secret scanning fails closed on missing or adverse evidence, deployed artifacts are bound to protected-branch provenance, and native apps use verified platform TLS with pinning disabled until an accepted recovery design exists
**Graph tasks:** PRODUCT-D1-BPB-SECURITY-KEYS-SUPPLY-CHAIN (spec) · PRODUCT-D2..D5-BPB-SECURITY-KEYS-SUPPLY-CHAIN (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): graph prerequisites BLUEPRINT-SEMANTICS and GRAPH-SETUP; PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY (before D4/D5); ADR-004 (protected-branch topology, accepted), ADR-005 (BFF credential custody), ADR-007 (signed release authority, proposed); owner records OPS-KEYS-001, OPS-KEYS-001-CUSTODY, OPS-ROLLBACK-001, LB-34-SCANS, DEPS-PACKET-1 to 6; [78 Security audit](feature-78-security-audit.md) for checkpoint-key custody; [79 Security content and headers](feature-79-security-content-headers.md) for deployed-response evidence
**Related:** BP-BLUEPRINT-0425-001, BP-BLUEPRINT-0428-001, BP-BLUEPRINT-0429-001, BP-BLUEPRINT-0430-001, BP-NATIVE-TRANSPORT-TRUST-001 (with BP-BLUEPRINT-0426-AC-001 and BP-NATIVE-SECURITY-AC-001); BP-NATIVE-LOCAL-AUTH-001, BP-NATIVE-DISTRIBUTION-001; SECURITY_SPEC sections 1.1, 2.1, 2.2, 2.3, 2.6; INV-SEC-001, INV-SEC-005, INV-SEC-016, INV-SEC-017, INV-SEC-019, INV-SEC-021, INV-SEC-024, INV-STRUCT-005, INV-STRUCT-007, INV-VERIFY-001, INV-VERIFY-002, INV-VERIFY-009, INV-VERIFY-035, INV-VERIFY-049, INV-VERIFY-050, INV-AUTHZ-028

---

## User Stories

### US-80.1: Encryption designed per data class with versioned keys
**As a** security owner
**I want** every class of data that needs application-level encryption to have a named threat, key owner, versioned key, rotation, backup and recovery design
**So that** rotating a key while restoring an old backup never makes permitted data unreadable and unauthorized searches never bypass the policy

**Priority:** P1
**Independent test:** Rotate a field-encryption key and restore an older backup; permitted data decrypts under the retained versioned keys and a search that would reveal plaintext equivalence outside policy is refused
**Acceptance scenarios:** see US-80.1 under Acceptance Criteria

### US-80.2: Secrets live only in approved server stores
**As an** operator
**I want** provider and platform secrets held only in approved owner-bound stores with an inventory, rotation and compromise recovery
**So that** no secret ever reaches a client artifact, log, source file or example, and a rotation does not break consumers

**Priority:** P1
**Independent test:** Build every client with secret canaries and rotate server provider credentials; no canary appears in any artifact or log and consumers recover through the approved store and version contract
**Acceptance scenarios:** see US-80.2 under Acceptance Criteria

### US-80.3: Scans that cannot pass silently
**As a** release owner
**I want** dependency, secret, static-analysis, container and infrastructure scans to fail on missing targets, adverse results or expired exceptions
**So that** a gate can never print a concealed success

**Priority:** P1
**Independent test:** Remove the real scanner target and separately supply an expired exception; the gate fails in both cases
**Acceptance scenarios:** see US-80.3 under Acceptance Criteria

### US-80.4: Exact-artifact provenance
**As a** release owner
**I want** the deployed artifact bound to the reviewed protected-branch source, lockfiles, toolchain, generated clients, configuration and checks, and verified after Vercel activation
**So that** a rebuilt or wrong-branch artifact cannot be promoted just because file names match

**Priority:** P1
**Independent test:** Substitute a rebuilt artifact or one from the wrong branch after tests; provenance and deployment verification reject it
**Acceptance scenarios:** see US-80.4 under Acceptance Criteria

### US-80.5: Native apps trust only verified platform TLS
**As a** parent or staff member using the native app
**I want** every connection verified by normal platform certificate and hostname validation, with no pinning until a recovery-safe design is accepted
**So that** an invalid certificate, a spoofed device signal or distribution metadata can never manufacture server authority, telemetry permission or availability

**Priority:** P1
**Independent test:** Present a normally invalid certificate and verify failure; run the Android and iOS target-artifact matrix; no client signal grants authority
**Acceptance scenarios:** see US-80.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0425-001): Platform- and provider-managed encryption and current reviewed cryptographic primitives through maintained libraries MUST be used; hand-rolled primitives MUST NOT be introduced.
- **FR-002** (BP-BLUEPRINT-0425-001): Each data class that requires application or field encryption MUST name its threat, key owner, KMS or store, rotation policy and version scheme, searchable and backup behaviour, failure and recovery behaviour and migration; "AES-256" alone is not a design.
- **FR-003** (BP-BLUEPRINT-0425-001): Ciphertext MUST carry an algorithm and key identifier; the active key encrypts, all retained key versions decrypt, and rotation MUST add a version without re-encrypting in place unless a backfill completes; old backups MUST remain recoverable under retained versioned keys for the retention period.
- **FR-004** (BP-BLUEPRINT-0425-001): Decryption failure MUST fail closed with a typed error; a stored value MUST NOT be returned as plaintext because decryption threw, except inside a bounded, flagged migration window for already-plaintext legacy rows that ends by contract.
- **FR-005** (BP-BLUEPRINT-0425-001): Keys MUST be separated by purpose (stored-field encryption, BFF session custody, passkey material, cursor and token signing, audit checkpoints); one key MUST NOT serve two purposes, and the provider's JWT verification material MUST NOT be the root of any application encryption or signing key.
- **FR-006** (BP-BLUEPRINT-0425-001): Search over encrypted fields MUST NOT bypass the encryption policy: equality or prefix search is allowed only through an explicit blind-index design with its own key and documented leakage, otherwise refused.
- **FR-007** (BP-BLUEPRINT-0428-001): Secrets MUST live only in approved owner-bound Vercel, Supabase or provider secret stores, never in public build prefixes (for example `VITE_` or `NEXT_PUBLIC_`), source, examples, logs or client assets.
- **FR-008** (BP-BLUEPRINT-0428-001): A secret inventory MUST record purpose, environment, owner, consumers, rotation and revocation procedure, break-glass and compromise recovery for each secret, consistent with the owner's custody classes (OPS-KEYS-001-CUSTODY). Deployment names must additionally satisfy INV-SEC-144: both the production example and backend guide tables cover source reads, and missing cron authentication fails detailed readiness while every cron refuses before business work. Proof: `scripts/check-production-env-census.test.mjs`, `backend/src/common/deployment-cron-readiness.spec.ts`, and `backend/src/common/deployment-cron-routes.spec.ts`, registered in gate [75]; this does not approve or activate a release profile.
- **FR-009** (BP-BLUEPRINT-0428-001): Supabase token validation MUST follow the provider's signing-key and JWKS rotation contract; NestJS MUST NOT hold an invented JWT secret, and a legacy shared secret MUST be retired on a recorded migration.
- **FR-010** (BP-BLUEPRINT-0428-001): A build of every client surface with secret canaries MUST produce artifacts and logs containing no canary, and rotating a server provider credential MUST let consumers recover through the approved store and version contract without a code change.
- **FR-011** (BP-BLUEPRINT-0429-001): Dependencies MUST be locked and reviewed; license, vulnerability and malware policy MUST fail closed at the approved threshold; every exception MUST be time-bound with an owner and compensating evidence and MUST expire to a failing state.
- **FR-012** (BP-BLUEPRINT-0429-001): Static analysis, secret, dependency, container and infrastructure-as-code checks MUST scan the real inputs, MUST prove they scanned a non-empty population, and MUST NOT end in a concealed `|| true`; removing the real scanner target or presenting an expired exception MUST fail the gate rather than print a success. Repository-root hygiene additionally follows INV-VERIFY-158: `docs/architecture/REPO_LAYOUT.md` records reviewed readers; gate [97] runs `scripts/check-repo-root-layout.mjs` and its eight-test mutation suite, rejecting an unreviewed staged root entry without narrowing scanner targets.
- **FR-013** (BP-BLUEPRINT-0430-001): Build provenance MUST bind reviewed protected-branch source, lockfiles, toolchain, generated OpenAPI and SDKs, configuration and checks to immutable per-surface artifacts, using the git tree hash and catalogue digest as evidence identity (J-C18).
- **FR-014** (BP-BLUEPRINT-0430-001): The proposed release-manifest design, if accepted and implemented, MUST NOT bypass the canonical dev to main ancestry and receipts of ADR-004; deployment MUST promote the exact tested artifact and verify it after Vercel activation; a rebuilt or wrong-branch artifact MUST be rejected even when source file names match.
- **FR-015** (BP-NATIVE-TRANSPORT-TRUST-001): Flutter MUST use normal platform certificate and hostname validation for every backend and provider connection in every build; TLS failure MUST yield a typed unavailable or indeterminate outcome and never an offline success or a cached authoritative response.
- **FR-016** (BP-NATIVE-TRANSPORT-TRUST-001): Any additional pin policy MUST stay disabled until an accepted mobile-security ADR names the exact trust material (never placeholder leaf fingerprints), host, environment and channel, current and backup set, secure configuration provenance, expiry and rotation overlap, first-install and offline behaviour, compromise and emergency removal, and mandatory-update and store-outage recovery.
- **FR-017** (BP-NATIVE-TRANSPORT-TRUST-001): A custom certificate callback MAY only further restrict a valid platform chain and MUST NEVER accept an otherwise invalid chain; a `badCertificateCallback` that runs only for invalid chains is not pinning and MUST NOT ship.
- **FR-018** (BP-NATIVE-TRANSPORT-TRUST-001): Android and iOS target-artifact tests MUST exercise valid and invalid hostname and chain, expired, rotated and compromised trust material, first-install offline and store outage; every biometric unavailable, fail, cancel, lockout and factor-change branch; root/jailbreak false positive and negative with privacy controls; wrong signing, channel or store link, update rollback, old-client return, local unsynced data and emergency recovery.
- **FR-019** (BP-NATIVE-TRANSPORT-TRUST-001): No invalid certificate, local-presence result, device-risk signal or distribution metadata MAY manufacture server authority, telemetry permission or availability; the backend MUST ignore any such client claim as authority.
- **FR-020** (BP-BLUEPRINT-0428-001): Backend and edge code MUST read secrets only from the validated environment configuration, fail startup when a required secret is absent, and never log secret values or derivatives (INV-SEC-005).
- **FR-021** (BP-BLUEPRINT-0429-001): New dependencies, overrides and lockfile changes MUST keep security overrides consistent across manifests and runtime-compatible (INV-STRUCT-005, INV-STRUCT-007).
- **FR-022** (BP-BLUEPRINT-0430-001): Every deployable surface (backend, portal/PWA, marketing, and Android/iOS artifacts when a native profile exists) MUST produce a machine-readable SBOM in CycloneDX 1.5 JSON generated from its committed lockfile by a version-pinned generator in CI; the SBOM digest MUST be recorded in the `BuildProvenanceRecord` and the release manifest (ADR-007 section 3 lists lockfiles/SBOM in the signed artifact set); the gate MUST fail when an SBOM is missing, has zero components, or does not match the lockfile digest it claims. No SBOM generator exists in the repository today (`scripts/` and `.github/workflows/` contain none), so this is new work and the generator choice is OPEN below.
- **FR-023** (BP-BLUEPRINT-0430-001): Release evidence MUST be recorded only by an authorised producer (a platform operator, or the release pipeline's own identity) decided by a server-side producer authority whose default refuses; no role label, request field or configuration switch makes a producer. A record MUST carry the release (the digest of a manifest release control admitted, feature 39, whose artifact and catalogue digests are the identity the posture reader asks for), the surface, the kind, the result and population count, the tree hash, the artifact digest, the recorder and the server-set time. The release MUST exist, the artifact digest MUST equal the release's artifact digest and the catalogue digest MUST be taken from the release, never from the request. A refusal (`SECURITY.CAPABILITY.DENIED`, `VALIDATION.FIELD_INVALID`, `RELEASE.MANIFEST.NOT_FOUND`, `RELEASE.PROVENANCE.BROKEN`) writes nothing. Recording is idempotent per `intent_id`: the same request by the same producer is applied once and returns the stored record; the same `intent_id` with different content or producer is refused (`IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST`). The record and its control-plane audit fact are written atomically.
- **FR-023.a** (BP-BLUEPRINT-0430-001, PROVISIONAL, supervisor ruling 2026-12-23, owner confirms before main): The one bound producer is a platform operator whom the verified signed operator roster names for the duty `security.release_evidence.record` and who holds a live `platform_operator` grant. The session needs a provider-verified second factor: at most 5 minutes old to record, at most 15 minutes to read. The grant and the second factor are read again inside the writing transaction after the intent lock. A support (impersonated) session, a role label, and the release pipeline's identity are refused. A missing factor answers `SECURITY.STEP_UP.REQUIRED` before any write. The recording route takes no response-cache replay: its durable `intent_id` answers a retry only to the same producer who passes the live check.
- **FR-023.b** (same status): Reading evidence (the posture summary and the record pages) asks the duty `security.release_evidence.read` in the same form; the static capability list no longer holds it. The published releases offered to the recording form are the manifests release control admitted; their list asks the record duty. Both lists page at 100 or fewer.
- **FR-023.c** (same status): A holder of either duty reaches the platform security posture screen from the menu, at `/platform-admin/release-evidence` (the address a stored grant alone opens); the screen is on no release list. The form picks the release (the artifact digest follows it) and, for a correction, the record it supersedes; the surface and kind of a correction are the target's. The tree hash and population count are evidence values and are entered. One intent id is kept per content. With no published release the form says so and cannot send.
- **FR-024** (BP-BLUEPRINT-0430-001): A release evidence record MUST NOT be updated, deleted or truncated (the database refuses). A correction is a new record naming the one it supersedes. It MUST have the same surface, kind, artifact digest, catalogue digest and release as its target; the target MUST exist (`SECURITY.RECORD.NOT_FOUND`) and MUST be the newest record of its surface, artifact, catalogue and kind, so one record has at most one successor (`RELEASE.STATE.CONFLICT`). The superseded record is retained.
- **FR-025** (BP-BLUEPRINT-0430-001): Readers MUST use only evidence in force (records no other record supersedes). Each posture control has an explicit state: `PASS`, `FAIL` or `NOT_AVAILABLE` (no record in force for the running artifact, unreadable evidence, or unknown artifact identity). Only a `PASS` record in force with a non-empty population reports a control as true; no default, zero or absence is ever a pass. A correction does not make an older artifact the newest artifact of the evidence endpoint.
- **FR-026** (BP-BLUEPRINT-0430-001): The recording operation MUST be refused in a release-restricted runtime until the release catalogue admits it.

- **FR-023** (BP-BLUEPRINT-0428-001): The custody record of server, provider and service keys MUST be bound to the names the backend consumes, not to a hand-picked required list. A name is secret-shaped when one of its underscore-separated words is `KEY`, `KEYS`, `APIKEY`, `SECRET`, `TOKEN`, `PASS`, `PASSWORD`, `PASSWD`, `PASSKEY`, `PASSPHRASE`, `CREDENTIAL`, `CREDENTIALS`, `PRIVATE`, `ENCRYPTION`, `SIGNING`, `SALT`, `PEPPER`, `DSN` or `KEYSTORE`, or when it contains `SERVICE_ROLE`, ends in `DATABASE_URL`, `DIRECT_URL` or `REDIS_URL`, or ends in `WEBHOOK` or `WEBHOOK_URL`; a key-version suffix (`_V<n>`) is folded into one name. Every secret-shaped name that a backend environment template (`backend/.env.example`, `backend/.env.production.example`) declares, or that a shipped file under `backend/src` reads from its environment or configuration, MUST be in the secret inventory, in the provider key census (`backend/src/common/provider-key-census.ts`) or on that file's reviewed not-a-secret list with a reason. A census entry MUST record every FR-008 field, the issuer, the backend files that read it and whether short-lived tokens can replace it. Where no owner record decides a rotation cadence, custody class or token replacement, the entry MUST name it as an open owner decision, never an invented cadence; the custody class such a row carries is provisional. The check MUST fail for: a secret-shaped name in neither list; a listed name that no template declares and no source reads; a listed reader that does not read the name; a name read by source but listed with no reader; a name on two lists. Names only, never values or fingerprints. This clause does not catch a secret whose name has none of those words, does not enforce completeness outside `backend/` (Edge functions, CI, release signing, backup, self-host and native keys are listed in `docs/security/PROVIDER_KEY_CUSTODY_INVENTORY.md`, which no gate checks yet), and does not approve or activate a release profile. Proof: `backend/src/common/provider-key-census.spec.ts`.
- **FR-024** (BP-BLUEPRINT-0428-001): The custody record of keys consumed outside `backend/` MUST be bound to the names the repository consumes there, using the FR-023 secret-shape and key-version rules. The scopes are: names a shipped Edge source under `supabase/functions` reads from its environment; `secrets.<NAME>` references in workflows and actions under `.github`; names the self-host templates under `deploy/selfhost` declare and its Compose files and shell scripts expand; and names the root, load-test and portal environment templates declare and `supabase/config.toml` reads. Public build-prefixed names are governed by FR-007 and excluded. Every secret-shaped name of a scope MUST be named in that scope's sections of `docs/security/PROVIDER_KEY_CUSTODY_INVENTORY.md`, or be on the check's reviewed not-a-secret list with a reason; a wildcard names nothing. The check MUST fail for an unrecorded name, for a secret-shaped recorded name that the scope's files no longer mention, for a missing section and for an empty or underscanned scope. It reads names only, never a value or an `.env` file. Proof: `scripts/check-provider-key-custody.test.mjs`.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0425-001`, `BP-BLUEPRINT-0428-001`, `BP-BLUEPRINT-0429-001`, `BP-BLUEPRINT-0430-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-NATIVE-TRANSPORT-TRUST-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- `FIRST_SCHOOL_PORTAL_V1` is portal-only: the native rows (`BP-NATIVE-TRANSPORT-TRUST-001`, `BP-NATIVE-LOCAL-AUTH-001`, `BP-NATIVE-DISTRIBUTION-001`) are `N/A` candidates there, each still needing its decision receipt; the full-scope rows 0425, 0428, 0429 and 0430 are `FULL_SCOPE_PROPOSAL_UNAPPROVED` and not listed in A, B or C, yet the practices they describe protect every enabled row and are release evidence for LB-34 and LB-35.
- The D2 deliverable is a pure fail-closed helper (`backend/src/common/graph-security-keys-supply-chain-policy-helper.ts`): key-version registry and rotation rules, secret-class and canary evaluation, scanner-evidence evaluation (non-empty population, exception expiry), provenance digest comparison and the transport-trust claim rule. D3 applies it in the auth and security modules; D4 aligns API contracts and the native and portal security screens; D5 is the acceptance spec.
- CI, deployment and Flutter gates live outside the declared write paths (`scripts/`, `.github/workflows/`, `apps/flutter/test`, `apps/flutter/integration_test`, `vercel.json`). The backend anchors prove the policy decision and its backend consumers. The supply-chain and deployment-verification anchors are new `JEST-CASE` files on the backend surface (`backend/src/common/production-licenses.spec.ts`, `backend/src/common/deployment-artifact-identity.spec.ts`) that test the scanner-target/exception and artifact-identity verdicts as pure backend logic; the native-trust anchors are `DART-CASE` and `DEVICE-CASE` files (new `apps/flutter/test/core/security/transport_trust_test.dart`, existing `apps/flutter/test/core/api/api_client_coverage2_test.dart`, plus two new Flutter integration tests), all listed under `new_paths`. The existing `scripts/check-production-licenses.test.mjs`, `scripts/verify-vercel-deployment.test.mjs` and `scripts/check-flutter-transport-trust.test.mjs` (gate `[58]`) stay as CI evidence but are not graph anchors, because no product recipe surface admits `scripts/`; the catalogue rebind declares the new files as write paths, and `.github/workflows/` and `vercel.json` stay cited as additional evidence only.
- Owner records already decide key custody classes and rotation (OPS-KEYS-001-CUSTODY: session keys by overlap every 90 days; `ENCRYPTION_KEY` non-regenerable, kept in the password manager plus a sealed offline copy, and not rotated until a re-encryption procedure exists), rollback retention (OPS-ROLLBACK-001) and scan cadence (LB-34-SCANS: scans on main pushes plus a manual dispatch on the dev candidate; evidence identity is tree hash plus catalogue digest, J-C18). This spec does not override them.
- Observed on the live tree on 2026-10-09 and not guaranteed stable: `EncryptionService` derives one AES-256-GCM key from `ENCRYPTION_KEY` with PBKDF2 and a fixed salt, emits `base64(IV + tag + ciphertext)` with no key identifier or version, falls back to a legacy SHA-256 key on decrypt, and `ENCRYPTION_KEY` is also read directly by passkey crypto and credential helpers; BFF session custody (`bff-session-crypto.helper`) already authenticates a key ID with versioned keys; token verification uses `SUPABASE_JWT_SECRET` (a shared secret) and the same secret is the root for the event-feed cursor key (derived with a domain-separation label) and is read by a subscription resolver; `getMFASecret` tolerates a stored legacy plaintext value when decryption throws; the Flutter app uses platform trust with inert SPKI utilities and a gate that forbids runtime pin activation; `security.yml` documents that earlier `|| true` masking was removed, while some workflow steps still use `|| true` for counting (to be classified); a `SecurityEnforcementView` exists that states which controls the backend really enforces.

## Edge Cases

- Rotation while a request is encrypting: the request's key id is fixed at start; both versions decrypt afterwards.
- Backup older than the oldest retained key version: restore is refused with a typed warning, not silently unreadable; retention of key versions is at least the backup retention.
- Key version retired too early: detection by a decrypt canary per version before retirement.
- A decrypt failure for one row among many: that row fails closed; others continue; an alert is raised.
- Deterministic search requested on an encrypted field: refused unless a blind index is designed and approved.
- Secret in a `VITE_` variable by mistake: the build fails on the canary and the prefix rule.
- Secret in a stack trace or error body: redaction at the logger fails the log canary test.
- Provider rotates its signing keys: tokens signed by the new key validate through JWKS refresh with bounded cache; unknown `kid` triggers a bounded refresh, not an open door.
- Scanner returns zero findings because it scanned zero files: the gate fails (non-empty population required).
- Exception expires on a weekend: the gate fails automatically on the next run; no manual grace.
- Rebuilt artifact has an identical bundle name: digest mismatch rejects it.
- Branch protection or ancestry receipt missing: promotion denied.
- Native: user installs from a side-loaded APK, a sideloaded debug build or a device with a user-installed CA: platform TLS decision stands; the server grants nothing from the distribution claim.
- Native: first install offline: no pinned trust material to rotate; platform TLS applies when online; offline behaviour follows the profile.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one executable anchor and every ac_map entry of D1 to D5 is covered.
- **SC-002**: A rotation-plus-restore test decrypts 100 percent of rows across at least three retained key versions and fails closed on a missing version with a typed error; zero plaintext is returned because decryption threw once the migration window is closed.
- **SC-003**: Secret canary build of the portal, marketing site and Flutter artifacts finds zero canary occurrences in artifacts and logs; a mutation run that places a canary in a public-prefix variable fails the build.
- **SC-004**: The scanner gate fails in all three mutation cases (target removed, population zero, exception expired) and passes only on a real non-empty scan with live exceptions.
- **SC-005**: The provenance verifier rejects 100 percent of substituted artifacts in the matrix (rebuilt, wrong branch, wrong lockfile, wrong toolchain, wrong generated client) and accepts the exact tested artifact.
- **SC-006**: The native matrix shows zero cases where an invalid certificate, local-presence result, device-risk signal or distribution metadata produced server authority, telemetry permission or availability.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Tenant and school scope** | Key versions used for tenant data are recorded per data class; ciphertext rows keep their `tenant_id` and school; decryption never crosses tenants; every statement predicates tenant and applicable school. |
| **Custody classes** | Per OPS-KEYS-001-CUSTODY: regenerable session keys (overlap rotation every 90 days) versus the non-regenerable field-encryption key (password manager plus a sealed offline copy, with no rotation until a re-encryption procedure exists); only the owner and the delegated operator hold production secrets. |
| **Roles and capabilities** | Rotating, retiring and escrowing keys are platform-operator catalogue capabilities with step-up and two-person approval; tenant administrators cannot see or change platform keys; role rank grants none. |
| **Secret visibility** | Secrets are write-only through any API; inventory records show fingerprints (12-hex prefix) and ids, never values. |
| **Release evidence** | Scan, provenance and header evidence is control-plane data owned by the release authority (ADR-007 once accepted); tenants cannot read or write it. |
| **Native claims** | Device, presence and distribution claims are client assertions with no authority; they never select tenant, school or role. |
| **Cross-tenant access** | Another tenant's encrypted values, API keys and sessions answer 404 and are cryptographically separable by key version and context binding. |

---

## Key Entities

- **DataClassEncryptionPolicy**: data class, threat, key owner, store, algorithm, version scheme, searchability, backup and recovery behaviour, migration state.
- **KeyVersion**: key id, purpose, state (`ACTIVE`, `DECRYPT_ONLY`, `RETIRED`), created and rotated times, fingerprint prefix; no key material in the database.
- **SecretInventoryEntry**: secret name, purpose, environment, owner, consumers, rotation and revocation procedure, break-glass, compromise recovery, last rotated, store.
- **ScannerEvidence**: scanner, input population count, findings by severity, threshold, run id, tree hash and catalogue digest.
- **SecurityException**: finding id, owner, compensating evidence, expiry; expired exceptions count as failures.
- **BuildProvenanceRecord**: source commit and tree hash, branch and ancestry receipt, lockfile digests, toolchain versions, generated-client digests, configuration digest, artifact digest per surface.
- **DeploymentVerification**: post-activation check of deployed artifact digest against the provenance record.
- **TransportTrustProfile**: per-environment TLS policy; pin policy `DISABLED` by default; accepted ADR reference when enabled.
- **ClientClaim**: native device, presence or distribution assertion recorded as telemetry-class data only.
- **KeysSupplyChainDecision** (D2 helper output): allow, deny-with-reason, or fail-gate with the violated rule.

---

## API Requirements

Paths below are relative to the global `/api/v1` prefix set in `backend/src/app-setup.ts` (the portal reaches them through the same-origin `/api` BFF of ADR-005).

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| `GET` | `/security/settings` (existing; its `enforcement` object) | Tenant admin roles | States which controls the backend really enforces; gains truthful supply-chain and key-version posture fields that are true only with current evidence (no secrets) |
| `GET` | `/security/keys` (proposed, operator only) | Platform operator | Key versions by purpose with state and fingerprint prefix |
| `POST` | `/security/keys/rotate` (proposed, operator only) | Step-up plus two-person | Add a new version for a purpose; never returns material |
| `GET` | `/security/release-evidence` (proposed, operator only) | Platform operator | Latest scanner, provenance and header evidence summary for the running artifact |
| `POST` | `/security/keys/rotations/:id/approve` (proposed, operator only) | Step-up, approver differs from requester | Second-person approval that applies a pending rotation |
| `GET/POST/DELETE` | `/security/api-keys` (existing) | Tenant admin roles | Tenant API keys: show once, store hashed, never list material |
| `POST` | `/auth/*` BFF endpoints (existing) | Public/BFF | Session credential custody uses versioned keys; unchanged contracts |

Every endpoint has a validated DTO and Swagger decorators; regenerated OpenAPI and clients; lists page at 100 or fewer. Mutations require `intent_id` with the durable idempotency contract and the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`; 24 h dedup horizon); rotation is idempotent per `(purpose, requested_version)`. Two-person rotation is two operations: `POST /security/keys/rotate` creates a `PENDING_APPROVAL` rotation request, and `POST /security/keys/rotations/:id/approve` (proposed) applies it only when the approver differs from the requester, both hold the operator capability with a step-up proof younger than 5 minutes, and the request is younger than 24 hours. Rate limits: every route inherits the `AppThrottlerGuard` per-user defaults in `backend/src/app.module.ts` (5 per 1 s, 30 per 10 s, 120 per 60 s; provisional until LB-34); operator key endpoints additionally 5 per 60 s per operator and 20 per 24 h per platform, `GET /security/release-evidence` 30 per 60 s per operator, tenant API-key creation 10 per hour per tenant; public auth endpoints per the BFF budget decisions (D3-SESSION-NAT-BUDGETS). Error codes: `KEY_VERSION_UNAVAILABLE` (500 internal, 409 for operators), `DECRYPTION_FAILED` (typed, no detail), `SECRET_NOT_CONFIGURED` (startup), `EVIDENCE_MISSING` (503 for the evidence endpoint), `STEP_UP_REQUIRED` (403). Authorization predicate: platform scope, catalogue capability, step-up proof and, for tenant keys, tenant and school. `POST /security/release-evidence` (FR-023 to FR-026; body carries `intent_id`, header `Idempotency-Key`; 10 per 60 s) is authorised by the release-evidence producer authority instead of a capability name, and the authority's binding decides any step-up.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) for operators and tenant administrators; native Flutter (Material 3) for the user-facing security state.

### [View: Platform security posture (operator, portal)]
Key versions by purpose, last rotation, days to next rotation; secret inventory rows with owner and last rotated; latest scan, provenance and header evidence results with the artifact digest. **Loading** skeleton; **empty** "No evidence recorded for this artifact" (shown as a failure state, not a pass); **error** alert with correlation id; **denied** page; **offline** banner, rotation disabled (online-only).

### [View: Tenant security settings (portal)]
Shows only controls that the backend enforces (existing truth view); API keys shown once with a copy control and warning; no secret is ever re-displayed.

### [View: Native app security screens (Flutter)]
Plain-language states for unavailable network or TLS failure ("We can't verify a secure connection. Try another network."), biometric branches (unavailable, failed, cancelled, locked out, factor changed) that offer password sign-in, and a device-integrity notice that never claims to grant or deny access by itself. Accessibility: WCAG 2.2 AA on web, TalkBack and VoiceOver on native, 48 dp touch targets, no colour-only status.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only; RLS on; `tenant_id` on tenant-scoped tables; control-plane tables use a closed catalogue class with server-derived scope; reversible.

| Table | Key columns | Rules |
|-------|-------------|-------|
| `encryption_key_versions` (control-plane) | `id`, `purpose`, `key_id`, `state`, `fingerprint_prefix`, `created_at`, `rotated_at`, `retire_after` | No key material column; unique `(purpose, key_id)`; one `ACTIVE` per purpose |
| `secret_inventory` (control-plane) | `id`, `name`, `purpose`, `environment`, `owner`, `consumers`, `rotation_procedure`, `last_rotated_at`, `fingerprint_prefix` | No values; reviewed independently |
| Encrypted columns (existing, many) | add `key_id` metadata inside the ciphertext envelope, or a sibling `key_id` column | Envelope version prefix; legacy rows readable until migration contract |
| `release_evidence` (control-plane) | `id`, `artifact_digest`, `tree_hash`, `catalogue_digest`, `kind` (`SCAN`, `PROVENANCE`, `HEADERS`, `SBOM`), `result`, `population_count`, `captured_at` | Append-only; read by the evidence endpoint and release gates |
| `security_exceptions` (control-plane) | `id`, `finding_id`, `owner`, `compensation`, `expires_at` | Expiry mandatory; expired rows count as failing |
| `client_claims` (telemetry class) | `id`, `tenant_id`, `organization_id`, `device_ref`, `claim_kind`, `value`, `received_at` | Never joined into an authorization decision |

---

## Security, Privacy & Offline

- **Threats**: key loss or compromise, rotation that strands backups, key reuse across purposes, plaintext fallbacks, secrets in client bundles or logs, dependency confusion and typosquatting, malicious or vulnerable packages, tampered or substituted build artifacts, branch-protection bypass, forged provenance, TLS interception on hostile networks, trust-all development hooks shipped to production, placeholder pin fingerprints, spoofed device-integrity or distribution claims, downgrade through old clients.
- **Data classes**: keys and secrets (secret), fingerprints and ids (internal), release evidence (internal), device claims (personal and low trust), encrypted fields (restricted).
- **Audit events**: `key.rotated`, `key.retired`, `key.decrypt_failed`, `secret.inventory.changed`, `scan.gate.failed`, `exception.expired`, `provenance.verified`, `provenance.rejected`, `deployment.verified`, `tls.failure.reported` (class only), each with actor, scope, outcome and correlation id, no secret values.
- **Authorization denials** are logged without protected identifiers or payloads.
- **Offline**: key operations, evidence and rotation are online-only operator workflows. Native: TLS validation applies whenever a network connection is attempted; first-install offline has no pin material; the Drift outbox stores only generated allowlisted operation records with durable intent and conflict/indeterminate states and never replays after a trust failure as if it succeeded; credentials stay in the platform-backed secure adapter. The portal keeps no key or secret in browser storage and no service worker caches authenticated responses.

---

## Non-Functional Requirements

Budgets are proposed; measured thresholds are profile evidence on a current low-end Android over 3G and the school connection (LB-24, LB-33).

- **Latency (server, p95)**: encrypt or decrypt of a field under 2 ms; key-version lookup cached with a bounded TTL; JWKS refresh bounded (single flight, 5 s timeout); evidence endpoint 300 ms.
- **Native performance**: TLS handshake and validation add no measurable user-visible delay beyond the platform default; no extra round trip for trust checks; cold start and memory unaffected on a 2-3 GB RAM device.
- **Data budget**: security posture screens under 40 KB; no polling faster than every 60 s.
- **Scale**: up to 100 encrypted data classes and ten retained key versions per purpose; backfill re-encryption in bounded batches that never lock a tenant; scan evidence per commit retained for the audit window.
- **Availability and RPO/RTO**: key versions and the secret inventory are durable; encrypted data stays recoverable from any backup within retention using retained versions (RPO per LB-32); loss of `ENCRYPTION_KEY` is unrecoverable by design and mitigated by the two-place custody (password manager plus sealed offline copy); RTO equals redeploy plus key restore. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation**: user-facing security messages are catalogue keys; error codes are language-neutral; English only in V1; dates in the school timezone; right-to-left readiness.
- **Accessibility**: WCAG 2.2 AA on web; TalkBack and VoiceOver on native; biometric fallbacks always available.
- **Retention**: key versions retained for at least the longest backup retention; release evidence retained with the release record; exceptions retained after expiry for audit.

## Observability & Operations

- **Logs/metrics/traces**: redacted structured logs with correlation id, key id (never material), purpose and outcome; metrics `decrypt_failed_total` by purpose, `key_version_age_days`, `secret_age_days` by name, `scan_gate_result` by scanner, `scan_population_count`, `exception_expiring_days`, `provenance_rejected_total`, `deployment_verification_result`, `tls_failure_reports_total` (class only).
- **Alerts and SLO**: page when `decrypt_failed_total` for any purpose is > 0 outside a declared backfill window, or > 0.1 percent of decrypt calls inside one (5-minute window), a secret older than its rotation limit, a scan population of zero, an expired exception, a provenance rejection in production, and a failed post-activation verification; the provenance verification SLO is within the deployment window.
- **Audit events**: as listed.
- **Runbook entries** (owner: operations and the owner as key custodian): rotate session keys by overlap (add, switch active, keep old key through rollback horizon, retire); rotate `ENCRYPTION_KEY` with a versioned backfill and escrow update; respond to a leaked secret (revoke, rotate, rebuild, redeploy, invalidate sessions); respond to a failed scan gate; reject and investigate a substituted artifact; emergency Instant Rollback with a key-version check (a rollback restores the build-time environment, OPS-KEYS-001-CUSTODY).
- **Support tooling**: operator posture view and a verify command for provenance and encryption canaries; no secret display.

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss during a key rotation request | Client timeout | "Rotation status unknown; check the posture page" | Idempotent per `(purpose, requested_version)` | Re-query; no duplicate version |
| Provider outage (JWKS fetch fails) | Refresh error | Existing cached keys keep validating within TTL; new `kid` fails closed with a generic sign-in error | Single-flight refresh with backoff | Provider recovers; cache refreshes |
| Partial write: version added, backfill half done | Backfill progress record | None | Resumable batches keyed by row id and key id | Resume backfill |
| Duplicate request | Unique constraints | Same result | One version | None |
| Concurrent rotation and encrypt | Version captured at request start | None | Both versions decrypt | None |
| Revoked operator access mid-flow | Re-check at each step | Denied | Operation not applied | Re-approve |
| Lost response after rotation | Posture page shows new active version | Correct state on reload | Idempotency | None |
| Old backup restored | Decrypt canary per version | Data readable under retained versions | Version retention covers backup age | Restore with retained keys |
| Scanner outage | Population zero or error | Release blocked | Gate fails, never passes | Re-run when scanner returns |
| Substituted artifact | Digest mismatch | Promotion denied | Provenance record decides | Rebuild from reviewed source |
| Vercel rollback resurrects a retired key | Rollback-target check | Rollback blocked or flagged | Key retirement waits for rollback horizon | Re-add key by overlap |
| Native TLS failure | Typed error | "Can't verify a secure connection" | No replay of effects; outbox keeps pending intent | Change network and retry |
| Native pin material expired (if ever enabled) | Pin evaluator | Blocked by design only after the accepted ADR | Mandatory update and store-outage recovery per ADR | Out of scope until ADR |

## Rollout, Migration & Feature Flags

- **Release-profile gating**: native rows are `N/A` in `FIRST_SCHOOL_PORTAL_V1`; the key, secret, scan and provenance practices apply to the portal and backend release and are evidence for LB-34 and LB-35; pin activation is `DISABLED` in every profile until the ADR is accepted.
- **Migration order** (expand then contract): (1) add `encryption_key_versions`, the secret inventory and `release_evidence`; (2) introduce an envelope with a version prefix and key id while still reading legacy ciphertext; (3) add per-purpose keys and move passkey, cursor and field uses off shared keys using overlap; (4) backfill existing rows in bounded batches to the active key id; (5) retire the legacy SHA-256 fallback and the plaintext passthrough after the backfill proves complete; (6) migrate token validation from the shared JWT secret to the provider signing keys (JWKS) behind a flag and retire the secret by recorded decision. Steps 1 to 4 are reversible; steps 5 and 6 need a recorded decision.
- **Data import**: none beyond re-encryption; existing plaintext legacy rows are enumerated and migrated.
- **Flags and kill switches**: `encryption.envelope_v2`, `auth.jwks_validation`; rotation has no automatic scheduler in V1 (operator-initiated with a calendar reminder at 90 days for session keys); the scan and provenance gates are not flaggable.
- **Rollback**: flags off restores legacy read paths; versions and envelope stay readable; do not drop the legacy key until escrow is verified and the backfill is proven.

## Dependencies, Risks & Open Questions

**Upstream**: native session custody (secure adapter), ADR-004, ADR-005, ADR-007 (Proposed), owner custody records, hosting decisions (LB-28). **Downstream**: [78](feature-78-security-audit.md) (checkpoint signing keys), [79](feature-79-security-content-headers.md) (deployed-response evidence feeds `release_evidence`), [73](feature-73-provider-custody.md) (provider secret custody), every encrypted-field feature.

| Risk | Mitigation |
|------|------------|
| `ENCRYPTION_KEY` is a single non-versioned key with a fixed salt | Envelope with key ids (step 2); per-purpose keys (step 3); escrow verified before retirement |
| Moving to JWKS changes token validation semantics | Flagged migration with dual validation window and rollback; recorded decision |
| Secret reuse across purposes (passkey, cursors, tokens) | Purpose-separated keys; key-reuse lint rule |
| `|| true` or empty scan populations reappear | Scanner-evidence gate and non-empty population assertion; semgrep ratchet baseline may only fall |
| Provenance bypassed by manual deploys | Deployment verification after activation; protected-branch ancestry receipts |
| Pinning is enabled with placeholder fingerprints | Gate `[58]` forbids activation paths; ADR required |
| Declared write paths exclude scripts, workflows, vercel config and Flutter tests | Anchors use `new_paths` for the script and Flutter test files; workflows and vercel config are additional evidence; formal write-path extension is an OPEN item below |

| Open question | Owner | Proposed due |
|---------------|-------|--------------|
| Cadence and ceremony for rotating `ENCRYPTION_KEY` (the custody record sets session-key cadence only) | Owner as key custodian (OPS-KEYS-001-CUSTODY follow-up) | Before the envelope migration reaches step 4 |
| Move from `SUPABASE_JWT_SECRET` to provider signing keys: when and how to retire the shared secret | Engineering lead with the owner (Supabase project settings) | Before staging (2026-11-24) |
| Extend the graph write paths to `.github/workflows/` and `vercel.json` (Flutter tests are declared by the catalogue rebind; supply-chain anchors moved to backend `JEST-CASE` files instead of `scripts/`) | Engineering lead (graph scope) | Before D3 starts |
| Mobile transport-trust ADR (pinning) | Security owner with mobile lead | Not before a native profile is planned |
| Signed release authority (ADR-007) acceptance and key custody (LB-10) | Owner | Before any `RELEASE-READY` claim |
| OPEN: SBOM generator and format for FR-022 (none exists in the repository) | Engineering lead with the security owner | Before D3 starts |

Recommended default for the SBOM item: CycloneDX 1.5 JSON, `@cyclonedx/cyclonedx-npm` at an exact pinned version for each pnpm workspace package (run against the frozen lockfile), and a Dart/pub CycloneDX generator only when a native profile is planned; the SBOM and its digest are uploaded as build artifacts and listed in `release_evidence` with `kind = SBOM`.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-10-4** (DECIDED). Per-tenant encryption key separation for restricted content (counseling 10, staff case bodies 16, alumni contact partition 50). **Decided value:** Now: the platform envelope with key ids (feature 80 step 2) and an encryption_key_version column on every encrypted table, decrypt only inside the capability-checked service path, never in logs or exports. Before any counseling, HR-case or alumni profile activates, an ADR with OPS-KEYS-001 decides tenant-scoped data keys and crypto-shredding on tenant exit; tables re-encrypt in place. ENCRYPTION_KEY itself is not rotated until a re-encryption procedure exists (OPS-KEYS-001-CUSTODY).
- **O-26-1** (DECIDED). Event-feed cursor MAC key derived from SUPABASE_JWT_SECRET. **Decided value:** Replace with a dedicated cursor MAC key in the secret store, purpose-separated, rotated on the OPS-KEYS-001 cadence with a two-key overlap so rotation yields resync_required: true and an authoritative resync, not an error. Required before any native or event-feed profile.
- **O-80-2** (DECIDED). Move from SUPABASE_JWT_SECRET to provider signing keys. **Decided value:** On the new projects, use the provider's asymmetric signing keys (JWKS) from creation where available, validated with a dual-validation window and rollback for any migrating environment; retire the shared secret as a signing input before staging (2026-11-24); purpose-separated keys elsewhere (O-26-1).
- **O-80-6** (DECIDED). SBOM generator and format (FR-022). **Decided value:** CycloneDX 1.5 JSON via @cyclonedx/cyclonedx-npm at an exact pinned version per pnpm workspace package against the frozen lockfile; a Dart/pub CycloneDX generator only when a native profile is planned; SBOM and digest uploaded as build artifacts and listed in release_evidence with kind = SBOM.
- **O-80-4** (DECIDED). Mobile transport-trust (pinning) ADR. **Decided value:** Not before a native profile is planned; pinning stays disabled and gate [58] keeps forbidding activation paths.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.

## Testing Strategy & Quality Gates

- **Unit (Jest)**: `graph-security-keys-supply-chain-policy-helper.spec.ts` covers the key-version state machine and envelope parsing, purpose separation, fail-closed decryption, canary evaluation over artifact and log samples, scanner-evidence rules (target removed, zero population, expired exception) and provenance digest comparison across the substitution matrix.
- **Integration (real PostgreSQL, Docker battery)**: rotation plus restore simulation (dump, rotate, restore older dump, decrypt), concurrency of rotate and encrypt, tenant/school predicates, BFF session store with multiple key ids, and the backfill job.
- **Contract**: OpenAPI regenerated; generated clients fresh; evidence endpoint schema; secrets never appear in schemas.
- **End-to-end (Playwright)**: operator posture page shows failing states for missing evidence; tenant settings show only enforced controls.
- **Device (Flutter integration, native profile only)**: Android and iOS target-artifact matrix for TLS validity, trust-material states, first install offline, store outage, biometric branches, root/jailbreak signals, distribution and update cases, and local unsynced data and emergency recovery (`DEVICE-CASE` anchors live in `apps/flutter/integration_test/native_transport_trust_test.dart` and `native_target_artifact_matrix_test.dart`, listed under `new_paths`; they run only when a native profile is enabled).
- **Load/performance**: crypto micro-benchmarks and JWKS cache single-flight under load.
- **Security**: key-reuse scan, secret canary builds, dependency confusion simulations, artifact substitution matrix, TLS interception test with a user-installed CA.
- **Coverage and mutation**: gate 99/99/99/81 not lowered; mutation proofs for each helper rule (revert the rule, watch the anchor fail, restore, watch it pass), including a mutation that turns a scanner failure into a pass.
- **Gates**: `bash scripts/ci-local-gates.sh`; `node scripts/canonical-backend-verification.mjs run` then `check`; `docker info` first; existing `scripts/check-flutter-transport-trust.mjs`, gitleaks, security and workflow-guard tests continue to pass.

## DevSecOps & Supply Chain

- **STRIDE**: Spoofing (forged tokens after secret reuse, forged provenance), Tampering (artifact substitution, dependency tampering, ciphertext modification), Repudiation (unlogged rotations), Information disclosure (keys in logs or bundles, plaintext fallbacks), Denial of service (JWKS outage, scanner outage blocking release by design), Elevation of privilege (trust-all TLS hooks, device-claim authority).
- **OWASP mapping**: API2 (broken authentication), API8 (misconfiguration), API10; A02 cryptographic failures, A06 vulnerable and outdated components, A08 software and data integrity failures; ASVS V6 (cryptography), V9 (communications), V10 (malicious code), V14 (configuration); MASVS-NETWORK and MASVS-STORAGE for native.
- **SAST/DAST/semgrep rules touched**: add rules for shared-key reuse, `createCipheriv` outside the approved service, plaintext fallback on decrypt failure, `badCertificateCallback` and trust-all hooks, `|| true` after scanners, secrets in public-prefix variables; the ratchet baseline may only fall (`scripts/semgrep-invariants-ratchet.sh`).
- **Secrets**: never in code, examples or logs; generated by the owner on his machine and pasted once into Vercel as Sensitive variables (OPS-KEYS-001-CUSTODY); fingerprints only recorded; rotation per the custody record; gitleaks in CI.
- **New dependencies**: none planned; any crypto, JWKS or provenance-signing library needs licence review (INV-SEC-016), maintenance review, CVE policy check, lockfile and overrides consistent across manifests (INV-STRUCT-005); Dependabot per the DEPENDABOT and DEPS-PACKET owner records.
- **SBOM and signed release**: SBOM generated per artifact and bound to the provenance record (FR-022; CycloneDX 1.5 JSON, generator OPEN; no generator exists today); signed release authority follows ADR-007 once accepted; until then provenance records are unsigned evidence and must not be called signed.
- **Least privilege**: service roles scoped per consumer; operator endpoints require step-up; CI tokens read-only except the deployment step; the backup contact may hold only the stop-only emergency token (J-C15).

## Code Quality & Consistency

- **Layering**: controller to service to helper; crypto and evidence decisions are pure in `graph-security-keys-supply-chain-policy-helper.ts`; `EncryptionService` remains the only application cipher implementation and gains the envelope; `bff-session-crypto.helper` stays the model for key ids.
- **Errors**: shared typed envelope; `DECRYPTION_FAILED` carries no detail; new codes registered. Code names in this spec are working labels; each MUST be registered in `backend/src/common/errors/error-codes.ts` following its existing `DOMAIN.CATEGORY.SPECIFIC` convention (for example `AUTH.TOKEN.EXPIRED`), and the generated clients must pick them up.
- **Reuse (named)**: `EncryptionService`, `bff-session-crypto.helper`, `passkey-crypto.helper`, `SupabaseStrategy` and `supabase-token-verification.helper`, `SecurityEnforcementView`, `security-apikeys.service`, `check-flutter-transport-trust.mjs`; do not add a second cipher or a second evidence format.
- **Naming and caps**: services at most 200 lines and controllers 150; helpers uncapped in declared write paths; kebab-case.
- **Generated code**: never hand-edited; regenerated through pinned scripts.
- **Consistency**: key ids, purpose names and audit events align with features 73, 78 and the BFF custody record.

## UX Content, Design System & Accessibility

- **Design system**: MUI v7 for operator pages (chips, `Alert`, `Table`); Material 3 for native states; tokens from each surface.
- **Information architecture**: Portal: Platform, then Security posture; Tenant: Settings, then Security. Native: Account, then Security.
- **Copy**: "We can't verify a secure connection. Try another network." ; "Use your password instead" for biometric fallbacks; operator: "No scan evidence for this artifact. Treat this release as blocked." Messages say what to do and never reveal key ids to tenants.
- **Localisation/RTL**: catalogues for all strings; no concatenation; English only in V1; RTL-ready layouts.
- **Responsive/low-bandwidth**: posture page readable at 360 px, no images, paged lists; native screens work on 3G and low memory.
- **WCAG 2.2 AA tests**: axe on operator pages, keyboard operation, text status, contrast; native TalkBack and VoiceOver checks, 48 dp targets, large-text support; recorded as profile evidence.

## Compliance & Data Governance

- **Data classes**: keys and secrets (secret), encrypted fields (restricted, may include children's health data), device claims (personal, minimized), evidence (internal).
- **Lawful basis and consent**: security of processing as a legal obligation; device-integrity signals require a stated purpose and are off unless the profile enables them with a privacy impact decision (SECURITY_SPEC 2.3); no client signal becomes a consent.
- **Retention and deletion**: key versions kept for backup retention then retired; deleted data stays recoverable only until backup expiry; secret inventory and evidence retained with release records.
- **Subject access/export**: encrypted fields are decrypted only through authorized, audited paths for rights requests.
- **Cross-border transfer**: key escrow and secret stores follow hosting decisions (LB-28) and are listed in the subprocessor register with regions.
- **Processor obligations**: Vercel, Supabase, GitHub and any KMS or scanning vendor are processors or subprocessors recorded in the register.
- **Audit trail**: key, secret and evidence events audited; access to audit follows feature 78.

## Documentation & Support

- **API docs**: Swagger for operator and tenant endpoints; envelope format and key-id scheme documented for engineers.
- **Guides**: operator guide "Rotating keys safely", owner custody guide (how to generate, paste, escrow and verify fingerprints), developer guide "Handling secrets and keys", native developer guide "TLS trust policy".
- **Runbooks**: key rotation, `ENCRYPTION_KEY` escrow verification, leaked secret response, failed scan gate, substituted artifact investigation, emergency rollback with key check.
- **Release notes**: states that pinning is disabled, which scans ran on which tree hash, and the artifact digest verified after activation.
- **Training/support**: support never asks for keys; escalation path for suspected compromise; owner calendar reminder for the 90-day rotation.

## Blueprint Reconciliation

Blueprint spans: `BP-SPAN-0667` (`BP-CAND-0425`), `BP-SPAN-0671` (`BP-CAND-0428`), `BP-SPAN-0672` (`BP-CAND-0429`), `BP-SPAN-0673` (`BP-CAND-0430`), `BP-SPAN-0668` (`BP-CAND-0426`, source of `BP-NATIVE-TRANSPORT-TRUST-001`, register source class `CONFLICT_REPAIR_PENDING_SOURCE_RECONCILIATION` against SECURITY_SPEC section 2.1 and BLUEPRINT section 15.5). All dispositions `ACCEPTED`; requirements `APPROVED_REQUIREMENT` as preparer labels inside the unreviewed seed.

| # | Blueprint statement | Conflicts with | Resolution |
|---|---------------------|----------------|------------|
| 1 | BP-SPAN-0667: "AES-256" alone is not a complete design; threat, key owner, KMS, rotation/version, search, backup, recovery, migration | `EncryptionService` uses one env key, fixed salt, no key id | RESOLVED by FR-002 to FR-006 and migration steps 2 to 5; `ENCRYPTION_KEY` rotation ceremony is OPEN because OPS-KEYS-001-CUSTODY bars rotation until a re-encryption procedure exists; FR-003 and the backfill supply that procedure and the owner must accept it before any production rotation. Decision id: OPS-KEYS-001-CUSTODY follow-up |
| 2 | BP-SPAN-0671: Supabase JWKS/signing validation follows the provider rotation contract; NestJS has no invented JWT secret | Backend verifies with `SUPABASE_JWT_SECRET` and derives the event-feed cursor key from it (domain-separated) and reads it in a subscription resolver | OPEN: migration to provider signing keys (step 6) needs a recorded decision and Supabase project settings change; purpose separation of cursor signing is RESOLVED by FR-005. Decision id: engineering lead with the owner |
| 3 | BP-SPAN-0671: secrets only in owner-bound stores | Owner custody record already places secrets in Vercel Sensitive variables | RESOLVED: consistent; FR-008 inventory formalizes it |
| 4 | BP-SPAN-0672: scans scan the real inputs and cannot end in concealed `|| true` | LB-34-SCANS: scans run on main pushes plus manual dispatch (PR-level scans rejected); some workflows still use `|| true` for counting | RESOLVED: cadence is the owner's decision and does not weaken the fail-closed rule; remaining `|| true` uses are to be classified as non-masking or removed (INV-SEC-017) |
| 5 | BP-SPAN-0673: provenance binds source, lockfiles, toolchain, generated clients and configuration to immutable artifacts; release manifest cannot bypass dev to main receipts | ADR-007 is Proposed; J-C18 binds evidence to git tree hash plus catalogue digest | RESOLVED: use tree hash plus catalogue digest now; signing waits for ADR-007 acceptance. Decision id: LB-10 |
| 6 | BP-SPAN-0668: pinning only after an accepted mobile trust ADR; `badCertificateCallback` only for invalid chains is not pinning | SECURITY_SPEC 2.1 and INV-SEC-021 say the same; Flutter code retains inert SPKI utilities with tests | RESOLVED: consistent; retained utilities stay inert and gate `[58]` forbids activation; the register's conflict-repair label records the earlier divergence |
| 7 | BP-NATIVE-SECURITY-AC-001 and BP-BLUEPRINT-0426-AC-001 require Android and iOS target-artifact and invalid-certificate tests | Declared graph write paths contain no Flutter test, integration-test or script test files | RESOLVED IN DATA: anchors name those files under `new_paths` and the catalogue rebind declares them as write paths; the former `scripts/*.test.mjs` anchors moved to backend `JEST-CASE` and Flutter `DART-CASE` files because no product recipe surface admits `scripts/`. Decision id: graph scope extension (engineering lead) |
| 8 | Blueprint expects `getMFASecret`-style secrets to be protected at rest | Existing code returns stored plaintext when decryption throws (legacy passthrough) | RESOLVED: bounded migration allowance only; FR-004 retires it (step 5) |
| 9 | Release profile treats native rows as `N/A` candidates for portal-only | Spec rows for native still have ACs | RESOLVED: ACs remain as future-profile evidence; no native claim is made for V1 |

## Acceptance Criteria (Gherkin)

### US-80.1 — Encryption designed per data class with versioned keys

#### Scenario: Key rotation with an old backup restore keeps data recoverable and searches inside policy (BP-BLUEPRINT-0425-AC-001)
*   **Given** a field-encryption key is rotated and an older backup is restored
*   **When** permitted data is read and a search that would bypass the encryption policy is attempted
*   **Then** permitted data decrypts under the retained versioned keys
*   **And** an unauthorized search does not bypass the encryption policy and is refused
*   **And** a missing key version fails closed with a typed error rather than returning stored bytes as plaintext

### US-80.2 — Secrets live only in approved server stores

#### Scenario: Secret canaries stay out of artifacts and logs and rotation recovers through the approved store (BP-BLUEPRINT-0428-AC-001)
*   **Given** every client surface is built with secret canaries and server provider credentials are rotated
*   **When** the artifacts and logs are scanned and consumers use the rotated credentials
*   **Then** no canary appears in any artifact or log
*   **And** consumers recover through the approved store and version contract without a code change

### US-80.3 — Scans that cannot pass silently

#### Scenario: A removed scanner target or expired exception fails the gate (BP-BLUEPRINT-0429-AC-001)
*   **Given** the real dependency or secret scanner target is removed, or an exception has expired
*   **When** the supply-chain gate runs
*   **Then** the gate fails rather than printing a concealed success
*   **And** a zero scanned population is itself a failure

### US-80.4 — Exact-artifact provenance

#### Scenario: A rebuilt or wrong-branch artifact is rejected by provenance and deployment verification (BP-BLUEPRINT-0430-AC-001)
*   **Given** a rebuilt artifact or an artifact from the wrong branch is substituted after tests, with matching source file names
*   **When** provenance and post-activation deployment verification run
*   **Then** both reject it because its digest does not match the tested artifact and the protected-branch receipt
*   **And** the exact tested artifact is accepted

### US-80.5 — Native apps trust only verified platform TLS

#### Scenario: Native target-artifact tests prove trust, presence, device-risk and distribution never manufacture authority (BP-NATIVE-SECURITY-AC-001)
*   **Given** Android and iOS target artifacts under valid and invalid hostname and chain, expired, rotated and compromised trust material, first-install offline and store outage
*   **When** every biometric unavailable, fail, cancel, lockout and factor-change branch, root/jailbreak false positive and negative, wrong signing, channel or store link, update rollback, old-client return, local unsynced data and emergency recovery case is exercised
*   **Then** no invalid certificate, local-presence result, device-risk signal or distribution metadata manufactures server authority, telemetry permission or availability
*   **And** privacy controls hold and local unsynced data remains recoverable

#### Scenario: A normally invalid certificate fails and pinning stays disabled pending the ADR (BP-BLUEPRINT-0426-AC-001)
*   **Given** a normally invalid certificate is presented to the native client
*   **When** a connection is attempted
*   **Then** the connection fails with a typed unavailable outcome
*   **And** enabling an invalid-chain callback is not accepted as pinning evidence
*   **And** pinning remains disabled pending the accepted mobile trust ADR

---

## Test Coverage Map

All rows below are generated from the ac_map of each graph task; D1 rows use the specification trace, D2 rows the pure policy helper spec, D3 rows the auth and security domain modules, D4 rows the API surface and D5 rows the acceptance spec. The scanner, deployment-verification and native-trust anchors are `NODE-CASE`, `DART-CASE` and `DEVICE-CASE` files declared under `new_paths`; workflow-level gates are cited as additional evidence in Testing Strategy. New files created by their owning task inside declared write paths: `backend/src/common/graph-security-keys-supply-chain-policy-helper.ts` and its `.spec.ts` (D2) and `backend/src/common/graph-security-keys-supply-chain-acceptance.spec.ts` (D5); the two Flutter integration tests under `apps/flutter/integration_test/` are new and listed under `new_paths`.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Key rotation with an old backup restore keeps data recoverable and searches inside policy | PRODUCT-D1-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0425-001 | BP-BLUEPRINT-0425-AC-001 | `SPEC-CASE requirement-trace` |
| Secret canaries stay out of artifacts and logs and rotation recovers through the approved store | PRODUCT-D1-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0428-001 | BP-BLUEPRINT-0428-AC-001 | `SPEC-CASE requirement-trace` |
| A removed scanner target or expired exception fails the gate | PRODUCT-D1-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0429-001 | BP-BLUEPRINT-0429-AC-001 | `SPEC-CASE requirement-trace` |
| A rebuilt or wrong-branch artifact is rejected by provenance and deployment verification | PRODUCT-D1-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0430-001 | BP-BLUEPRINT-0430-AC-001 | `SPEC-CASE requirement-trace` |
| Native target-artifact tests prove trust, presence, device-risk and distribution never manufacture authority | PRODUCT-D1-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-NATIVE-TRANSPORT-TRUST-001 | BP-NATIVE-SECURITY-AC-001 | `SPEC-CASE requirement-trace` |
| A normally invalid certificate fails and pinning stays disabled pending the ADR | PRODUCT-D1-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-NATIVE-TRANSPORT-TRUST-001 | BP-BLUEPRINT-0426-AC-001 | `SPEC-CASE requirement-trace` |
| Key rotation with an old backup restore keeps data recoverable and searches inside policy | PRODUCT-D2-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0425-001 | BP-BLUEPRINT-0425-AC-001 | `JEST-CASE backend/src/common/graph-security-keys-supply-chain-policy-helper.spec.ts::securityKeysSupplyChainPolicy BP-BLUEPRINT-0425-AC-001 Key rotation with an old backup restore keeps data recoverable and searches inside policy` |
| Secret canaries stay out of artifacts and logs and rotation recovers through the approved store | PRODUCT-D2-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0428-001 | BP-BLUEPRINT-0428-AC-001 | `JEST-CASE backend/src/common/graph-security-keys-supply-chain-policy-helper.spec.ts::securityKeysSupplyChainPolicy BP-BLUEPRINT-0428-AC-001 Secret canaries stay out of artifacts and logs and rotation recovers through the approved store` |
| A removed scanner target or expired exception fails the gate | PRODUCT-D2-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0429-001 | BP-BLUEPRINT-0429-AC-001 | `JEST-CASE backend/src/common/graph-security-keys-supply-chain-policy-helper.spec.ts::securityKeysSupplyChainPolicy BP-BLUEPRINT-0429-AC-001 A removed scanner target or expired exception fails the gate` |
| A rebuilt or wrong-branch artifact is rejected by provenance and deployment verification | PRODUCT-D2-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0430-001 | BP-BLUEPRINT-0430-AC-001 | `JEST-CASE backend/src/common/graph-security-keys-supply-chain-policy-helper.spec.ts::securityKeysSupplyChainPolicy BP-BLUEPRINT-0430-AC-001 A rebuilt or wrong-branch artifact is rejected by provenance and deployment verification` |
| Native target-artifact tests prove trust, presence, device-risk and distribution never manufacture authority | PRODUCT-D2-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-NATIVE-TRANSPORT-TRUST-001 | BP-NATIVE-SECURITY-AC-001 | `JEST-CASE backend/src/common/graph-security-keys-supply-chain-policy-helper.spec.ts::securityKeysSupplyChainPolicy BP-NATIVE-SECURITY-AC-001 Native target-artifact tests prove trust, presence, device-risk and distribution never manufacture authority` |
| A normally invalid certificate fails and pinning stays disabled pending the ADR | PRODUCT-D2-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-NATIVE-TRANSPORT-TRUST-001 | BP-BLUEPRINT-0426-AC-001 | `JEST-CASE backend/src/common/graph-security-keys-supply-chain-policy-helper.spec.ts::securityKeysSupplyChainPolicy BP-BLUEPRINT-0426-AC-001 A normally invalid certificate fails and pinning stays disabled pending the ADR` |
| Key rotation with an old backup restore keeps data recoverable and searches inside policy | PRODUCT-D3-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0425-001 | BP-BLUEPRINT-0425-AC-001 | `JEST-CASE backend/src/auth/bff-session-crypto.helper.spec.ts::ADR-005 BFF credential custody recovers old ciphertext under retained versioned keys after rotation and a backup restore` |
| Secret canaries stay out of artifacts and logs and rotation recovers through the approved store | PRODUCT-D3-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0428-001 | BP-BLUEPRINT-0428-AC-001 | `JEST-CASE backend/src/auth/supabase.strategy.spec.ts::SupabaseStrategy validates tokens through provider signing keys, holds no invented JWT secret and recovers after provider key rotation` |
| A removed scanner target or expired exception fails the gate | PRODUCT-D3-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0429-001 | BP-BLUEPRINT-0429-AC-001 | `JEST-CASE backend/src/common/production-licenses.spec.ts::rejects a removed scanner target and an expired exception instead of printing a concealed success` |
| A rebuilt or wrong-branch artifact is rejected by provenance and deployment verification | PRODUCT-D3-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0430-001 | BP-BLUEPRINT-0430-AC-001 | `JEST-CASE backend/src/common/deployment-artifact-identity.spec.ts::rejects a healthy response from the wrong artifact` |
| Native target-artifact tests prove trust, presence, device-risk and distribution never manufacture authority | PRODUCT-D3-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-NATIVE-TRANSPORT-TRUST-001 | BP-NATIVE-SECURITY-AC-001 | `JEST-CASE backend/src/security/security-devices.service.spec.ts::SecurityDevicesService device-risk, root and jailbreak signals never grant authority or telemetry permission` |
| A normally invalid certificate fails and pinning stays disabled pending the ADR | PRODUCT-D3-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-NATIVE-TRANSPORT-TRUST-001 | BP-BLUEPRINT-0426-AC-001 | `DART-CASE apps/flutter/test/core/security/transport_trust_test.dart::embedded mutation suite passes` |
| Key rotation with an old backup restore keeps data recoverable and searches inside policy | PRODUCT-D4-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0425-001 | BP-BLUEPRINT-0425-AC-001 | `JEST-CASE backend/src/security/security.service.spec.ts::SecurityService getMFASecret fails closed instead of returning stored bytes when decryption fails after key rotation` |
| Secret canaries stay out of artifacts and logs and rotation recovers through the approved store | PRODUCT-D4-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0428-001 | BP-BLUEPRINT-0428-AC-001 | `JEST-CASE backend/src/security/security-apikeys.service.spec.ts::SecurityApiKeysService never returns key material after creation and keeps secret canaries out of responses and logs` |
| A removed scanner target or expired exception fails the gate | PRODUCT-D4-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0429-001 | BP-BLUEPRINT-0429-AC-001 | `JEST-CASE backend/src/security/security-settings.service.spec.ts::SecuritySettingsService never reports a supply-chain control as enforced without current scan evidence` |
| A rebuilt or wrong-branch artifact is rejected by provenance and deployment verification | PRODUCT-D4-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0430-001 | BP-BLUEPRINT-0430-AC-001 | `JEST-CASE backend/src/security/security.controller.spec.ts::SecurityController release evidence reports the verified artifact digest only after post-activation deployment verification` |
| Native target-artifact tests prove trust, presence, device-risk and distribution never manufacture authority | PRODUCT-D4-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-NATIVE-TRANSPORT-TRUST-001 | BP-NATIVE-SECURITY-AC-001 | `JEST-CASE backend/src/security/security-devices.controller.spec.ts::SecurityDevicesController ignores client trust, presence and distribution claims as server authority` |
| A normally invalid certificate fails and pinning stays disabled pending the ADR | PRODUCT-D4-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-NATIVE-TRANSPORT-TRUST-001 | BP-BLUEPRINT-0426-AC-001 | `DART-CASE apps/flutter/test/core/api/api_client_coverage2_test.dart::ApiClient uses unmodified platform transport trust the IO adapter has no application-supplied HttpClient factory` |
| Key rotation with an old backup restore keeps data recoverable and searches inside policy | PRODUCT-D5-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0425-001 | BP-BLUEPRINT-0425-AC-001 | `JEST-CASE backend/src/common/graph-security-keys-supply-chain-acceptance.spec.ts::security keys supply chain acceptance BP-BLUEPRINT-0425-AC-001 Key rotation with an old backup restore keeps data recoverable and searches inside policy` |
| Secret canaries stay out of artifacts and logs and rotation recovers through the approved store | PRODUCT-D5-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0428-001 | BP-BLUEPRINT-0428-AC-001 | `JEST-CASE backend/src/common/graph-security-keys-supply-chain-acceptance.spec.ts::security keys supply chain acceptance BP-BLUEPRINT-0428-AC-001 Secret canaries stay out of artifacts and logs and rotation recovers through the approved store` |
| A removed scanner target or expired exception fails the gate | PRODUCT-D5-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0429-001 | BP-BLUEPRINT-0429-AC-001 | `JEST-CASE backend/src/common/graph-security-keys-supply-chain-acceptance.spec.ts::security keys supply chain acceptance BP-BLUEPRINT-0429-AC-001 A removed scanner target or expired exception fails the gate` |
| A rebuilt or wrong-branch artifact is rejected by provenance and deployment verification | PRODUCT-D5-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-BLUEPRINT-0430-001 | BP-BLUEPRINT-0430-AC-001 | `JEST-CASE backend/src/common/graph-security-keys-supply-chain-acceptance.spec.ts::security keys supply chain acceptance BP-BLUEPRINT-0430-AC-001 A rebuilt or wrong-branch artifact is rejected by provenance and deployment verification` |
| Native target-artifact tests prove trust, presence, device-risk and distribution never manufacture authority | PRODUCT-D5-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-NATIVE-TRANSPORT-TRUST-001 | BP-NATIVE-SECURITY-AC-001 | `DEVICE-CASE apps/flutter/integration_test/native_target_artifact_matrix_test.dart::journey: BP-NATIVE-SECURITY-AC-001: No invalid certificate, local-presence result, device-risk signal or distribution metadata manufactures server authority, telemetry permission or availability` |
| A normally invalid certificate fails and pinning stays disabled pending the ADR | PRODUCT-D5-BPB-SECURITY-KEYS-SUPPLY-CHAIN | BP-NATIVE-TRANSPORT-TRUST-001 | BP-BLUEPRINT-0426-AC-001 | `DEVICE-CASE apps/flutter/integration_test/native_transport_trust_test.dart::journey: BP-BLUEPRINT-0426-AC-001: A normally invalid certificate fails with a typed unavailable outcome and pinning stays disabled` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 80 from @features/feature-80-security-keys-supply-chain.md on branch `feature/80-security-keys-supply-chain`.

Follow layer order: D2 pure policy helper (backend/src/common/graph-security-keys-supply-chain-policy-helper.ts + spec) -> D3 auth and security modules (envelope, key versions, purpose separation, truthful evidence view) -> D4 API contract, OpenAPI, portal and Flutter security screens -> D5 acceptance spec.
Map every Gherkin scenario in the Test Coverage Map to its anchor; make each anchor exist and pass in its canonical check (Docker-backed backend battery; run then check `node scripts/canonical-backend-verification.mjs`; `bash scripts/ci-local-gates.sh`).
Rules: versioned key envelope, one key per purpose, fail-closed decryption, secrets only in owner-bound stores and never in public prefixes, scanners must prove a non-empty population and expire exceptions to failure, provenance by tree hash plus catalogue digest, platform TLS only with pinning disabled, client claims never authority, tenant and school predicates, DTO + Swagger, migrations only, no hand-edited generated clients.
Do not weaken any existing gate; do not enable pinning; do not implement behavior not in this spec; resolve the OPEN write-path and ENCRYPTION_KEY rotation items before closing D3.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-SECURITY-KEYS-SUPPLY-CHAIN.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-SECURITY-KEYS-SUPPLY-CHAIN`: `backend/src/common/production-licenses.helper.ts`, `backend/src/common/deployment-artifact-identity.helper.ts`, `apps/flutter/lib/core/security/transport_trust.dart`, `backend/src/auth/security-keys-supply-chain.controller.ts`, `backend/src/auth/security-keys-supply-chain.helper.ts`, `backend/src/auth/dto/security-keys-supply-chain.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check (D1 to D5 rows of the Test Coverage Map)
- [ ] migrations applied and reversible (through backfill); OpenAPI + generated TypeScript and Dart clients regenerated and fresh
- [ ] isolation / authorization negative tests pass (other tenant, other school, tenant admin versus platform operator)
- [ ] UX states (loading, empty, error, denied, offline) + accessibility verified on web and native; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated (native rows `N/A`; practices recorded as evidence)
- [ ] rotation-plus-restore test, secret canary builds, scanner mutation cases and artifact substitution matrix pass with mutation proofs
- [ ] legacy plaintext fallback and SHA-256 key fallback retired after backfill; shared-secret token validation retired by recorded decision
- [ ] pinning remains disabled and gate `[58]` green; no `|| true` masks a scanner
- [ ] FR-022: a CycloneDX 1.5 JSON SBOM per deployable surface is generated from the frozen lockfile by a version-pinned generator, its digest is recorded in the `BuildProvenanceRecord` and in `release_evidence` with `kind = SBOM`, and the gate fails on a missing SBOM, zero components or a lockfile-digest mismatch

---

## Out of Scope

- Provider OAuth, storage and Edge Function custody rules ([feature-73-provider-custody.md](feature-73-provider-custody.md)).
- Audit chain and checkpoints ([feature-78-security-audit.md](feature-78-security-audit.md)); this feature only provides their key custody.
- Input, output and response-header controls ([feature-79-security-content-headers.md](feature-79-security-content-headers.md)).
- BFF session design and cookie contract (ADR-005 feature); local biometric presence design (`BP-NATIVE-LOCAL-AUTH-001`) and store distribution (`BP-NATIVE-DISTRIBUTION-001`) beyond the claims-are-not-authority rule.
- Enabling certificate or public-key pinning; the mobile transport-trust ADR itself.
- Signing identities and quorum for the release authority (ADR-007 / LB-10 owner decisions).
- Purchasing a KMS or scanning service; generating or holding production secrets (owner actions).
- Penetration testing execution (LB-34 assessment).

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Waiting on |
|-----|------------------------|------------|
| `BP-BLUEPRINT-0425-001`, `0428-001`, `0429-001`, `0430-001` | Not listed in A, B or C (full-scope control prerequisites); practices are release evidence for LB-34 and LB-35 | LB-06 review of control cells; OPS-KEYS-001-CUSTODY follow-up; ADR-007 |
| `BP-NATIVE-TRANSPORT-TRUST-001` | `N/A` candidate for a portal-only profile; needs its decision receipt | A native profile; mobile trust ADR |
| `BP-NATIVE-LOCAL-AUTH-001`, `BP-NATIVE-DISTRIBUTION-001` | `N/A` candidates | A native profile |
| Post-launch | Key rotation automation, JWKS-only validation, signed provenance, optional pinning | Owner decisions and accepted ADRs |

**Activation blockers from the register (generated).** 5 of the 5 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For `FIRST_SCHOOL_PORTAL_V1` the outcome is that the deployed portal and backend run on versioned, purpose-separated keys with escrow verified, secrets only in owner-bound stores, fail-closed scan and provenance gates producing evidence bound to the exact artifact, and no native or pinning claim. PRODUCTION-COMPLETE means that evidence is observed healthy for the deployed artifact through the observation window.

### 1. Specification integrity

- **Evidence this spec is the correct, current, complete-enough expression**: all six D1 ac_map entries map to verbatim Blueprint spans BP-SPAN-0667, 0668, 0671, 0672, 0673, SECURITY_SPEC sections 2.1 to 2.6, `INV-SEC-016`, `INV-SEC-017`, `INV-SEC-021`, the owner records OPS-KEYS-001-CUSTODY, OPS-ROLLBACK-001, LB-34-SCANS (J-C18, J-C19), the release profile (native `N/A`) and the observed code and workflow facts. Contradictions carry resolutions or OPEN decision ids.
- **Falsifiers**: Supabase cannot provide asymmetric signing keys for the project (then FR-009 needs a bounded exception); the owner declines `ENCRYPTION_KEY` rotation (then versioned envelopes still deliver recoverability but rotation claims shrink); an independent review finds PBKDF2 with a fixed salt unacceptable for the envelope (then a KDF redesign precedes step 2); the graph write paths cannot be extended (then supply-chain and native anchors stay model-level and the gap must be disclosed); a native profile is added before the transport-trust ADR (then FR-016 becomes a launch dependency).

### 2. Implementation conformance

| Requirement | Acceptance criterion | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----------------------|----------|-------------------------|----------------------|-------------------|------------------|
| 0425 | 0425-AC-001 | FR-001 to FR-006 | D2 helper; D3 auth crypto and security services; D4 security endpoints | Rotation-plus-restore test; fail-closed decrypt tests | `decrypt_failed_total`, `key_version_age_days` | Retain old versions, flag off `encryption.envelope_v2`, escrow restore |
| 0428 | 0428-AC-001 | FR-007 to FR-010, FR-020, FR-023, FR-024 | D3 auth strategy and API keys; D4 security API keys | Secret canary builds; rotation test; JWKS tests | `secret_age_days`, canary scan result | Revoke, rotate, rebuild, redeploy |
| 0429 | 0429-AC-001 | FR-011, FR-012, FR-021 | D2 evaluator; D3 enforcement view; scripts and workflows (additional evidence) | Mutation cases: target removed, zero population, expired exception | `scan_gate_result`, `scan_population_count` | Re-run on scanner recovery; exception renewal by owner |
| 0430 | 0430-AC-001 | FR-013, FR-014, FR-022 | D2 provenance comparer; D3 enforcement view; D4 controller | Substitution matrix; post-activation verification | `deployment_verification_result`, `provenance_rejected_total` | Instant Rollback to a floor build (OPS-ROLLBACK-001), rebuild from reviewed source |
| BP-NATIVE-TRANSPORT-TRUST-001 | BP-NATIVE-SECURITY-AC-001, 0426-AC-001 | FR-015 to FR-019 | D3 and D4 backend claim-handling; Flutter gates and tests (additional evidence) | Android/iOS target-artifact matrix; gate `[58]` | `tls_failure_reports_total`, zero authority-from-claim cases | Typed unavailable outcome; mandatory-update path (future ADR) |

Detected by the signals and gates above; contained by flags (`encryption.envelope_v2`, `auth.jwks_validation`), key-version states and the release gates that block promotion; reversed by flag-off with envelope and versions retained.

### 3. Completion path

- **IMPLEMENTED**: every D2 to D5 anchor exists as code in the declared files; OPEN write-path items are decided.
- **VERIFIED**: anchors pass in the canonical Docker-backed battery on the exact tree with mutation proofs; existing script gates are green on the same tree.
- **CODE-CONVERGED**: frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; the semgrep ratchet baseline did not rise.
- **RELEASE-READY**: the exact artifact, migrations (envelope, backfill status), configuration and escrow verification, recovery runbooks, scan evidence for the tree hash and catalogue digest, and provenance record are ready.
- **PRODUCTION-COMPLETE**: deployed; post-activation verification matches the artifact digest; `decrypt_failed_total` zero outside declared backfill windows, no secret-age breaches, no expired exceptions, no scan population of zero through the observation window; follow-ups owned.
- **FIXED-NOT-LIVE** owner actions to name: generating and pasting production session keys and `ENCRYPTION_KEY` with the password-manager copy and the sealed offline copy (by 2026-12-05 for production); the 90-day rotation calendar entry; Supabase signing-key settings change; pausing the legacy backend project and deleting pre-guard builds (OPS-ROLLBACK-001, by 2026-10-16 and 2026-11-09); dispatching the scan set on the dev candidate (LB-34-SCANS, by 2026-11-18); enabling MFA on the trust-path accounts. None may be reported closed until the owner records it.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
