# Required key custody and evidence limits

Status: internally verified, not independently verified. This is a record of
required custody, not a claim that keys have been generated, installed, rotated,
destroyed or independently inspected. No key material or fingerprints belong in
this record.

## Authority and scope

The sources below govern different classes of material. A passing source test
does not demonstrate human custody, hardware properties, protected installation
or a production ceremony. Those require the owner and retained target/device
evidence. This document does not create new release authority.

## Release signing and trust installation

Source: `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`, section 2
(trust root), section 2a (local staging), OWNER-RELEASE-001 section 6,
RC-1/RC-2/RC-5, and boot-policy receipt clauses BR-1 through BR-23.

- Production private signing material must never enter the repository,
  artifacts, manifests, logs or ordinary Vercel runtime configuration. Public
  verification material is intentionally distributed to verifiers.
- The owner must retain an offline hardware root and backup, with non-exportable
  human signing custody. Each owner signature requires PIN, physical touch and
  comparison of the exact statement before signing. No agent may hold, drive or
  sign with a real release key.
- Key generation, custody evidence and protected trust-root installation are
  owner acts. Root verification material and the boot-policy digest must be
  installed through a protected owner-controlled configuration/release path and
  checked against reviewed source/build provenance.
- BR-1 prohibits agent, worker, CI or other automated signing of boot-policy
  installation receipts. CI may prepare unsigned digest/provenance evidence
  only. BR-2 requires the single owner's signature under the current
  single-human policy, not two keys masquerading as two human approvals. BR-3
  requires the recovery root rather than an online owner key to install or
  replace trust policy.
- BR-7 through BR-23 require protected receipt inputs, digest/target/provenance
  binding, current trusted keys, signature and anti-rollback checks before an
  installed source exists. Missing, ambiguous or unverifiable installation must
  not become trust by fallback.
- Staging custody is separate: policy bytes, digest and a disposable test
  signing key stay outside the repository on the staging host. The key must be
  generated for staging only, trusted by no production/pilot policy, never
  registered as release-authority material, and destroyed with the staging
  stack. Staging evidence is not production trust evidence.

Required evidence still includes the owner's hardware/custody and recovery
records, protected installation receipt, key revocation/rotation procedures and
exact target binding. This pack does not attest to those acts.

## Web-session encryption and handle hashing

Source: `docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md`, Decision items 2–4
and AUTH-WEB-AC-001 through AUTH-WEB-AC-010.

- Browser JavaScript must receive no provider access or refresh token. The
  browser holds only the opaque session cookie under the reviewed cookie
  contract.
- The server must store a keyed hash of the handle, not the plaintext handle.
  Provider refresh material must be encrypted at rest under a versioned
  server-only key held in Vercel's secret store.
- Rotation must support read-old/write-new overlap and be rehearsed. Logs must
  contain neither tokens nor cookie material. Database/RLS access, backups,
  deletion and incident recovery must treat the rows as secret-bearing data.
- The ADR explicitly records the old browser-persisted session as transitional
  non-conformance and a release blocker, not accepted custody. Source-level BFF
  tests do not prove live key-store configuration, rotation or full migration.

## Native provider session

Source: `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md`, sections 2–5,
7–9, F1–F15, D1–D6 and Activation; read its accepted Amendment A1 without
treating it as acceptance of the parent ADR. The parent's Status remains
Proposed and the native profile stays disabled.

- A single native session authority must own one platform-backed secure adapter.
  Only the rotating provider refresh credential is reusable at rest, in one
  refresh-only entry with generation/user fencing metadata and an expired
  unsigned access-token placeholder.
- Provider access tokens stay in authority memory and are released only per
  request to the authenticated NestJS transport. Upstream OAuth refresh material
  must not be retained. No credential belongs in Drift, preferences, diagnostic
  output, URLs, queued bodies or a second persistence adapter.
- iOS custody requires after-first-unlock, this-device-only Keychain
  accessibility with no sync or backup. Android requires explicit
  Keystore-backed storage, a StrongBox request with TEE fallback, and measured
  security level; software-only custody cannot enable a profile.
