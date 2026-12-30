# Threat model: native (Flutter) provider-session custody

- **Status:** Accepted
- **Acceptance terms:** ADR-012 Amendment A2 (`docs/architecture/ADR/ADR-012-AMENDMENT-A2-V1-NATIVE-AT-LAUNCH.md`); acceptance is not activation.
- **Decision owner:** the owner (acceptance is step O11 of ADR-012)
- **Drafted:** 2026-11-20, by the CTO under the owner's delegation
- **Design under review:** `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md` (Proposed)
- **Clause:** `INV-SEC-022` (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:7674`)
- **Evidence id when Accepted:** `TM-NATIVE-SESSION-CUSTODY` (the file name without `.md`)

This file is a Proposed threat model. It enables nothing. The native release
profile stays disabled. `approvedNativeCustodyProfiles` stays empty
(`apps/flutter/lib/core/auth/native_custody_activation.dart:28`). The custody
verifier counts a threat model only when its first Status value begins with
"Accepted" and its file name matches `TM-[A-Z0-9-]+.md`
(`scripts/verify-session-custody-claims.mjs:106-121,161-166`). This file is
neither, by design.

## 1. Scope and method

- In scope: how the Flutter app holds, refreshes, releases and purges the
  Supabase provider session. This is the scope of ADR-012.
- Out of scope: the Drift database key (ADR-011). Portal sessions (ADR-005).
  Business-data authorization (RBAC).
- Method: assets, trust boundaries, actors, then STRIDE per boundary. Each
  threat maps to an ADR-012 control and to a falsifier. CI falsifiers are
  F1-F15. Device falsifiers are D1-D6. Both are defined in ADR-012,
  "Falsifiers and acceptance tests".
- Evidence rules: a claim about today's code cites `file:line` in this clone.
  Where today's code differs from ADR-012, the text says "current gap".
  A control that is only proposed is marked "proposed". Nothing here is proved.
- Paths below are relative to `apps/flutter/` unless they start with `docs/`,
  `scripts/` or `backend/`.

## 2. Assets

| ID | Asset | Why it matters | Where it lives (ADR-012 section 2) |
| --- | --- | --- | --- |
| A1 | Provider refresh token (rotating) | The only reusable credential at rest. Mints new access tokens. | One secure-storage entry `sb-<ref>-auth-token` |
| A2 | Provider access token (JWT) | Bearer for NestJS. Short-lived. | Memory only. At rest an expired placeholder. |
| A3 | Session generation id and user id | Fencing key that stops stale work. Not secret. | Same entry. Proposed. |
| A4 | Revocation capability | Lets a purged device still revoke its remote session. | Own secure-storage entry. Proposed. |
| A5 | Pending-revocation tombstone | Says a remote session still needs revoking. | App sandbox file. Proposed. |
| A6 | Unsynced offline intents (attendance, drafts) | The user's work. Loss is a harm. | Drift. Plain SQLite today. |
| A7 | Cached scoped business data (student PII) | Confidential. | Drift. Plain SQLite today. |
| A8 | Offline lease | Bounds offline use. Grants nothing on the server. | Drift. Proposed. |
| A9 | Push token | Routes notifications to a person. | Server-bound. Deactivated on logout. |
| A10 | Install marker | Detects reinstall. Not secret. | App sandbox file. Proposed. |

Never persisted: the access token, a second copy of the refresh token,
passwords, MFA material, role authority (ADR-012 section 2).

## 3. Trust boundaries

| ID | Boundary | Crosses |
| --- | --- | --- |
| B1 | App process and OS keystore (Keychain, Android Keystore) | A1, A4, device keys |
| B2 | Session authority and the Supabase SDK, in one process | A1, A2 |
| B3 | Device and network (Supabase Auth, NestJS) | A1, A2, A4 |
| B4 | Foreground isolate and background isolate (WorkManager, BGTask) | A1, A2, A6 |
| B5 | Device and backup, transfer or reinstall channels | Everything on disk |
| B6 | App and diagnostics (logs, crash reports, analytics) | Any value that leaks |
| B7 | Principal A and principal B on one OS account | A6, A7, A9 |
| B8 | NestJS session and the provider session | Revocation, cutoffs |

## 4. Actors

| ID | Actor | Capability assumed | ADR-012 assumption |
| --- | --- | --- | --- |
| X1 | Lost or stolen phone | Physical access. Locked or unlocked. Passcode may be learned later. | T1 |
| X2 | Shared-device user | Another family member or colleague on the same OS account. In scope (OWNER-NATIVE-001 item 7). | T2 |
| X3 | Rooted or jailbroken device, or same-UID malware | Reads anything the app can read. | T3 |
| X4 | Malicious app (different UID) | Cannot read the sandbox. Can register intents, schemes, overlays. | none (gap in ADR-012) |
| X5 | Network attacker | Observes or alters traffic. Controls a hostile Wi-Fi. | none (gap in ADR-012) |
| X6 | Backup extractor | Reads a cloud backup, an encrypted iTunes backup, or a transfer image. | T4 |
| X7 | Compromised backend session | An attacker holds a live access or refresh token from any source. | none (gap in ADR-012) |
| X8 | Insider | Operator or staff with backend, provider-console or log access. | none (gap in ADR-012) |

T5 (reinstall), T6 (logs, crash reports, screenshots) and T7 (stale-generation
use) are conditions, not actors. They are mapped in section 8.

## 5. What the code does today

These are the facts the threats rest on. Each is a current gap against
ADR-012 unless it says otherwise.

| ID | Fact | Evidence | ADR-012 |
| --- | --- | --- | --- |
| G1 | The authority constructor is public. The interceptor builds a second instance when given a refresher. | `lib/core/auth/native_session_authority.dart:32`; `lib/core/api/auth_interceptor.dart:34-37` | section 4.1: private constructor |
| G2 | Two writers of the session key. The adapter writes through `persistSession`. The refresher writes directly. Neither checks a generation. | `lib/core/auth/secure_supabase_local_storage.dart:64-67`; `lib/core/api/native_session_refresh.dart:143` | section 4.2: one compare-and-swap path |
| G3 | SDK auto-refresh is not configured. Bootstrap passes only `localStorage`. The adapter says a token exists whenever the key exists, and returns the stored value. | `lib/app_bootstrap.dart:55-57`; `lib/core/auth/secure_supabase_local_storage.dart:54-57` | section 4.3: auto-refresh off, adapter answers no token |
| G4 | The SDK deletes the stored entry on any `signedOut` event. The adapter deletes unconditionally. | `~/.pub-cache/hosted/pub.dev/supabase_flutter-2.18.3/lib/src/supabase_auth.dart:195-196`; `lib/core/auth/secure_supabase_local_storage.dart:60-61` | section 4.2-4.3 |
| G5 | Single flight is per isolate. Across engines the only check is "stored refresh token unchanged", run after the provider call. | `lib/core/auth/native_session_authority.dart:77,119`; `lib/core/api/native_session_refresh.dart:119-128,152-154` | section 4.4: one OS file lock (proposed) |
| G6 | The kill switch blocks bearer release and refresh. It does not block sign-in or persistence. | `lib/core/auth/native_session_authority.dart:93,118`; `lib/app_bootstrap.dart:43-58`; `lib/core/auth/auth_actions.dart:42-47` | section 4.5 |
| G7 | Logout purges the owner queue with no count of unsynced intents. | `lib/core/auth/auth_service.dart:186`; `lib/core/auth/auth_offline_wipe.dart:34-35` | section 7.1 |
| G8 | No native backend logout, no revocation capability, no tombstone. Logout calls only the SDK sign-out, which sends a local-scope provider sign-out when the SDK holds an access token. | `lib/core/auth/auth_service.dart:187`; `~/.pub-cache/hosted/pub.dev/gotrue-2.27.3/lib/src/gotrue_client.dart:1078-1101`; no match for `revocation`/`tombstone` in `lib/` credential code | section 7.1 |
| G9 | The wipe runs before the SDK sign-out. The SDK rethrows provider errors other than 401/403/404, so a failed provider call may skip `_clearTokens()`. Not exercised here. | `lib/core/auth/auth_service.dart:186-188`; `gotrue_client.dart:1099-1110` | section 7.1 (ordering) |
| G10 | Identity purge deletes one `auth_identity_<id>` key, taken from the sync fence. It is not a prefix purge. | `lib/core/auth/auth_token_store.dart:36-43` | section 7.1 |
| G11 | No session generation id exists in the authority, codec or refresher. | `grep -i generation` over `native_session_authority.dart`, `refresh_only_session.dart`, `native_session_refresh.dart`: no match | sections 2, 4, 6 |
| G12 | No install marker and no reinstall purge. | `grep -i installMarker lib`: no match | section 3 |
| G13 | iOS class is `first_unlock_this_device`. No `AndroidOptions` is set anywhere. | `lib/core/auth/app_secure_storage.dart:10-14`; `grep AndroidOptions lib`: no match | section 3 (iOS matches; Android gap) |
| G14 | Android sets `allowBackup="false"`. No `dataExtractionRules`, no `fullBackupContent`. | `android/app/src/main/AndroidManifest.xml:28`; `android/app/src/main/res/xml/` holds only `network_security_config.xml` | section 3 |
| G15 | Drift is a plain SQLite file. | `lib/core/database/app_database.dart:141` | section 9 (ADR-011 not built) |
| G16 | The stored value is refresh-only: access token replaced by an expired, unsigned placeholder; `provider_token` and `provider_refresh_token` nulled. This matches ADR-012. | `lib/core/auth/refresh_only_session.dart:26-27,48-57` | section 3 (matches) |
| G17 | The bearer is attached only when the request targets the NestJS origin. This matches ADR-012. | `lib/core/api/auth_interceptor.dart:44-52` | section 4.6 (matches) |
| G18 | A 401 refresh failure keeps local state. Only explicit revocation or no credential clears it. This matches ADR-012. | `lib/core/api/auth_interceptor.dart:65-70,91-99` | section 5 (matches) |
| G19 | Sentry sends no screenshots, view tree or default PII. | `lib/core/monitoring/sentry_bootstrap.dart:90` | section 2 (matches) |
| G20 | Network policy is HTTPS only, system trust anchors, no pinning. | `android/app/src/main/res/xml/network_security_config.xml:10-14` | not covered by ADR-012 |
| G21 | Password recovery sends the user to a Supabase-hosted page. No native auth deep link exists today. | `lib/core/auth/auth_actions.dart:49-55` | section 7.8 |
| G22 | Stale comment: the queue is said to live in secure storage. | `lib/core/database/sync_support_tables.dart:3-5` | Consequences |
| G23 | Pinned SDKs: `gotrue` 2.27.3, `supabase_flutter` 2.18.3, `flutter_secure_storage` 10.3.1. | `pubspec.lock` (entries at lines 625-632, 1395-1402, 514-521) | section 4.3 |

## 6. Threats by boundary (STRIDE)

Columns: Cat is the STRIDE category. "Today" says whether the control exists in
code now. "Falsifier" is the test that would show the control wrong.

### B1 App and OS keystore

| ID | Cat | Threat | Actor | ADR-012 control | Falsifier | Today |
| --- | --- | --- | --- | --- | --- | --- |
| N1 | I | Locked stolen phone yields the refresh token. | X1 | ThisDeviceOnly, after-first-unlock iOS class; Keystore key; ADR-011 encrypted store; device-session revocation (7.5). | D1, D4, D5 | iOS class yes (G13). Android defaults (G13). Drift plain (G15). |
| N2 | I | Same-UID malware or root reads the entry. | X3 | None for secrecy. Bounded by rotation, timebox, inactivity bound, fast revocation (1, 5; O1, O2). | D5 | Revocation path not built (G8). |
| N3 | T | Entry replaced or downgraded by same-UID code. | X3 | Compare-and-swap plus read-back (4.2). It does not stop an outside writer. NestJS derives the principal on every request, so a planted token gives the attacker only the planted identity. | F1, D1 | No CAS (G2). |
| N4 | D | Key invalidated (screen-lock change, OS update): entry unreadable. | OS event | Treat as no credential. Delete. Typed sign-in. Queue fenced (8). | D2 | Not built. |
| N5 | I | iOS Keychain item survives uninstall and meets a new install or a new owner. | X1, X2 | Install-marker purge before Auth (3). | F9, D3 | Not built (G12). |
| N6 | I | Android keystore is software-only. | X1, X3 | Security-level check; block per O4 (3, O4). | D4 | Not built (G13). |
| N7 | I | Legacy plaintext session left in SharedPreferences. | X1, X6 | Verified migration, then delete; failure blocks admission (3; `INV-SEC-024`). | D1 | Migration exists: `lib/core/auth/secure_supabase_local_storage.dart:69-80`. Device proof absent. |

### B2 Authority and SDK

| ID | Cat | Threat | Actor | ADR-012 control | Falsifier | Today |
| --- | --- | --- | --- | --- | --- | --- |
| N8 | T, D | SDK refreshes on its own, outside the lock. It races the authority and trips provider reuse detection. | none (defect) | Auto-refresh off; adapter answers no token; all refresh in the locked authority path (4.3-4.4). | F2, F3 | Gap (G3, G5). |
| N9 | D | SDK signs out locally on cold start and deletes the stored token. | none (defect) | Adapter answers `hasAccessToken()` false; remove goes through the generation check (4.2-4.3). | F2(b)(c) | Gap (G3, G4). |
| N10 | T | A stale SDK session overwrites a newer generation. | none (defect) | One compare-and-swap writer (4.2). | F1, F2(d) | Gap (G2). |
| N11 | E | A second authority instance is created and holds its own state. | none (defect) | Private constructor; scan for `NativeSessionAuthority(` (4.1). | F1 | Gap (G1). |
| N12 | I | Bearer goes to a non-NestJS host. | X4, defect | Bearer only when the NestJS check is true; never cookie plus Bearer (4.6). | No dedicated F or D. Cookie plus Bearer rejection is in F10. | Origin check exists (G17). Falsifier missing. |

### B3 Device and network

| ID | Cat | Threat | Actor | ADR-012 control | Falsifier | Today |
| --- | --- | --- | --- | --- | --- | --- |
| N13 | S, I, T | Network attacker reads or alters Auth or NestJS traffic. | X5 | Not in ADR-012. Platform: HTTPS only, system trust anchors (G20). Pinning stays disabled by project rule. | None | HTTPS only (G20). Not modelled in ADR-012. |
| N14 | S | Stolen access token replayed until expiry. | X5, X7 | Short lifetime (5, O2); NestJS derives principal on every request and enforces cutoffs (`INV-SEC-012`). | F10 | Backend side exists. Native cutoff on logout absent (G8). |
| N15 | T | A 401 replay duplicates an effect. | X5, defect | Replay only under the `AFTER_REFRESH` conditions (5). | F5 | Partly built: `lib/core/api/auth_interceptor.dart:73-78`. |
| N16 | D | An outage or 5xx signs the user out. | X5, outage | Outcome table; unavailable keeps credential and queue (5; `INV-SEC-025`). | F6, F12 | Built (G18). 72 h run absent. |
| N17 | R | A user or admin disputes that a session was revoked. Nothing records custody events. | X8, user | UI never claims revocation before acknowledgement (7.1). ADR-012 requires no custody audit trail. | F8 covers the UI claim only | Not modelled in ADR-012. |

### B4 Foreground and background isolates

| ID | Cat | Threat | Actor | ADR-012 control | Falsifier | Today |
| --- | --- | --- | --- | --- | --- | --- |
| N18 | D | Two isolates rotate the token together and reuse detection revokes the session. | none (defect) | One OS file lock across read, provider call, persist, read-back. Waiter adopts the winner's token (4.4, proposed). | F3, D2 | Gap (G5). Proposed, unproved on device. |
| N19 | E | A stale worker, push wake-up, deep link or replay acts after a generation change (T7). | X2, defect | Generation fencing; protected intent waits for a current generation (6, 7.8). | F7 | Gap: no generation exists (G11). |
| N20 | D, I | Process dies after the provider rotates and before persist. The stored token is used. | crash | Persist-then-read-back narrows it. Does not close it (5). | D2 (kill between rotate and persist) | Open. See R2. |
| N21 | D | Keychain locked before first unlock in a background job. | OS state | Defer. No sign-out, no plaintext fallback (8). | D2 | Partly built: `lib/core/auth/native_session_authority.dart:150-158` retries migration. |

### B5 Backup, transfer, reinstall

| ID | Cat | Threat | Actor | ADR-012 control | Falsifier | Today |
| --- | --- | --- | --- | --- | --- | --- |
| N22 | I | Cloud backup or device transfer carries the session or database key to another device. | X6 | `allowBackup=false`, `dataExtractionRules`, `fullBackupContent`; iOS ThisDeviceOnly (3). | F13, D3 | Partial (G13, G14). |
| N23 | I | Cached business data in plain Drift is copied by backup or forensics. | X6, X1, X3 | ADR-011 encrypted store. Out of scope here, but activation needs it (Activation 3). | D1, D3 | Gap (G15). |
| N24 | I | A restored backup resumes an earlier principal. | X6 | No session and no database key travel by design (8). | D3 | Not proved. |

### B6 Diagnostics

| ID | Cat | Threat | Actor | ADR-012 control | Falsifier | Today |
| --- | --- | --- | --- | --- | --- | --- |
| N25 | I | A token appears in logs, crash reports, analytics, URLs or models (T6). | X8, X3 | Never-persisted list (2); `INV-SEC-045`; authority `toString` fixed. | D1 | Sentry privacy options on (G19). No device scan yet. |
| N26 | I | The revocation capability or tombstone leaks through logs or Drift. | X8, X3 | Own secure-storage entry; tombstone holds only `{session_id, issued_at}` (2, 7.1). | D1, F8 | Not built (G8). |
| N27 | I | App-switcher or screenshot capture of cached data. | X1, X2 | None. ADR-012 covers credentials, not screens. | None | No `FLAG_SECURE` or equivalent found in `lib/` or `android/app/src/main`. Out of scope here. |

### B7 Principal A and principal B

| ID | Cat | Threat | Actor | ADR-012 control | Falsifier | Today |
| --- | --- | --- | --- | --- | --- | --- |
| N28 | I | B reads A's cached data or queue (T2). | X2 | Per-principal purge and fence; per-principal database key on shared-device profiles (7.3, O5). | F7, F8, D6 | Logout purges the queue (G7), so confidentiality holds by deletion. |
| N29 | E | B's session sends A's queued intent. | X2 | Generation, principal and scope bind every intent (6, 7.3). | F7, D6 | Gap (G11). |
| N30 | D | A loses unsynced work at logout, or after any re-authentication. | X2, defect | Count and confirm before logout; quarantine under owner; O10 re-bind (6, 7.1). | F8, F12, D2, D6 | Gap: purge without count (G7). O10 not built. |
| N31 | I | A's push notifications reach B. | X2 | Deactivate the push token on logout or switch (2, 7.1). | No falsifier names it. F8 does not list push. | Built first in logout: `lib/core/auth/auth_service.dart:172`. |

### B8 NestJS session and provider session

| ID | Cat | Threat | Actor | ADR-012 control | Falsifier | Today |
| --- | --- | --- | --- | --- | --- | --- |
| N32 | E | A lost device keeps a live remote session. | X1, X3, X7 | Revoke the device session: cutoff plus provider revoke (5, 7.5). | F10, D5 | Gap. Native logout and session routes are proposals (G8; ADR-012 7.5). |
| N33 | S, E | The revocation capability is forged, replayed or used under another principal. | X7, X2 | Single-use, per-session, only revokes; endpoint takes no Bearer or cookie (7.1). | F10, F8 | Not built (G8). |
| N34 | D | An attacker who reads the capability (X3) force-signs-out the user. The capability is a new at-rest secret. | X3 | Capability can only revoke its own session. Does not stop this denial (7.1). | F10 (scope), none for denial | New attack surface from the design. See R6. |
| N35 | R, E | The deferred revocation is lost on uninstall. The remote session lives until the provider bound. | X1, X3 | Honest limit; UI states it; bounded by O2; admin or user revokes (7.1, 7.5). | F8, D5 | Residual. See R3. |
| N36 | E | An insider mints sessions, reads tokens from logs, or abuses the revoke routes. | X8 | Not in ADR-012. Backend controls: `INV-SEC-012`, `SECURITY_SPEC.md`. | None | Not modelled in ADR-012. |
| N37 | E | Client-side kill switch bypassed on a rooted device. | X3 | None. The switch is a release-governance control, not a security boundary (4.5). | F4 (logic only) | Switch exists (G6). Do not rely on it for security. |
| N38 | S | A malicious app hijacks a native auth redirect or scheme. | X4 | Deep links carry no credentials (7.8). | F7 | No native auth deep link exists today (G21). Re-open when one is added. |

## 7. Residual risks

These are stated as risks, not as solved.

- **R1. Rooted device or same-UID malware (T3).** The refresh token is readable.
  The owner accepted this under O1 on 2026-11-20 (ADR-012, "Owner decisions
  recorded"). It is conditional on provider revocation, rotation, timebox and
  inactivity bound being live. None is proved today. D5 must pass before this
  acceptance means anything.
- **R2. Crash window.** A kill after provider rotation and before persist leaves
  a used token. The user signs in again. Crash-atomic custody stays open, as
  the `INV-SEC-025` Limits note says (`PLATFORM_INVARIANTS_SPEC.md:7838-7842`).
- **R3. Lost deferred revocation.** Uninstall before acknowledgement loses the
  tombstone and capability. The remote session lives until the O2 bound.
- **R4. Access token lifetime.** A stolen access token works until it expires.
  The O2 default is one hour. Cutoffs apply only once revocation is built.
- **R5. After-first-unlock exposure.** The iOS class keeps the item readable to
  the app while the phone is locked, after the first unlock since boot. This is
  needed for background refresh. ThisDeviceOnly stops migration, not extraction
  from a booted device by a forensic tool. ADR-012 does not weigh this.
- **R6. Capability as a denial primitive.** Anyone who reads A4 can force a
  sign-out of that session. It cannot do more.
- **R7. Undeliverable work without O10.** Intents captured before a
  re-authentication are retained but cannot be sent until the O10 clause and
  re-bind are built. This is data loss for the user and counts in the RPO.
- **R8. Unmodelled actors.** ADR-012 does not model X4, X5, X7, X8 (section 9
  item 1). N13 and N36 have no falsifier.
- **R9. Proposed controls are unproved.** The cross-isolate lock, the SDK
  override, the generation check and the revocation capability are designs.
  Nothing in `lib/` implements them (G1-G6, G8, G11).
- **R10. SDK drift.** The design depends on private SDK behaviour at
  `gotrue` 2.27.3 and `supabase_flutter` 2.18.3 (G23). Any upgrade re-opens
  N8-N10. `docs/security/NATIVE_SESSION_CUSTODY_REVIEW.md` still names
  `gotrue` 2.26.0 and `supabase_flutter` 2.16.0, so it is stale on versions.

## 8. Coverage of ADR-012 assumptions T1-T7

| Assumption | Threats | Falsifiers |
| --- | --- | --- |
| T1 device theft | N1, N5, N22, N32, N35 | D1, D3, D4, D5 |
| T2 shared device | N28, N29, N30, N31 | F7, F8, D6 |
| T3 rooted or same-UID | N2, N3, N34, N37 | D1, D5 |
| T4 backup and transfer | N22, N23, N24 | F13, D3 |
| T5 reinstall | N5 | F9, D3 |
| T6 logs and diagnostics | N25, N26, N27 | D1 |
| T7 stale generation | N19, N29, N38 | F7 |

Falsifiers with no threat in this model: F11 (offline cold start without the
session), F14 (verifier stays honest), F15 (rejected sync is visible). They
protect availability and honesty, not a threat in sections 5-6.

## 9. Findings against ADR-012

These are reasons the owner should read before accepting. None changes the
Proposed status of ADR-012.

1. **Actors missing.** T1-T7 omit the network attacker, a different-UID
   malicious app, a compromised backend session and an insider (section 4,
   N13, N36, N38).
2. **Falsifier gaps.** No F or D covers the bearer-host rule (4.6, N12), push
   token deactivation (N31), a custody audit trail (N17), or the network
   attacker (N13).
3. **Threat-model file name.** ADR-012 "Activation" step 1 says only "a native
   threat model under `docs/security/threat-models/` with an Accepted status".
   The verifier counts only files named `TM-[A-Z0-9-]+.md`
   (`scripts/verify-session-custody-claims.mjs:161-166`). Any other name is
   never evidence, even if Accepted. The same step should name the pattern.
4. **Provider sign-out today.** ADR-012 says no native backend logout exists.
   That is true of NestJS. It omits that logout already calls the SDK sign-out,
   which sends a local-scope provider sign-out when the SDK holds an access
   token (`gotrue_client.dart:1078-1101`). The provider-side effect of that
   call, and its behaviour offline, are not stated in ADR-012.
5. **After-first-unlock risk.** ADR-012 chose the class for background refresh
   and does not list the booted-device extraction exposure (R5).
6. **Capability risk.** The revocation capability adds a stored secret and a
   denial primitive (N34, R6). ADR-012 states it can "only revoke". It does not
   weigh the denial.
7. **ADR-011 is stale on the verifier.** ADR-011 says the verifier registers
   every Accepted ADR "without checking its topic"
   (`ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:115-118`). The verifier now
   requires the `Custody-Evidence: INV-SEC-022` marker
   (`scripts/verify-session-custody-claims.mjs:124-127`). ADR-012 is correct
   here. ADR-011 should be fixed.

## 10. What would prove this model wrong

- A device dump (D1) that finds a credential outside the one entry.
- Any F1-F15 failure on a control this model marks "built".
- A real-device run where the proposed lock (F3) or SDK override (F2) does not
  hold on the pinned versions.
- A provider that does not revoke on the O1 conditions (D5).
- An actor from section 4 with a path to A1 that no row in section 6 names.

## 11. Acceptance conditions

This model may move to Accepted only when the owner records it (O11) after:

1. section 9 items 1-3 are answered in ADR-012 or here;
2. F1-F15 pass and D1-D6 are recorded against real OS and package versions;
3. O8 is recorded: no dual-key build was ever distributed.

On acceptance, change the Status line, keep the `TM-` file name, and cite
`TM-NATIVE-SESSION-CUSTODY` as `session_custody_threat_model` in
`docs/architecture/native-release-profile-approval.json`.

## 12. Sources

- `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md`
- `docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md`
- `docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md`
- `docs/architecture/specs/SECURITY_SPEC.md` (2.2 native secret custody)
- `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (`INV-SEC-012`,
  `-022`, `-024`, `-025`, `-045`, `-070`, `-077`)
- `docs/product/owner-decisions/OWNER-NATIVE-001.md`
- `scripts/verify-session-custody-claims.mjs`

## Appendix A (DRAFT, unsigned, not part of this model until accepted)

This appendix is a pointer only. It does not change the status of this model
or of ADR-012, and it does not change section 9 or section 11.

A draft answer to section 9 items 1-3 is in
`docs/architecture/ADR/ADR-012-AMENDMENT-A1-DRAFT.md`:

- proposed threats T8-T11 for actors X5, X4, X7 and X8;
- proposed falsifiers F16-F19 and D7;
- a one-sentence Activation step 1 that names the `TM-[A-Z0-9-]+.md` pattern.

Of these, only F16 (N12, the bearer-host rule) exists as a test:
`apps/flutter/test/core/api/adr012_bearer_host_rule_test.dart`. Its mutation
proof is `docs/evidence/native/adr-012-a1-f16-bearer-host-20261128.md`.

N13, N17, N31 and N36 still have no falsifier that runs. Section 11 item 1
is met only when the owner accepts that draft into ADR-012.
