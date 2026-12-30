# ADR-012 Amendment A1 (DRAFT): answers to threat-model section 9, items 1-3

- **DRAFT. Unsigned. Not accepted. Changes nothing until the owner accepts it.**
- **Amends (when accepted):** `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md`.
  That file is not edited by this draft. The owner accepted its text on
  2026-11-27; any edit to it needs the owner's acceptance again.
- **Answers:** `docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md`
  section 9, items 1-3. Section 11 item 1 of that file makes these answers a
  condition for the threat model's acceptance.
- **Drafted:** 2026-11-28 by a worker for the CTO. Nobody has signed it.
- **Does not:** change any status line, add the custody-evidence marker, enable
  a profile, or touch `approvedNativeCustodyProfiles` (still empty at
  `apps/flutter/lib/core/auth/native_custody_activation.dart:28`).

This file deliberately has no Status line and no custody-evidence marker.
Its name matches the verifier's ADR pattern (`ADR-[0-9]{3}-.+\.md`), and the
verifier would read its id as `ADR-012`
(`scripts/verify-session-custody-claims.mjs:157-158`). Accepting the draft
therefore means pasting its text into ADR-012, then withdrawing this file.
Never mark this file Accepted.

Paths below are relative to `apps/flutter/` when they start with `lib/`,
`test/`, `android/` or `ios/`.

Each section-9 item is a finding against the ADR, so each answer is one of two
things: "the ADR is amended like this", or "this is accepted as a stated
residual risk, for this reason". Likelihood and impact are the drafter's
qualitative estimates (Low / Medium / High). Nobody has measured them.

## Item 1: actors missing

The ADR's section 1 lists T1-T7. The threat model adds four actors with no T
entry: X4 different-UID malicious app, X5 network attacker, X7 compromised
backend session, X8 insider (TM section 4).

### Transport rules as built (shared by the actors below)

- **Bearer-host rule (ADR 4.6).** The access token is attached only when
  the target has the same scheme, host and port as the Dio base URL. A
  relative path counts as that base (`lib/core/api/auth_interceptor.dart:44-52`,
  `:163-174`). The 401 refresh-and-retry path checks the same rule first
  (`:59-61`). The token comes only from the authority, and only while custody
  activation is enabled (`lib/core/auth/native_session_authority.dart:115-116`).
- **TLS.** The API base must be absolute HTTPS with no userinfo, query or
  fragment (`lib/core/api/api_endpoint.dart:11-40`). The Supabase URL must be
  HTTPS (`lib/core/auth/supabase_build_config.dart:14-24`). Android forbids
  cleartext and trusts only system anchors
  (`android/app/src/main/res/xml/network_security_config.xml:10-14`). The iOS
  `Info.plist` has no `NSAppTransportSecurity` key, so ATS defaults apply.
  The `INV-SEC-021` gate `scripts/check-flutter-transport-trust.mjs` enforces
  platform TLS only.
