# ADR-012: Native provider-session custody (refresh-only, one authority, one secure adapter)

- **Status:** Accepted
Custody-Evidence: INV-SEC-022
- **Acceptance terms:** ADR-012 Amendment A2 (`docs/architecture/ADR/ADR-012-AMENDMENT-A2-V1-NATIVE-AT-LAUNCH.md`); acceptance is not activation.
- **Decision owner:** the owner. The CTO drafted this under the owner's 2026-11-18 delegation.
- **Supersedes:** the ADR-010 native session-custody draft (`ADR-010-NATIVE-SESSION-CUSTODY.md`, Proposed, on the unmerged branch `feature/par-p4a-20261110`)
- **Source decisions:** `docs/product/owner-decisions/OWNER-NATIVE-001.md` items 1-8 (CTO policy answers, reversible by the owner)
- **Scope:** how the Flutter app holds, refreshes, releases and purges the Supabase provider session. The Drift database key is out of scope; it belongs to ADR-011.
- **Not a release enablement:** the native release profile stays disabled. See "Activation".

## Numbering note

The working branch name says ADR-008. That number is taken by
`ADR-008-MIGRATION-REPLAY-PARITY.md`. ADR-009 is the self-hosted target.
ADR-010 is held by the unmerged custody draft named above, and ADR-011 is the
offline-store encryption ADR. This ADR takes ADR-012. The custody verifier's
test fixtures already use the name `ADR-012-NATIVE-SESSION-CUSTODY.md`
(`scripts/verify-session-custody-claims.test.mjs:41,51`).

ADR-010 is not in this clone. This ADR describes it only through
`OWNER-NATIVE-001.md`, which says its "current state" section is stale and asks
for a rewrite against int-all (`OWNER-NATIVE-001.md:17-22, 89`). This ADR is
that rewrite. When this ADR merges, ADR-010 should be withdrawn or marked
superseded, and the ADR-010 references in ADR-011 and OWNER-NATIVE-001 should
point here.

## Context

### Rules this ADR must satisfy

- `CLAUDE.md:78-81` (rule 3): Flutter uses the `brightpath_mobile_api`
  projection. One native session authority owns provider credential custody
  through one platform-backed secure adapter. It gives credentials only to the
  authenticated NestJS transport.
- `CLAUDE.md:82-84`: the safe at-rest provider-session representation is a
  pending threat-model/ADR decision. The native release profile stays disabled
  until it is approved and proved.
- `CLAUDE.md:85-86`: no client calls Supabase database, RPC, Edge Functions,
  Realtime or Storage for business data. Direct provider Auth is limited to
  Flutter and authorized non-browser clients.
- `NATIVE_APP_ARCHITECTURE.md:32`: secret custody is `flutter_secure_storage`
  behind one session-store adapter. The Keychain/Keystore policy must be
  proved separately.
- `NATIVE_APP_ARCHITECTURE.md:133-145`: the transport gets a short-lived access
  token just before each request and keeps it only in memory. Refresh is
  single-flight. A 401 is replayed only for an `AFTER_REFRESH` operation with
  no committed effect (or an idempotency reservation), no accepted partial
  result, unchanged principal/scope, body digest, `catalogue_operation_id`,
  `intent_id` and idempotency key, and the same session generation.
- `NATIVE_APP_ARCHITECTURE.md:177-191`: `NativeSessionAuthority` is the only
  application authority for provider session state. The Supabase SDK default
  storage and a second app token store must not both persist the session.
  Drift, preferences, models, repositories, logs and diagnostics never hold
  tokens. The release profile names iOS Keychain and Android Keystore
  accessibility, backup and invalidation policy. Choosing a package is not
  evidence.
- `NATIVE_APP_ARCHITECTURE.md:196-223`: launch, login and logout sequences.
  Logout fences the generation, classifies intents, revokes when reachable or
  keeps an explicit pending revocation, and never blindly clears an
  unacknowledged queue.
- `NATIVE_APP_ARCHITECTURE.md:227-233`: `NATIVE-SESSION-AC-001..003`.
- `specs/SECURITY_SPEC.md:343-362` (section 2.2, `SEC-STORE-AC-001`): one
  credential store, no duplicate persistence, no credential in backup or
  diagnostics, and fail-closed handling of locked, invalidated, restored or
  unavailable keys. Drift may hold only a non-authorizing opaque session id.
- `specs/SECURITY_SPEC.md:375-383` (`SEC-SESSION-AC-001`, `INV-SEC-025`):
  refresh outcomes. Unavailable or indeterminate refresh keeps credentials and
  queued intents, never falls back to raw Auth HTTP, and surfaces
  `SessionRefreshUnavailable`. It leaves cross-engine serialization and SDK
  automatic refresh unresolved (`:382-383`).
- `specs/SECURITY_SPEC.md:426-437` (section 2.6, `SEC-PRESENCE-AC-001`): local
  biometrics or device credentials may unlock local material but never create
  authority.
- `PLATFORM_INVARIANTS_SPEC.md:7442` (`INV-SEC-077`): one custodian for
  provider credentials. Bearer-class operations stay disabled until the
  custody decision is accepted.
- `PLATFORM_INVARIANTS_SPEC.md:7674` (`INV-SEC-022`): a custody design may be
  recorded as accepted only with an Accepted threat-model decision and an
  Accepted ADR, read from the repository. A Proposed claim enables nothing.
- `PLATFORM_INVARIANTS_SPEC.md:7780` (`INV-SEC-024`) and `:7808`
  (`INV-SEC-025`): verified migration off plaintext, and refresh outcomes that
  never sign a user out on an outage. The `INV-SEC-025` Limits note
  (`:7838-7842`) leaves SDK auto-refresh, cross-engine serialization,
  crash-atomic custody and account-change fencing open. This ADR proposes
  designs for SDK auto-refresh, cross-engine serialization and account-change
  fencing; none is proved yet, and crash-atomic custody stays open (section 5).
- `PLATFORM_INVARIANTS_SPEC.md:7225` (`INV-SEC-012`): the server enforces
  account lock, device session and logout-all cutoff.