- Backup and device transfer must exclude the credential store. Missing
  installation markers require purge before provider initialization. Legacy
  migration requires verified read-back before deleting the old representation,
  with admission blocked on failure.
- Refresh serialization, crash ambiguity, generation fencing and
  purge/revocation triggers must follow the ADR; connectivity failure must not
  be guessed to mean revocation. Real-device evidence is required before
  enablement, not just package selection or simulator tests.

## Native offline database key

Source: `docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md`,
Decision items 1–7, Key lifecycle, Backup exclusion, Shared device and logout,
and Verification evidence before enablement. Its Status is Proposed/awaiting
owner approval even though an Accepted date field is also present; this pack
does not resolve that inconsistency into release permission.

- Required design: SQLCipher-encrypted Drift storage and companions, with one
  device-generated random 256-bit installation key, never
  password/PIN/user/device-derived or transmitted.
- A separate local-store key custodian owns a distinct entry in the same secure
  adapter as native session custody. It has no transport path and must not read
  the session entry; the session authority must not read the database key entry.
- The key is device-only, non-backed-up and excluded from transfer; the database
  files must also be excluded. iOS accessibility and Android hardware-level
  evidence must follow the ADR. Software-only wrapping is not adequate for an
  enabled profile.
- Generation requires secure randomness and verified adapter read-back before
  database creation. Missing/unreadable/wrong keys require the defined
  purge/resync and explicit indeterminate handling of potentially unsynced
  writes, never plaintext fallback or guessed keys.
- The proposed plaintext purge is conditional on no native build having shipped;
  otherwise the ADR requires a verified migration decision. ADR-011 is not
  provider-session-custody approval. Device tests and owner approval remain
  required.

## Provider signing keys and backend verification

Source: `docs/architecture/specs/SECURITY_SPEC.md`, section 1.3, and
`INV-SEC-026` in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (also
`INV-SEC-104` for legacy dual-mode restrictions).

- Backend verification must separate ES256/EC P-256, RS256/RSA of at least 2048
  bits, and explicitly configured legacy HS256 key sources. An untrusted token
  must not supply trusted keys or discovery URLs; a JWKS public key must never
  become an HMAC secret.
- Asymmetric verification requires an exact configured-project JWKS key id and
  compatible algorithm/use/operations. Discovery must derive from the configured
  project, refuse redirects and bound body size, time, cache lifetime and
  refresh rate. Unknown/unavailable required keys and invalid signatures must
  deny authentication.
- HS256 requires its separately configured shared secret and explicit dual mode
  in a non-release runtime. It is not a release fallback. Issuer, audience,
  expiry and surface-specific session claims remain mandatory.
- This is verification-key policy, not evidence that BrightPath holds the
  provider's asymmetric private signing keys. Provider custody and configuration
  receipts are not supplied by this pack.

## Historical custody exception: do not repeat

`docs/evidence/p2-release-authority-remaining-20261127.md:287` records that
commit `ad4df21bda` was signed by the agent with the owner's SSH key on a chat
instruction. This is a source-recorded event, not a new inspection of a private
key or verification of that signature. No fingerprint or key material is
reproduced here.

That event must not be presented as proof of human-exclusive custody or approval
of release-authority signing. Git commit signing and ADR-007 release signatures
have different purposes; the historical event does not authorize an agent to use
either owner's real key. Future owner ceremonies must be performed by the owner
under the applicable custody rules. This documentation-only task does not access
keys, sign owner statements or certify remediation of the historical exception.

## Open evidence and boundaries

A complete algorithm/key inventory, named custodians and access reviews,
rotation/recovery/revocation drill receipts, hardware custody evidence and live
secret-store/device configuration are not established here. The
[ASVS mapping](ASVS_L2_MAPPING.md) therefore leaves custody and inventory gaps
explicit. See also the [WSTG map](WSTG_TEST_MAP.md) and
[secret history scan](SECRET_HISTORY_SCAN.md).

Owner ruling for item 46: internally verified, not independently verified; no
Snyk upload and no history scrub. The historical scan does not prove leaked
credentials were rotated or revoked. Contact remains
security@brightpath.education.