- **No pinning, by project rule.** `apps/flutter/AGENTS.md` ("Optional mobile
  pinning stays disabled until an accepted rotation/recovery ADR is
  evidenced") and `lib/core/api/api_client.dart:15-20`.
- **Redirects.** `ApiClient` keeps Dio's default (follow redirects). The Dart
  SDK in the pinned Flutter 3.47.4 copies `authorization` and `cookie` to a
  redirect only when the redirect has the same origin
  (`dart-sdk/lib/_http/http_impl.dart:3067-3088`, `shouldCopyHeaderOnRedirect`).
  The isolated logout transport sets `followRedirects: false`
  (`lib/core/auth/http_native_logout_port.dart:155`).
- **What goes where.** The access token goes to NestJS. The refresh token goes
  to the provider token endpoint `$supabaseBuildUrl/auth/v1/token`
  (`lib/core/api/native_session_refresh.dart:137-138`). The revocation
  capability goes to NestJS `/auth/native/session/revoke` with no bearer
  (`lib/core/auth/http_native_logout_port.dart`, `_post('revoke', binding, null)`).
- **Native logout port.** It is not wired in this build. The provider returns
  `UnbuiltNativeLogoutPort` (`lib/core/auth/auth_sign_out.dart:28-31`), whose
  logout and revoke answer `indeterminate`
  (`lib/core/auth/native_logout_port.dart:30-42`). The backend routes exist
  (`backend/src/auth/native-session.controller.ts:50,64,91,117`). Logout commits
  the cutoff before any provider call (`backend/src/auth/native-session.service.ts:105-106`).

### X5 network attacker

- **Can:** see hosts, timing and sizes. Drop, delay or reset traffic. This
  can only cause unavailability: an indeterminate refresh keeps the
  credential and the queue (`INV-SEC-025`, F6). With a certificate the device
  trusts (a mis-issued or compromised CA, or on iOS a user-installed
  full-trust root profile), it can read and alter everything: the password
  at sign-in, the access token, the refresh token on the provider refresh
  call, and the revocation capability in the bind response. No pin stops this.
- **Cannot:** get a cleartext downgrade (HTTPS-only config above). Get the
  bearer sent to a host it controls by any URL shape or by a cross-origin
  redirect (F16, written by this draft). On Android, use a user-installed CA,
  because only system anchors are trusted (base-config above). A rooted
  device's system store is X3/T3.
- **Partly covered by:** T7 (transport replay). The 401 replay rules (F5),
  outage handling (F6) and server-side cutoff (F10) bound part of it.

### X4 different-UID malicious app

- **Can:** start the app through its exported launcher activity
  (`android/app/src/main/AndroidManifest.xml:34`, MAIN/LAUNCHER filter only).
  Draw overlays or fake a login screen to phish the password. Read the screen
  through an accessibility service the user granted. Tokens are never
  rendered, but business data is, and no `FLAG_SECURE` exists (TM N27).
- **Cannot:** read the app sandbox, the Keystore entry or the Keychain item.
  That is OS isolation, not an app control; no app test proves it. Hijack a
  native auth redirect: none exists. The manifest has no custom scheme, the
  iOS `Info.plist` has no `CFBundleURLTypes`, and password recovery goes to a
  Supabase-hosted page (TM G21, N38).
- **Partly covered by:** T6 (screenshots) and T7 (deep links).

### X7 compromised backend session

The attacker holds a live provider access or refresh token, from T3, X5, X8
or a leak.

- **Can:** with the access token, call NestJS as the user until the token
  expires (O2 default 1 h). NestJS derives the principal on every request
  (ADR-005, `INV-SEC-012`). The token is a Supabase JWT, so it also works
  directly against the Supabase APIs under RLS as that user. NestJS
  revocation does not stop that. With the refresh token, it can mint new
  tokens until the provider revokes the session or the timebox or
  inactivity bound expires. Rotation then races the real device: reuse
  detection can revoke the whole session, which signs the user out
  (denial, TM N18/N34).
- **Cannot:** use a token minted after a NestJS cutoff against NestJS, once
  the cutoff exists for that session (F10). Send cookie plus Bearer (ADR-005,
  F10). Turn a bare `session_id` into a revocation (F10).
- **Gap today:** the client never binds or logs out natively
  (`UnbuiltNativeLogoutPort`). D5's revocation leg was not run on any device
  (`docs/evidence/native/adr-012-real-device-s23-20261127.md:36`,
  `adr-012-real-device-nokia61plus-20261127.md:51`,
  `adr-012-device-tier-20261127.md:80`).
- **Partly covered by:** T3 (source of the token) and T1 (lost device, 7.5).

### X8 insider

An operator or staff member with backend, provider-console or log access.

- **Can:** with provider-console or database access, mint or impersonate
  sessions, read provider refresh-token state, and revoke sessions (a denial).
  With backend `service_role` access, read the `native_session_revocations`
  rows and the cutoffs.
- **Cannot:** recover a revocation capability from the backend. Only its
  digest is stored (`backend/src/auth/native-session.service.ts:81-82`,
  `digest(capability)`). Find a token in the device logs the D1 scans read:
  every host scan reported `logcat jwt_shaped=0`
  (`adr-012-real-device-s23-20261127.md:32`,
  `adr-012-real-device-nokia61plus-20261127.md:47`). Backend and provider
  logs were never scanned.
- **Not built:** no custody audit trail. No `audit` reference appears in
  `backend/src/auth/native-session.*`, so bind, logout and revoke leave no
  append-only record (TM N17).
- **Partly covered by:** T6 (logs).

### Proposed threat entries

Section 1 of the ADR is a bullet list with no table. The amendment adds four
bullets to that list and the table below it. The paste-ready text is at the
end of this file.

| # | Threat | Likelihood | Impact | Control that exists | Evidence for that control | Residual risk |
| --- | --- | --- | --- | --- | --- | --- |
| T8 | Network attacker (X5): observes, blocks or, with a device-trusted certificate, intercepts Auth and NestJS traffic | Low for interception, High for blocking | High on interception (password, access, refresh and capability readable); Low on blocking (unavailability only) | HTTPS-only endpoints; Android system anchors only, no cleartext; iOS ATS defaults; the bearer-host rule; same-origin-only header copy on redirect; outage keeps credentials and queue | F16 (this draft, CI); `scripts/check-flutter-transport-trust.mjs` (`INV-SEC-021`); `test/core/api/api_endpoint_test.dart`; F6. No device leg: NONE | A certificate the device trusts gives full interception. Pinning stays disabled by project rule until a rotation/recovery ADR exists. Recovery depends on revocation, which D5 has not proved. |
| T9 | Different-UID malicious app (X4): launches the app, overlays or phishes, reads the screen through granted accessibility | Medium | Medium (phished password or visible business data; no token is exposed) | OS sandbox and keystore isolation; no custom scheme or native auth deep link; deep links carry no credentials (7.8) | NONE (OS property; no app test) | Phishing, overlay and accessibility reading are not stopped. No `FLAG_SECURE`. Reopen when any native auth deep link or scheme is added. |
| T10 | Compromised backend session (X7): a live access or refresh token is used by someone other than the device | Medium (follows from T3, T8, T11) | High until revocation; access token alone bounded by its lifetime | NestJS derives the principal per request and enforces `INV-SEC-012` cutoffs; backend native bind, logout and capability revoke routes exist; cutoff commits before the provider call | F10 (backend jest, not run for this draft); D5 revocation leg NOT RUN on any device | The client does not call native logout or bind yet. A stolen refresh token lives until provider revocation or the O2 bound. The access token also reaches Supabase APIs directly under RLS, and the NestJS cutoff does not stop that. |
| T11 | Insider (X8): provider-console, database or log access used to mint, read or revoke sessions | Low | High | Capability stored only as a digest; device logs scanned clean (D1); backend authorization controls (`INV-SEC-012`) | D1 for device logs only; NONE for backend logs, provider console or custody audit | No custody audit trail exists, so a disputed revocation cannot be answered. Provider-console access is governed outside this ADR. |

### Answer to item 1

- T8, T10: **amended**. Both become threat entries. T10 restates the O1
  condition that revocation must be live (D5) before the residual is
  acceptable.
- T9: **accepted as a stated residual risk**. The custody design never shows
  a token on screen, and phishing and overlays are not custody controls. The
  risk is to be reopened when a native auth deep link is added.
- T11: **amended and partly accepted**. The threat entry is added. Insider
  access to the provider console is accepted as a residual that provider
  access governance owns. The missing audit trail becomes falsifier F18 and
  needs a product change (item 2).

## Item 2: falsifier gaps

| Gap (TM) | Proposed falsifier | Can it be written today? |
| --- | --- | --- |
| Bearer-host rule (4.6, N12) | F16 | **Yes. Written:** `test/core/api/adr012_bearer_host_rule_test.dart` |
| Push token deactivation (N31) | F17 | No: no push provider is admitted, and offline deactivation needs server work |
| Custody audit trail (N17) | F18 | No: the audit trail does not exist |
| Network attacker (N13) | F19 (CI, existing checks named) and D7 (device) | F19's inputs exist and pass. D7 needs a device and a proxy. |

### F16: written, with a mutation proof

What it runs: real requests through Dio with the real `AuthInterceptor` and a
`NativeSessionAuthority` that holds a live in-memory session. It inspects the
headers that reached the transport.

1. Eight foreign targets: storage host, provider Auth host, look-alike
   suffix, subdomain, parent domain, `http` downgrade, other port, userinfo
   trick. Each is paired with a relative request and a same-origin absolute
   request that must get the bearer, so a test that attaches nothing cannot
   pass.
2. A 401 from a foreign host: there must be no provider refresh and no retry.
3. A NestJS redirect to another origin, over the real `dart:io` adapter
   against loopback servers, with a same-origin redirect as the control.

It fails if the bearer, or any header value containing the token, reaches a
target that is not the NestJS origin. It also fails if a foreign 401 causes
a refresh or a retry.

The mutations were run in a scratch copy, never in this tree. See
`docs/evidence/native/adr-012-a1-f16-bearer-host-20261128.md`:

- removing the `onRequest` guard fails 9 of 10 cases;
- removing the `onError` guard fails the foreign-401 case;
- replacing the origin check with a host-suffix match that ignores scheme
  and port fails 3 cases;
- the restored copy passes 10 of 10.

The redirect case checks the Dart SDK's header rule, not app code. No app
mutation can make it fail. It is there to catch an SDK or adapter change.

F16 does not show that the refresh token reaches only the configured
Supabase origin. That needs its own leg: a refresher request with a
non-Supabase target must fail the test. It is not written.

### F17: push token deactivation (needs a provider and a product change)

Claim: after logout or an account switch, no push for principal A reaches
this installation.

What would falsify it:

- (a) CI, with an admitted push profile, a fake FCM client and a fake
  backend. An online logout must send `DELETE /notifications/device-token`
  with A's bearer, after the unsynced-intent decision and before the
  credential is cleared, and then delete the FCM token. An account switch
  must register a different token for B. It fails on any other order, a
  missing call, or a token reused across principals.
- (b) Backend jest. After A's session cutoff or capability revoke, a
  broadcast to A must select no device token bound to that session.
- (c) Device leg on real FCM. Two principals on one phone; it fails if a
  push for A is delivered after A logs out.

Why it is not written: no push provider is admitted, so `unregisterPushToken`
returns at once (`lib/core/notifications/push_unregister.dart:22`). The
inert state is already tested ("logout unregister is inert",
`test/core/notifications/push_provider_gate_test.dart:120`). A test of the
admitted path today would only exercise a fake.

What must be built:

- An offline logout today loses the unregister: it is best-effort and the
  error is swallowed (`push_unregister.dart`, catch block). The backend must
  deactivate the device tokens bound to a backend session when that session
  is cut off or revoked. That needs the binding of ADR section 2 ("bound
  server-side to installation, platform, build, principal and generation").
  This draft did not check whether that binding exists.
- A profile that admits push, under OWNER-PROVIDER-001.

### F18: custody audit trail (needs a product change)

Claim: every custody event leaves one append-only record, so a disputed
revocation can be answered. The events are: bind, native logout (cutoff set,
provider outcome), capability revoke (accepted, rejected, idempotent replay),
admin or user device-session revoke, and server-observed provider rejection.

What would falsify it (backend jest): each event must write exactly one audit
row with actor class, session id, outcome and time. It fails on a missing
row. It also fails if the row, or any log line, holds an access token,
refresh token, capability or capability digest. A rejected revoke must be
recorded without echoing the presented capability.

Why it is not written: there is nothing to test. `backend/src/auth/native-session.*`
writes no audit event, and the revocation table keeps state, not history.
Any test written now would pass vacuously or fail by design.

What must be built: audit events from `NativeSessionService.bind`, `logout`
and `revoke`, and from the device-session revoke routes (ADR 7.5, still
proposals), in the existing audit module. That needs an `INV-*` clause id
reserved through `tools/workers/reserve-inv.py`.

### F19 and D7: network attacker

- **F19 (CI; the inputs exist).** Claim: no build accepts cleartext, an extra
  trust root, a certificate override or a non-HTTPS endpoint.
  - Run `scripts/check-flutter-transport-trust.mjs`. This run printed `PASS:
    Flutter uses platform TLS only (786 Dart files plus Android/iOS policy
    inputs)`.
  - Run `test/core/api/api_endpoint_test.dart` and
    `test/core/auth/supabase_build_config_test.dart`.
  - Run F16's redirect case.
  - It fails if any of these fails. This only names existing checks as an F
    row; it adds no new control.
- **D7 (device; not run).** On a dedicated test phone, route traffic through
  an intercepting proxy whose CA is installed as a user CA (Android) and as
  a full-trust profile (iOS). Run sign-in, refresh, sync and logout.
  - Android: the run fails if any NestJS or Supabase request succeeds
    through the proxy. A TLS failure is expected and must be typed
    unavailable or indeterminate, never a sign-out.
  - iOS: a full-trust profile is expected to be accepted. D7 records that
    leg as the stated T8 residual, not as a pass.
  - Both: the run fails if a bearer or refresh token appears in a request to
    a host other than the NestJS or Supabase origin.

## Item 3: threat-model file name

The verifier counts a threat model only when the file name matches a fixed
pattern and the first Status value begins with "Accepted":

```
161|    acceptedThreatModelIds: acceptedIds(
162|      root,
163|      THREAT_MODEL_DIR,
164|      /^TM-[A-Z0-9-]+\.md$/,
165|      (n) => n.replace(/\.md$/, ''),
166|    ),
```

with `THREAT_MODEL_DIR = 'docs/security/threat-models'` (`:59`) and
`const isAccepted = (status) => /^Accepted(?:$|[\s;,.:])/.test(status);`
(`:121`). In `acceptedIds`, `if (!filePattern.test(name)) continue;` (`:139`)
skips any other name silently.

Proposed change to "Activation" step 1 (one sentence):

> 1. a native threat model at `docs/security/threat-models/TM-<ID>.md`, whose file name matches `^TM-[A-Z0-9-]+\.md$` and whose first Status value begins with "Accepted", because `scripts/verify-session-custody-claims.mjs:161-166` counts no other file, and whose id (`TM-<ID>`, the file name without `.md`) is the `session_custody_threat_model` cited in `native-release-profile-approval.json`;

Answer: **amended.** The current file
`TM-NATIVE-SESSION-CUSTODY.md` already matches the pattern.

## Items 4-7 (not required for the status change)

| Item | Recommended disposition |
| --- | --- |
| 4 Provider sign-out today | Amend "What the code does today": logout calls the SDK sign-out (local-scope provider call when the SDK holds a token), and its offline and provider-side effect is unproven. Add it to F8's matrix. |
| 5 After-first-unlock risk | Accept as a stated residual risk (TM R5): background refresh needs it. Name it next to T1 with D2's locked-device leg as the evidence still owed. |
| 6 Capability as a denial primitive | Accept as a stated residual risk (TM R6): at worst it signs out its own session. Add "denial only, own session" to F10. |
| 7 ADR-011 stale on the verifier | Fix ADR-011 `:115-118` in its own change. It needs no ADR-012 amendment. |

## What the owner is asked to accept

On acceptance, the text below is added to ADR-012 as is. A1-1 is appended to
the bullet list in section 1, "Threat model assumptions". A1-2 goes directly
after that list. A1-3 is appended to the CI-tier table. A1-4 is appended to
the device-tier table. A1-5 replaces Activation step 1.

A1-1:

```
- T8 network attacker: observes or blocks traffic; with a certificate the device trusts, intercepts it. No pinning by project rule.
- T9 different-UID malicious app: launches, overlays, phishes, or reads the screen through a granted accessibility service. Cannot read the sandbox or keystore.
- T10 compromised backend session: a live access or refresh token used by someone other than the device, from T3, T8 or T11.
- T11 insider: provider-console, database or log access used to mint, read or revoke sessions.
```

A1-2:

```
| # | Threat | Likelihood | Impact | Control that exists | Evidence for that control | Residual risk |
| --- | --- | --- | --- | --- | --- | --- |
| T8 | Network attacker: observes, blocks or, with a device-trusted certificate, intercepts Auth and NestJS traffic | Low for interception, High for blocking | High on interception; Low on blocking | HTTPS-only endpoints; Android system anchors only, no cleartext; iOS ATS defaults; bearer-host rule (4.6); same-origin-only header copy on redirect; outage keeps credentials and queue (`INV-SEC-025`) | F16; F19; F6; D7 | A device-trusted certificate gives full interception until a pinning ADR exists; recovery depends on revocation (D5). |
| T9 | Different-UID malicious app: launches, overlays, phishes, reads the screen through granted accessibility | Medium | Medium; no token exposed | OS sandbox and keystore isolation; no custom scheme or native auth deep link; deep links carry no credentials (7.8) | NONE | Accepted residual: phishing, overlay and accessibility reading are not custody controls. Reopen when a native auth deep link or scheme is added. |
| T10 | Compromised backend session: a live access or refresh token used by someone other than the device | Medium | High until revoked | NestJS derives the principal per request and enforces `INV-SEC-012` cutoffs; native bind, logout and capability revoke; cutoff before the provider call | F10; D5 | A stolen refresh token lives until provider revocation or the O2 bound; the access token also reaches Supabase APIs under RLS until it expires. Acceptable only under O1, once D5 passes. |
| T11 | Insider: provider-console, database or log access used to mint, read or revoke sessions | Low | High | Capability stored as a digest; no token in device logs (D1); backend authorization (`INV-SEC-012`) | D1 (device logs only); F18 | Provider-console access is governed outside this ADR (accepted residual). The custody audit trail is required (F18). |
```

A1-3:

```
| F16 | Bearer only to the NestJS origin (4.6) | `apps/flutter/test/core/api/adr012_bearer_host_rule_test.dart`: real `AuthInterceptor` requests to a storage host, the provider Auth host, a look-alike suffix, a subdomain, the parent domain, an `http` downgrade, another port and a userinfo URL, each paired with a same-origin control; a foreign 401; a cross-origin redirect over the real `dart:io` adapter. Fail if the token reaches any non-NestJS target or a foreign 401 causes a refresh or retry. Mutation: remove the origin guard, the test fails. |
| F17 | Push stops at logout or switch | With an admitted push profile: an online logout sends the device-token delete with A's bearer before the credential is cleared and deletes the FCM token; a switch registers a different token for B; after A's session cutoff or revoke the backend selects no token bound to that session. Fail on any other order, a missing call, or a token reused across principals. |
| F18 | Custody events are audited | Backend jest: bind, native logout, capability revoke (accepted, rejected, replay), device-session revoke and server-observed provider rejection each write exactly one append-only audit row with actor class, session id, outcome and time. Fail on a missing row, or if any row or log line holds a token, a capability or its digest. |
| F19 | Platform TLS only | `scripts/check-flutter-transport-trust.mjs`, `apps/flutter/test/core/api/api_endpoint_test.dart`, `apps/flutter/test/core/auth/supabase_build_config_test.dart` and F16's redirect case. Fail if any build accepts cleartext, an extra trust root, a certificate override or a non-HTTPS endpoint. |
```

A1-4:

```
| D7 | Network attacker | Dedicated test phone behind an intercepting proxy whose CA is a user CA (Android) or a full-trust profile (iOS); sign-in, refresh, sync, logout. Fail on Android if any NestJS or Supabase request succeeds through the proxy, or if the TLS failure signs the user out. On iOS the interception is expected and is recorded as the T8 residual. Fail on either platform if a credential reaches a host other than the NestJS or Supabase origin. |
```

A1-5 (replaces Activation step 1):

```
  1. a native threat model at `docs/security/threat-models/TM-<ID>.md`, whose file name matches `^TM-[A-Z0-9-]+\.md$` and whose first Status value begins with "Accepted", because `scripts/verify-session-custody-claims.mjs:161-166` counts no other file, and whose id (`TM-<ID>`, the file name without `.md`) is the `session_custody_threat_model` cited in `native-release-profile-approval.json`;
```

Accepting this adds Activation work: F17, F18, F19 passing and D7 recorded
become part of step 5 ("F1-F15 passing and D1-D6 recorded"). The owner should
decide whether that is intended. If not, mark F17, F18 and D7 as
profile-conditional (F17 only for profiles that admit push).

### What stays open after acceptance

Acceptance answers TM section 9 items 1-3 only. It proves none of the
following, all still open:

- D5 revocation against a live provider (no device record ran it).
- The O10 re-bind: `o10_delivered=false` on the emulator, S23 and Nokia;
  D2 and D6 fail their O10 legs.
- Explicit `AndroidOptions` and StrongBox (ADR section 3; TM G13). D4
  reported `secure_hardware_unspecified` on the Nokia, and API 29 cannot tell
  TEE from StrongBox.
- An existing entry on a software-only phone. The software-only leg ran on an
  emulator only, and no physical software-only phone was tested.
- iOS on a physical device (Keychain, oslog, encrypted-backup restore). The
  iOS Simulator record (`docs/evidence/native/adr-012-ios-simulator-20261127.md`,
  PR #819) covers a Simulator only: no Secure Enclave, no passcode events, no
  encrypted backup or device transfer.
- Store signing and the signed `native-release-profile-approval.json`.
- F17, F18 and D7 (above); the native logout port wired in the app; the
  refresh-token-host leg of F16.
- The other ADR-012 activation steps: an Accepted threat model, ADR-011
  built, F1-F15 passing, O8 recorded.