- `PLATFORM_INVARIANTS_SPEC.md:13074` (`INV-VERIFY-082`): the release workflow
  is gated on an approval record naming an accepted custody ADR id.
- `ADR-005-WEB-SESSION-BFF.md:28-31, 58-63`: Flutter keeps short-lived Bearer
  tokens. A request with both a portal cookie and a Bearer token is rejected.
  NestJS derives the principal again on every request.
- `ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:56-62, 104-127`: the shared
  `appSecureStorage` policy, the database key as a separate entry in the same
  adapter, and the rule that ADR-011 is not session-custody evidence.

### What the code does today (this branch)

- One storage policy: `apps/flutter/lib/core/auth/app_secure_storage.dart:12`
  sets iOS `first_unlock_this_device`. It sets no `AndroidOptions`.
- One authority: `core/auth/native_session_authority.dart`. Factories
  `forStorage`/`instance` exist, but the constructor is public. The interceptor
  can build a second instance (`core/api/auth_interceptor.dart:37`).
- Refresh-only at rest: `core/auth/refresh_only_session.dart` stores the
  refresh token with an unsigned, expired placeholder access token and a null
  `provider_refresh_token`.
- Kill switch: `core/auth/native_custody_activation.dart:28`
  `approvedNativeCustodyProfiles = {}`. It blocks bearer release and refresh.
  It does not block sign-in or persistence: `app_bootstrap.dart:48-56` always
  initializes Supabase with the persistent adapter.
- Two writers of the session key: the adapter's `persistSession` and
  `core/api/native_session_refresh.dart:143`. Single-flight is per isolate only.
- SDK auto-refresh is not configured anywhere in `apps/flutter/lib`, so the
  SDK default (on) applies. At every launch the SDK reads the stored
  refresh-only entry, sees the expired placeholder (`refresh_only_session.dart:51-53`)
  and refreshes by itself (`recoverSession` -> `_callRefreshToken`, gotrue
  2.27.3). That refresh is outside the authority's single flight, and on a
  provider rejection the SDK deletes the entry itself through the adapter's
  `removePersistedSession`. The adapter's `persistSession` is a second write
  path with no generation check.
- Logout purges the owner queue without counting unsynced intents
  (`core/auth/auth_service.dart:186`, `purgeOwnerQueue: true`). No native
  backend logout call exists.
- Drift is a plain SQLite file (`core/database/app_database.dart:141`).
- Android: `allowBackup="false"` (`android/app/src/main/AndroidManifest.xml:28`),
  with no `dataExtractionRules` or `fullBackupContent`.
- `docs/security/threat-models/` does not exist. No threat-model decision
  exists, so the custody verifier fails closed today.
- The custody verifier already checks topic: an Accepted ADR counts only if it
  carries the custody marker line (`scripts/verify-session-custody-claims.mjs:124-127`).
  The release gate does not resolve the ADR id to a file
  (`scripts/check-native-release-approval.sh:10`).

## Decision

### 1. Threat model assumptions

These are inputs to the native threat model that must be written. They are
not that threat model.

- T1 device theft, locked or unlocked, passcode possibly known later.
- T2 shared family phone: several principals on one OS account. In scope
  (OWNER-NATIVE-001 item 7).
- T3 rooted/jailbroken device or same-UID malware: it can read anything the
  app can read.
- T4 backup, restore and device-to-device transfer.
- T5 reinstall: iOS Keychain items can survive an uninstall.
- T6 logs, crash reports, diagnostics, screenshots.
- T7 stale-generation use by a background worker, push wake-up, deep link or
  transport replay.
- T8 network attacker: observes or blocks traffic; with a certificate the device trusts, intercepts it. No pinning by project rule.
- T9 different-UID malicious app: launches, overlays, phishes, or reads the screen through a granted accessibility service. Cannot read the sandbox or keystore.
- T10 compromised backend session: a live access or refresh token used by someone other than the device, from T3, T8 or T11.
- T11 insider: provider-console, database or log access used to mint, read or revoke sessions.

Threats added by amendment A1 (accepted by the owner 2026-11-28; see "Amendment A1" at the end of this ADR):

| # | Threat | Likelihood | Impact | Control that exists | Evidence for that control | Residual risk |
| --- | --- | --- | --- | --- | --- | --- |
| T8 | Network attacker: observes, blocks or, with a device-trusted certificate, intercepts Auth and NestJS traffic | Low for interception, High for blocking | High on interception; Low on blocking | HTTPS-only endpoints; Android system anchors only, no cleartext; iOS ATS defaults; bearer-host rule (4.6); same-origin-only header copy on redirect; outage keeps credentials and queue (`INV-SEC-025`) | F16; F19; F6; D7 | A device-trusted certificate gives full interception until a pinning ADR exists; recovery depends on revocation (D5). |
| T9 | Different-UID malicious app: launches, overlays, phishes, reads the screen through granted accessibility | Medium | Medium; no token exposed | OS sandbox and keystore isolation; no custom scheme or native auth deep link; deep links carry no credentials (7.8) | NONE | Accepted residual: phishing, overlay and accessibility reading are not custody controls. Reopen when a native auth deep link or scheme is added. |
| T10 | Compromised backend session: a live access or refresh token used by someone other than the device | Medium | High until revoked | NestJS derives the principal per request and enforces `INV-SEC-012` cutoffs; native bind, logout and capability revoke; cutoff before the provider call | F10; D5 | A stolen refresh token lives until provider revocation or the O2 bound; the access token also reaches Supabase APIs under RLS until it expires. Acceptable only under O1, once D5 passes. |
| T11 | Insider: provider-console, database or log access used to mint, read or revoke sessions | Low | High | Capability stored as a digest; no token in device logs (D1); backend authorization (`INV-SEC-012`) | D1 (device logs only); F18 | Provider-console access is governed outside this ADR (accepted residual). The custody audit trail is required (F18). |

Under T3 the refresh token is readable. OWNER-NATIVE-001 item 1 records this
as a residual risk under delegation, conditional on prerequisites that do not
exist yet. It is the owner's to confirm or reverse (see "Owner decisions").
The mitigation is bounding and revocation, not secrecy.

### 2. Credential material and where it lives

| Material | Location | Persisted? |
| --- | --- | --- |
| Provider refresh token (rotating) | One `flutter_secure_storage` entry `sb-<ref>-auth-token`, written only by `NativeSessionAuthority` | Yes. The only reusable credential at rest. |
| Provider access token (JWT) | Authority memory. Released per request to the NestJS transport only | Never. At rest only an unsigned, expired placeholder. |
| Upstream OAuth `provider_refresh_token` | Not kept | Never (null). |
| Session generation id and user id | Same entry as the refresh token, same write | Yes. Not secret; it is the fencing key. |
| Principal, scope and capabilities from NestJS | Authority memory | Never as authority. Drift may hold only a non-authorizing opaque session id (SECURITY_SPEC 2.2). |
| Offline lease (section 6) | Drift, as an opaque id plus expiry | Yes. Grants nothing on the server. |
| Drift database key | Same adapter, separate entry, owned by the ADR-011 key custodian | Yes, under ADR-011. Never sent on any transport. |
| Sync fence, identity, queue-quarantine, conduct-draft keys | Same adapter, separate named entries | Yes. Not credentials. Covered by purge. |
| Install marker | App sandbox file, outside the Keychain | Yes. Not secret. Removed by uninstall. |
| Pending-revocation tombstone | App sandbox file outside Drift and outside the Keychain: `{session_id, issued_at}` only | Yes. Not a credential. Survives the Drift erase. Lost on uninstall (section 7.1). |
| Revocation capability (section 7.1) | Same adapter, separate named entry, per backend session | Yes, until revocation is acknowledged. Can only revoke its own session; never sent with a Bearer token or cookie. |
| Push token | Bound server-side to installation, platform, build, principal and generation | Never logged. Deactivated on logout or switch. |

Never persisted anywhere: the access token, a refresh token outside the one
entry, passwords, MFA material, role authority, or any token in Drift,
preferences, logs, analytics, crash reports, URLs, generated models or queued
request bodies.

### 3. Exact at-rest representation

- **One entry, one adapter.** `PlatformSessionStore` is `flutter_secure_storage`
  under the `appSecureStorage` policy, pinned by manifest and lockfile. The
  value is the refresh-only JSON: refresh token, user id, generation, expiry and
  the expired placeholder access token. The platform keystore encrypts it. The
  app adds no second envelope: a key from the same keystore adds nothing
  against T3 and adds key-recovery failure cases.
- **iOS:** `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`. Never synced or
  backed up. Background sync must refresh while the phone is locked, so the
  class stays after-first-unlock (OWNER-NATIVE-001 item 2; ADR-011 Decision 4, `:85-88`, and
  "Storage and wrapping", `:147-151`).
- **Android:** explicit `AndroidOptions` instead of plugin defaults. A
  Keystore-held AES key, StrongBox requested, TEE as fallback. The key is not
  bound to user authentication: that would stop background refresh and lock
  out devices with no screen lock. At startup a small platform channel reads
  the key's security level (`KeyInfo`). A software-only keystore is not
  acceptable for an enabled profile (ADR-011 "Storage and wrapping",
  `:152-159`). What happens on such a
  device is an owner decision.
- **Backup:** keep `allowBackup="false"`. Add `dataExtractionRules` (cloud
  backup and device transfer) and `fullBackupContent`, both excluding the
  secure-storage file. Credentials are never backed up (OWNER-NATIVE-001 item 3).
- **Reinstall purge:** at launch, if the install marker is missing, delete every
  credential, identity, fence, quarantine and database-key entry before
  Supabase is initialized. Then write the marker (OWNER-NATIVE-001 item 3).
- **Legacy data:** the plaintext SharedPreferences session and the pre-R95
  storage policy are migrated with read-back verification and then deleted.
  Failure blocks admission (`INV-SEC-024`). The old-policy reads are removed
  after one migration release.

### 4. One session authority, one secure adapter

1. `NativeSessionAuthority` is the only application authority. Its constructor
   becomes private. Only `forStorage`/`instance` create it. The interceptor gets
   it from there. Tests use a `@visibleForTesting` factory.
2. The authority is the only writer of the session entry. The direct write in
   `native_session_refresh.dart:143` moves behind an authority method that
   checks the stored generation (compare-and-swap), writes, then reads back.
   The adapter's `persistSession` and `removePersistedSession` are not
   independent write paths: both call that authority method with the expected
   generation. A remove request from the SDK (for example after an SDK
   `signedOut` event) deletes nothing until the authority has fenced the
   generation; a request for a generation that is no longer current is
   ignored.
3. The Supabase SDK is a ceremony engine only, and it is never handed a
   restorable session. Turning SDK auto-refresh off alone is not safe with the
   refresh-only format: in the pinned gotrue 2.27.3, `recoverSession` on an
   expired session with auto-refresh off signs out locally and throws
   (`gotrue_client.dart:1301-1310`), and supabase_flutter 2.18.3 answers that
   `signedOut` event with `removePersistedSession` (`supabase_auth.dart:195-196`),
   which would delete the stored refresh token on every cold start. So:
   - SDK auto-refresh is off (`autoRefreshToken: false` in the pinned
     `supabase_flutter`, confirmed against that version's source);
   - the adapter answers the SDK's `hasAccessToken()` with false and
     `accessToken()` with null, so the SDK has nothing to recover at launch;
   - the authority reads the entry itself and performs every refresh, under
     the lock in item 4. Where it uses the SDK to do the refresh (for example
     `setSession(refreshToken)`), that call runs inside the authority's locked
     refresh, and the resulting session lives in SDK memory only;
   - SDK persist and remove calls go through the generation compare-and-swap
     (item 2).
   The SDK's `localStorage` is the authority's adapter, so no second store
   exists. Any upgrade of `gotrue` or `supabase_flutter` re-checks these SDK
   paths before it merges.
4. **Cross-isolate single flight (proposed, not yet proved on device).** Every
   refresher, foreground, background and any SDK-driven refresh path, first
   takes the process-wide isolate mutex (the named-`SendPort` actor pattern of
   `apps/flutter/lib/core/offline/sync_queue_isolate_lock.dart:11-16`, which is
   mandatory because POSIX advisory locks are process-scoped and do not
   serialize two isolates in one process), then holds one exclusive OS file
   lock in the app-support directory across the whole sequence: read the entry -> provider refresh call -> compare-and-swap
   persist -> read back. The lock is released by the OS if the process dies.
   Inside one isolate, a single-flight future sits in front of the lock. A
   refresher that waited for the lock re-reads the entry under the lock; if the
   generation or refresh token changed, it uses the new token and makes no
   provider call. It never refreshes with the old one. The compare-and-swap at
   write time is a second check only: it runs after the provider has rotated
   the token, so it cannot prevent reuse detection on its own.
   The foreground may register a `SendPort` with `IsolateNameServer` so that a
   WorkManager or BGTask isolate can ask it to refresh. This is an optimisation
   only. The background isolate waits for a reply with a timeout; on timeout
   or a dead port it deregisters the stale port and takes the lock itself. The
   foreground takes the same lock when it serves the request.
   Reason: refresh tokens rotate and are single-use. Two isolates rotating
   together can trigger provider reuse detection and revoke the whole session,
   signing out a teacher just as signal returns. The provider reuse interval is
   a backstop, not the design.
5. **The kill switch gates everything.** While `approvedNativeCustodyProfiles`
   is empty, the app refuses provider sign-in and does not persist a session,
   in addition to blocking refresh and bearer release (OWNER-NATIVE-001 item 8).
   As defence in depth, a release build with no approved profile passes an
   in-memory `LocalStorage` to `Supabase.initialize`, so nothing reaches the
   Keychain/Keystore even if a ceremony runs. The debug opt-in keeps today's
   behaviour for local work.
6. The access token goes only to requests where the interceptor's NestJS
   transport check is true. A request never carries both a cookie and a Bearer
   token (ADR-005).
7. Each new entry in `appSecureStorage` extends the `INV-SEC-070` closed list of
   native-owned keys in the same change.

### 5. Refresh and expiry

- The access token is short-lived, fetched just before each request, and held
  only in memory. Lifetimes, rotation, absolute timebox and inactivity bound
  are set on the production provider and recorded as profile evidence. Local
  `supabase/config.toml` values are not evidence.
- On a 401 there is one single-flight refresh. Replay happens only when every
  `NATIVE_APP_ARCHITECTURE.md:135-145` condition holds. Anything ambiguous goes
  to reconciliation.
- Refresh outcomes follow `INV-SEC-025`:
  - success: persist the rotated tokens under the **same** generation (the
    compare-and-swap checks it). A generation changes only on sign-in,
    account/school switch, an explicit provider rejection or a purge, so
    same-generation `AFTER_REFRESH` replay (`NATIVE_APP_ARCHITECTURE.md:135-143`)
    and section 6 keep queued intents sendable across ordinary refreshes;
  - no usable credential: typed sign-in;
  - explicit provider rejection: fence the generation, then clear the
    credential;
  - unavailable or indeterminate: raise `SessionRefreshUnavailable`, keep the
    credential and the queue, never sign out. Retry is driven by connectivity.
- Only explicit rejection and a missing credential may reach
  `clearLocalAuthSession` (`auth_interceptor.dart:92,99`). On those paths it
  fences the session. It never purges the queue.
- The authority never falls back to raw Auth HTTP outside its own refresh path.
- Server side: NestJS derives the principal on every request and enforces the
  `INV-SEC-012` cutoffs. Deactivating a backend session must also revoke at the
  provider, because the backend cutoff alone does not stop tokens minted by a
  later refresh (OWNER-NATIVE-001 item 1).
- **Crash window.** If the process dies after the provider rotates the token but
  before the new one is persisted, the stored token is already used. The next
  refresh may be rejected, and the user must sign in again. The queue is
  retained, fenced to its owner; whether it can still be delivered depends on
  O10 (section 6). Persist-then-read-back narrows this window but
  does not close it. Crash-atomic custody stays open, as the `INV-SEC-025`
  Limits note says.

### 6. Offline window

- Recording attendance offline uses no credential. It writes a local,
  non-authorizing intent. Opening the database needs only the ADR-011 key, never
  the session. So an offline cold start works even when the session is expired,
  revoked or unreadable.
- Access-token expiry does not limit the offline window. Three things do:
  refresh-token validity on the provider, the offline lease, and whether the
  device keys are readable.
- **Offline lease.** NestJS issues it at each successful bind, scoped to
  principal, tenant, school and generation. It is charged on read, fails closed
  on clock rollback, and renews only with a live backend fetch
  (OWNER-NATIVE-001 item 5). It never grants server authority.
- **Works offline (within the lease, keys readable):** opening the app, reading
  scoped Drift data, creating allowlisted durable intents with `intent_id` and
  an idempotency key, drafts.
- **Needs connectivity:** login, MFA, recovery, refresh, first data load, sync
  and settlement, capability or scope changes, remote revocation, push
  registration.
- Every replayed intent is authorized again at effect time with the live
  session, roles, scope and target (OWNER-NATIVE-001 item 4). If NestJS rejects
  synced intents, for example because the teacher was removed from the school,
  the user sees an explicit conflict. Nothing is dropped silently.
- Intents queue under the current generation. They send after a successful
  refresh in the same generation. If the generation changed, they go to
  quarantine under their owner. Re-binding never-sent intents after the same
  principal signs in again is not allowed until an owner decision and a clause
  allow it (O10).
- Every re-authentication creates a new generation: involuntary loss (7.2),
  the crash window (section 5), key invalidation (section 8), and an account
  switch that keeps A's unsynced work (7.3). Without O10, intents captured
  before any of these are retained but can never be delivered. That is data
  loss for the user and counts in the RPO. O10 (same principal and scope,
  re-checked by NestJS, never across principals) is therefore an activation
  prerequisite for any profile that enables offline capture. If the owner
  decides O10 against, the profile must state that captured work is not
  deliverable after any re-authentication and count it in the RPO.
- Per-journey RPO, loss window and lease length are profile evidence.

### 7. Purge triggers

1. **Explicit logout** (OWNER-NATIVE-001 item 6, `NATIVE_APP_ARCHITECTURE.md:210-223`):
   - stop dispatch and fence the generation;
   - count and classify unsynced intents (unsent, sent-unacknowledged,
     indeterminate). If any exist, offer "sync first" when online; otherwise
     require a confirmation that names the count;
   - online: call a new authenticated native backend logout that sets the
     session cutoff and revokes at the provider. This endpoint does not exist
     yet and needs a DTO and OpenAPI regeneration. Only an acknowledged success
     counts as revoked. A timeout, 5xx, dropped connection or malformed reply
     is indeterminate and is handled as pending, exactly like offline;
   - offline or indeterminate: complete the local purge and write the
     tombstone. The deferred revocation cannot use the purged session, so it
     is authenticated by a **revocation capability**: NestJS issues it at each
     successful bind, bound to that backend session id, single-use, able only
     to set that session's cutoff and revoke it at the provider, and useless
     for anything else. It is kept in its own named entry in the secure
     adapter (extending the `INV-SEC-070` list), never in Drift or the
     tombstone file. At next connectivity the app sends it to a dedicated
     revocation endpoint with no Bearer token and no cookie; a different
     principal's session never carries it. The endpoint rejects an unknown,
     forged or mismatched capability, and a bare `session_id` revokes nothing.
     A replay of a valid capability whose revocation already completed for the
     same session answers an idempotent `REVOKED` acknowledgement and changes
     nothing else, so a client whose first response was lost can still clear
     its pending state; that replay can never revoke or affect anything new. The capability entry and the tombstone are deleted only
     after an acknowledged revocation. The UI states that the remote session
     stays live until then. It never claims remote revocation finished;
   - Open (CTO 2026-11-20): The mechanism for deferred provider revocation is undecided; the disabled NativeProviderSessionRevoker adapter is the placeholder and reports provider revocation pending.
   - honest limit: if the app is uninstalled (or the install-marker purge
     runs) before the deferred revocation is acknowledged, the tombstone and
     capability are lost. The remote session then stays live until the
     provider timebox or inactivity bound (O2) expires, or until an admin or
     the user revokes the device session (7.5). Under T3 the refresh token may
     have been copied before logout, so this window is a residual risk under
     O1;
   - purge the session entry, retired keys and authority memory; delete
     identity blobs by prefix (`auth_identity_*`); deactivate the push token;
   - data: nothing unsynced means cryptographic erase (delete the database key,
     then the file). Unsynced intents follow the row policy in
     `auth_offline_wipe.dart` (ADR-011 "Shared device and logout", `:337-347`).
2. **Involuntary loss** (refresh rejected, provider revocation): no erase.
   Work stays fenced to its owner. The next principal gets typed sign-in and
   cannot read or send earlier data.
3. **Account switch or shared device:** a logout of the old generation, with
   per-principal purge and fence (OWNER-NATIVE-001 item 7). No earlier result or
   in-flight completion crosses into the new principal's keys. The push token
   rotates.
4. **Tenant, school or profile change:** dependent provider-keyed state is
   invalidated or quarantined, because every provider key binds generation,
   principal, tenant, leaf-school scope and capability generation
   (`NATIVE_APP_ARCHITECTURE.md:101-112`).
5. **Device loss or theft:** an admin or the user revokes the device session.
   That sets the `INV-SEC-012` cutoff and revokes at the provider, so the
   refresh token dies on next use. The native session list/revoke routes are
   still proposals (feature-26 O-26-6) and are a build prerequisite. Locally,
   protection comes from the ThisDeviceOnly keychain class and the ADR-011
   encrypted store.
6. **Reinstall:** the install-marker purge in section 3.
7. **Revoked build or update-required:** queued custody stays intact. No cached
   or unsigned policy extends authority.
8. **Deep links and push wake-ups:** they carry no credentials. A protected
   intent waits until the authority has a current generation.

### 8. Failure and recovery

| Case | Behaviour |
| --- | --- |
| Keychain locked before first unlock | Background work defers. No sign-out, no plaintext fallback. |
| Transient secure-storage read error | Retry later. Do not delete the entry. Locked and invalidated states must be told apart first. |
| Key invalidated (screen-lock change, OS update) | Treat as no credential. Delete the unreadable entry, emit a diagnostic event with no identifiers, go to typed sign-in. Queue stays fenced. The database key follows ADR-011. |
| Database key lost | The Drift file cannot open. Unsynced intents are lost. The app shows the unsynced count in settings and before sign-out so users sync early. |
| Restore to another device, device transfer | No session and no database key by design. Fresh sign-in. RPO is disclosed. |
| Reinstall with a leftover Keychain item | Install-marker purge before Auth. |
| Process death mid-refresh | See the crash window in section 5. |
| Refresh race between isolates | Every refresher holds the one lock across read, provider call, persist and read-back; the waiter re-reads under the lock and adopts the winner's token. Port handoff is an optimisation with a timeout. |
| Indeterminate refresh, 5xx, malformed response, timeout | Keep everything and retry (`INV-SEC-025`). |
| Legacy plaintext session | Verified migration; admission blocked on failure (`INV-SEC-024`). |
| Clock rollback | Offline lease fails closed. |
| Software-only keystore | Per the owner decision; never a silent persisted session. |

### 9. Relationship to ADR-011

- The session entry and the database key share one adapter and one
  accessibility class. They are separate entries with separate owners. Neither
  owner reads the other's entry. The key custodian has no transport path.
- ADR-011 adds only cryptographic erase. Logout ordering is section 7 here and
  `NATIVE_APP_ARCHITECTURE.md` section 5.
- Drift is plaintext today. Until ADR-011 is built, no native profile can be
  enabled, because offline business data would be readable under T1 and T3.
- Outbox rows carry only the opaque session id, `intent_id`, principal and
  generation. They never carry a token.
- ADR-011 is not session-custody evidence. Only this ADR, once Accepted and
  marked under `INV-SEC-022`, can be.

## Consequences

- One reusable credential lives at rest: the refresh token, in one
  platform-backed entry. Everything else is memory-only or non-credential.
- Under T3 the refresh token can be extracted. Safety rests on rotation,
  provider timebox, inactivity bound and fast server-side revocation.
- Offline attendance capture keeps working through an expired access token and
  through a revoked session, bounded by the lease and key readability.
  Capturing is not delivering: work captured before a re-authentication is
  deliverable only once O10 is decided and built; otherwise it is retained but
  undeliverable and counts in the RPO (section 6).
- Users must sign in again after restore, device transfer, reinstall or key
  invalidation. Unsynced work on the old device does not move.
- The kill switch becomes stricter. With no approved profile, a release build
  cannot sign in natively at all. Local development uses the debug opt-in.
- New engineering work (local, P4), none of which needs an owner decision:
  - SDK auto-refresh off and no restorable session handed to the SDK; adapter
    persist/remove routed through one compare-and-swap write path; private
    constructor; one lock held by every refresher, with an optional port
    handoff that has a timeout and stale-port deregistration;
  - kill switch gates sign-in and persistence; in-memory storage when disabled;
  - explicit `AndroidOptions` and a security-level check;
  - install-marker purge;
  - native backend logout with provider revocation; revocation capability
    issued at bind and a capability-only revocation endpoint; offline and
    indeterminate tombstone; DTOs and OpenAPI regeneration;
  - unsynced-intent prompt; identity prefix purge; logout stops passing
    `purgeOwnerQueue: true` unconditionally (`auth_service.dart:186`);
  - `dataExtractionRules` and `fullBackupContent`;
  - the native threat model under `docs/security/threat-models/`;
  - correct the stale comment at `core/database/sync_support_tables.dart:5`
    (the queue now lives in Drift) and the stale feature-26 references.
- Follow-ups outside this file: ADR-011 line 5 carries an "Accepted:
  2026-11-18" field that contradicts its Proposed status and should be removed;
  ADR-010 references should point here.
- New clauses are needed for: `SEC-STORE-AC-001` storage properties,
  `SEC-PRESENCE-AC-001`, cross-isolate refresh serialization, native
  logout/shared-device purge, the offline lease, and the install-marker purge.
  None has a clause or gate today. Their ids must be reserved via
  `tools/workers/reserve-inv.py` before they are written. This ADR invents no
  ids.

## Falsifiers and acceptance tests

Unit tests are not custody evidence (`ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:351-354`,
`NATIVE_APP_ARCHITECTURE.md:189-191`). CI tests prove logic. Device tests prove
custody.

### CI tier (Flutter gate [40], Node, backend jest)

| # | Claim | Test that would prove it wrong |
| --- | --- | --- |
| F1 | One authority, one writer | Extend `scripts/session-custody-store-scan.test.mjs`: fail on any `NativeSessionAuthority(` call outside its factories, or any write of the persist key outside the authority. Mutation: add a second writer, the scan fails. |
| F2 | SDK does not refresh on its own or delete the entry | Against the pinned SDK versions: (a) advance time past expiry with no request; fail if any refresh call goes out. (b) Cold start with a stored refresh-only entry and auto-refresh off; fail if the entry is removed or changed, or if the SDK makes any refresh call. (c) Emit an SDK `signedOut` event; fail if the entry is deleted before the authority has fenced the generation. (d) SDK `persistSession` with a stale generation; fail if it overwrites the entry. |
| F3 | Single flight across isolates | Provider fake with reuse interval 0. Cases: two isolates refresh together; a background refresh during foreground startup before the port is registered; a registered but unresponsive port; a dead port. Fail on more than one rotation per generation, any reuse revocation, or a refresh that reads the entry outside the lock. Mutation: remove the lock, see two rotations. |
| F4 | Kill switch gates sign-in and persistence | Release configuration, empty profile set: attempt sign-in. Fail if the ceremony runs or any value exists for `sb-*-auth-token`. |
| F5 | Replay rules | `NATIVE-NET-AC-002` matrix: concurrency, cancellation, partial response, generation change, timeout, malformed error, and a non-`AFTER_REFRESH` operation. Fail on any replay outside the conditions. |
| F6 | Outage never signs out | Indeterminate refresh. Fail if the credential or queue is cleared (existing `INV-SEC-025` tests plus the interceptor path at `auth_interceptor.dart:92,99`). |
| F7 | Stale generation authorizes nothing | After re-login, send a queued intent, a WorkManager job, a push wake-up and a deep link from the old generation. Fail if any dispatches (`NATIVE-SESSION-AC-003`). |
| F8 | Logout safety | Matrix of none, pending and indeterminate intents, online and offline. Fail if unsynced work is dropped without the count prompt, `auth_identity_*` survives, the tombstone is missing offline or after an indeterminate online logout (timeout, 5xx, dropped connection), the deferred revocation is sent with any Bearer token or cookie, the tombstone or capability is deleted before an acknowledged revocation, remote revocation is reported done while pending, or the next principal reads or sends any earlier row (`NATIVE-SESSION-AC-002`). |
| F9 | Reinstall purge | Fake Keychain with leftover entries and no install marker. Fail if Auth is admitted before every entry is deleted. |
| F10 | Server-side revocation | Backend jest: native logout sets the cutoff and calls provider revoke; a token minted by refresh after the cutoff is rejected; cookie plus Bearer is rejected; a replayed intent is authorized again at effect time. The revocation endpoint rejects a capability sent under principal B's session, a forged or unknown capability, a bare `session_id`, and a capability for a different session. A replay of a valid capability whose revocation already completed for the same session answers the idempotent `REVOKED` acknowledgement and changes nothing else (section 7.1). |
| F11 | Offline cold start without the session | Session entry unreadable or revoked. Fail if the database cannot open or scoped reads fail. |
| F12 | 72-hour offline run | Fake clock, no network. Fail if the app signs out or clears anything, if capture continues past lease expiry, if clock rollback extends the lease, or if any intent is not delivered on reconnect. With O10 built, also fail if an intent captured before a re-authentication of the same principal and scope is not delivered after the NestJS re-check; without O10, fail if any such intent exists and the profile does not count it in the RPO. |
| F13 | Android backup exclusion | Manifest test. Fail if `dataExtractionRules` or `fullBackupContent` is missing or does not exclude the secure-storage file. |
| F14 | Verifier stays honest | Existing `verify-session-custody-claims.test.mjs` cases: a Proposed ADR, or an Accepted ADR without the custody marker, is not custody evidence. |
| F15 | Rejected sync is visible | Server rejects a synced intent after scope removal. Fail if the intent disappears without a user-visible conflict. |
| F16 | Bearer only to the NestJS origin (4.6) | `apps/flutter/test/core/api/adr012_bearer_host_rule_test.dart`: real `AuthInterceptor` requests to a storage host, the provider Auth host, a look-alike suffix, a subdomain, the parent domain, an `http` downgrade, another port and a userinfo URL, each paired with a same-origin control; a foreign 401; a cross-origin redirect over the real `dart:io` adapter. Fail if the token reaches any non-NestJS target or a foreign 401 causes a refresh or retry. Mutation: remove the origin guard, the test fails. |
| F17 | Push stops at logout or switch | With an admitted push profile: an online logout sends the device-token delete with A's bearer before the credential is cleared and deletes the FCM token; a switch registers a different token for B; after A's session cutoff or revoke the backend selects no token bound to that session. Fail on any other order, a missing call, or a token reused across principals. |
| F18 | Custody events are audited | Backend jest: bind, native logout, capability revoke (accepted, rejected, replay), device-session revoke and server-observed provider rejection each write exactly one append-only audit row with actor class, session id, outcome and time. Fail on a missing row, or if any row or log line holds a token, a capability or its digest. |
| F19 | Platform TLS only | `scripts/check-flutter-transport-trust.mjs`, `apps/flutter/test/core/api/api_endpoint_test.dart`, `apps/flutter/test/core/auth/supabase_build_config_test.dart` and F16's redirect case. Fail if any build accepts cleartext, an extra trust root, a certificate override or a non-HTTPS endpoint. |

### Device tier (release-profile evidence on real OS and package versions)

| # | Claim | Test that would prove it wrong |
| --- | --- | --- |
| D1 | No token outside the one entry | After login, refresh, restart, background sync, process kill and logout, dump Keychain/Keystore, preferences, the Drift file, logcat/oslog and a crash report. Fail on any JWT-shaped string, a refresh token in a second place, or anything left after logout. One exemption only: the exact non-authorizing placeholder of section 3 (`refreshOnlyAccessPlaceholder`: header `alg: none`, payload `exp: 0`, empty signature) inside the designated entry. The same placeholder anywhere else, or any other JWT-shaped string in that entry, still fails (`NATIVE-SESSION-AC-001`, `BP-NATIVE-PROVIDER-CUSTODY-AC-001`, FR-022/023). |
| D2 | Key events fail closed | Locked-device background sync, screen-lock removal and re-add, OS upgrade, app upgrade, kill between rotate and persist. Fail on plaintext fallback, crash loop, authenticated continuation without a valid key, deletion of queued intents, or (with O10) a queued intent not delivered after the same principal signs in again. Without O10, an undeliverable intent fails unless the profile's RPO counts it. |
| D3 | Nothing travels | iOS encrypted backup restored to a new device, Android device transfer, uninstall and reinstall. Fail if a session or database key survives or an earlier principal resumes. |
| D4 | Hardware-backed key | Low-end Android with and without secure hardware. Fail if a software-only device persists a refresh token against the owner decision. Report StrongBox or TEE. |
| D5 | Residual-risk mitigation works | Rooted device: show the refresh token is extractable, then revoke server-side. Fail if the token still works after one refresh attempt. |
| D6 | Shared phone | User A offline with queued work; user B signs in. Fail if B sees or sends anything of A's, if A's work is deleted, or (with O10) if A's work is not delivered after A signs in again with the same scope. Without O10, fail unless the profile's RPO counts A's undeliverable work. |
| D7 | Network attacker | Dedicated test phone behind an intercepting proxy whose CA is a user CA (Android) or a full-trust profile (iOS); sign-in, refresh, sync, logout. Fail on Android if any NestJS or Supabase request succeeds through the proxy, or if the TLS failure signs the user out. On iOS the interception is expected and is recorded as the T8 residual. Fail on either platform if a credential reaches a host other than the NestJS or Supabase origin. |

## Rejected alternatives

- **Access and refresh tokens both at rest (the old dual-key layout).** Rejected:
  a reusable JWT at rest breaks SECURITY_SPEC 2.2. Already retired in code.
- **SDK default storage plus an app token store.** Rejected: two copies break
  `NATIVE_APP_ARCHITECTURE.md:180-181` and `INV-SEC-077`.
- **App-level encryption envelope over the keystore value.** Rejected: a key
  from the same keystore adds no protection against T3 and adds failure modes.
- **User-authentication-bound key (Android `setUserAuthenticationRequired`, iOS
  biometry ACL).** Rejected for now: it stops background refresh and excludes
  devices with no screen lock. Local presence may unlock local material but
  never creates authority (SECURITY_SPEC 2.6).
- **iOS when-unlocked class for the session entry.** Rejected: background sync
  runs while the phone is locked (OWNER-NATIVE-001 item 2).
- **Native BFF with no refresh token on the device (option D).** Not rejected on
  merit. It removes the T3 exposure but loses offline refresh. Kept as the
  ranked follow-on; the choice stays with the owner.
- **Clear the session on any refresh failure.** Rejected: signs offline users
  out and loses work (`INV-SEC-025`).
- **Kill switch gating only the transport.** Rejected: it leaves a refresh token
  at rest under a disabled profile (OWNER-NATIVE-001 item 8).
- **A parallel ADR beside ADR-010.** Rejected: one custody ADR only. This one
  supersedes ADR-010.

## Owner decisions required

OWNER-NATIVE-001 items 1-8 are policy decided under delegation and reversible.
This ADR does not re-ask them. These items are still open:

| # | Decision | Recommended default |
| --- | --- | --- |
| O1 | Confirm or reverse the T3 residual risk, and whether option D (native BFF) follows | Confirm, conditional on provider revocation, rotation, timebox and inactivity bound being live. Keep D as the follow-on. |
| O2 | Production access-token lifetime, rotation, absolute timebox, inactivity bound | Provider default 1 h access token, rotation on, timebox and inactivity bound longer than the longest expected offline stretch for the cohort, recorded as profile evidence. |
| O3 | Per-journey RPO, loss window and offline lease length | Name them per enabled journey from low-end-device measurement; start with attendance and a lease measured in days, not hours. |
| O4 | Software-only keystore devices | Block the native profile on that device and route the user to the portal/PWA. A memory-only session with no offline store is the alternative where the profile names it. |
| O5 | One database key per device, or per principal | Per principal on profiles that enable shared devices, so A/B isolation is cryptographic. One key elsewhere. |
| O6 | Lost-device response beyond session and provider revocation | Revocation only. No remote-wipe push in V1. |
| O7 | Kiosk profile | Not enabled. Needs its own profile and threat model. |
| O8 | Confirm in the store consoles that no build with the dual-key layout was ever distributed | Confirm before activation. |
| O9 | Should the release gate resolve the ADR id to an existing file with Accepted status and the custody marker (`check-native-release-approval.sh:10`) | Yes. Extend the gate under `INV-VERIFY-082`. |
| O10 | May never-sent intents from an earlier generation be re-bound after the same principal and scope sign in again, after a NestJS re-check | Yes for same principal and scope, never across principals. Needs a new clause first, because `NATIVE-SESSION-AC-003` forbids stale-generation authority. An activation prerequisite for any profile with offline capture (section 6). |
| O11 | Accept the native threat model and `OWNER-IDENTITY-001-NATIVE-CUSTODY` (under `OWNER-NATIVE-SECURITY-001`, ADR-007-A7), then sign `native-release-profile-approval.json` | Only after F1-F15 pass and D1-D6 exist. |

### Owner decisions recorded (2026-11-20)

The owner answered in the working session on 2026-11-20: "i accept your recommendations." This is the owner's own
decision, not a delegated one. Each item above is decided at its recommended default:

- O1-O7, O9, O10: decided as the "Recommended default" column states.
- O8: the owner confirms in the store consoles before activation (the default); the confirmation itself is still to be
  recorded as an activation step.
- O11: acceptance of this ADR and of `OWNER-IDENTITY-001-NATIVE-CUSTODY` happens only after the native threat model is
  Accepted, F1-F15 pass and D1-D6 exist. Recording these decisions therefore does **not** make this ADR Accepted and does
  **not** add the `Custody-Evidence: INV-SEC-022` marker; the native release profile stays disabled.

## Activation

- The native release profile stays disabled. `approvedNativeCustodyProfiles`
  stays empty. No SDK operation or Bearer channel is enabled by this ADR.
- This ADR does not carry the `INV-SEC-022` custody-evidence marker
  (`Custody-Evidence: INV-SEC-022`). The marker is added only in the same
  change that records the owner's acceptance.
- Activation needs all of these, in order:
  1. a native threat model at `docs/security/threat-models/TM-<ID>.md`, whose file name matches `^TM-[A-Z0-9-]+\.md$` and whose first Status value begins with "Accepted", because `scripts/verify-session-custody-claims.mjs:161-166` counts no other file, and whose id (`TM-<ID>`, the file name without `.md`) is the `session_custody_threat_model` cited in `native-release-profile-approval.json`;
  2. the owner's acceptance of this ADR and of
     `OWNER-IDENTITY-001-NATIVE-CUSTODY`;
  3. ADR-011 built, so the offline store is encrypted;
  4. O10 decided; if Yes, its clause and re-bind built; if No, the profile
     states that captured work is undeliverable after any re-authentication
     and counts it in the RPO;
  5. the CI falsifiers F1-F16, F18 and F19 passing and the device evidence
     D1-D7 recorded against real OS and package versions. F17 must pass for
     every profile that admits a push provider; a profile that admits none
     must instead show that push is inert in that build (no provider
     configured, no device token registered or sent);
  6. the signed `native-release-profile-approval.json` passing
     `scripts/check-native-release-approval.sh` and
     `scripts/verify-session-custody-claims.mjs`.
- If any falsifier later fails, the profile goes back to disabled and the
  failing claim is reopened.

## Amendment A1 (accepted 2026-11-28)

Amendment A1 answers items 1 to 3 of section 9 of the native threat model
(`docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md`). Its reasoning,
the evidence for each row and the list of what stays open are in
`ADR-012-AMENDMENT-A1-DRAFT.md`, kept as the record of what was proposed.

- **What it added, as proposed and without rewording:** threats T8 to T11 and
  their table (section 1), falsifiers F16 to F19 (CI tier), device test D7
  (device tier), and Activation step 1 naming the threat-model file pattern
  that `scripts/verify-session-custody-claims.mjs` counts.
- **The one open question in the draft, as accepted:** F18, F19 and D7 are
  Activation prerequisites. F17 is a prerequisite for every profile that
  admits a push provider; a profile without push shows instead that push is
  inert (Activation step 5).
- **Acceptance:** the owner, in chat on 2026-11-28. At 4:00 AM CST the owner
  wrote "i approve and accept." before the CTO's recommendation on the open
  question had been shown. The CTO's reply then stated what had been
  accepted, including that recommendation and that it could be reversed, and
  the owner answered "ok" at 4:06 AM CST. Recorded by the CTO under the
  owner's delegation; like every policy answer in this ADR it is the owner's
  to confirm or reverse.
- **What it does not do:** the Status of this ADR stays Proposed, the threat
  model's status is unchanged, no custody-evidence marker is added, and the
  native release profile stays disabled. F17, F18 and D7 are not built or run
  yet; F16 is written and passing; F19's checks exist.
