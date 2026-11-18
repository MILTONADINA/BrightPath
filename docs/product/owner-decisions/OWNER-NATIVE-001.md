# OWNER-NATIVE-001 — Answers to the ADR-010 native session-custody questions

| Field | Value |
| --- | --- |
| Decision IDs | `ADR-010-NATIVE-SESSION-CUSTODY.md` "Owner decisions required" items 1–8 |
| Accountable | The owner |
| Status | POLICY DECIDED 2026-11-18 by the CTO under owner delegation ("use advisor for the native session-custody ADR too"). Every answer is reversible by the owner. ADR-010 stays **Proposed** with no `Custody-Evidence: INV-SEC-022` line, because an accepted ADR with that marker would read as custody proof, and the proof below does not exist yet. ADR-011 is not covered and stays Proposed. |
| Unblocks | Local engineering of the native custody design (P4), proved on emulators |
| Does not unblock | Native custody activation (`approvedNativeCustodyProfiles` stays empty), `native-release-profile-approval.json`, any store build |

## Method

Four fact lookups against the current tree (int-all), a drafted answer set, and
three independent refutation passes (attacker, offline reliability,
governance). The answers below are the draft as corrected by those passes.
The ADR-010 draft lives on `feature/par-p4a-20261110` and its "current state"
section is stale: the duplicate access/refresh keys are already retired in
int-all, the interceptor already takes the bearer from memory, and the raw
refresh path is constructed only by `NativeSessionAuthority`. The ADR must be
rewritten against int-all before the owner reviews it.

## Answers

1. **Option.** B now (one platform-backed store, refresh-only at rest, access
   token in memory, all refresh through `NativeSessionAuthority`), D (native BFF)
   as the follow-on. D is not rejected on cost: its trade-off is losing offline
   refresh (allowed by CLAUDE.md rule 6), and that ranking stays with the owner.
   **Residual risk accepted under delegation:** on a rooted/jailbroken device or
   against same-UID malware the refresh token is readable. This acceptance is
   conditional on prerequisites that do not exist yet and is the owner's to
   reverse:
   - provider-side revocation whenever a backend session is deactivated
     (the backend logout cutoff alone does not stop access tokens minted after a
     refresh — `supabase.strategy.ts:213-216`);
   - refresh-token rotation, an absolute session timebox and an inactivity bound
     set on the production provider and recorded as profile evidence (local
     `supabase/config.toml` values are not production evidence).
2. **iOS class.** The ADR's question is mis-stated: `first_unlock_this_device`
   is already `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`. The real choice
   is after-first-unlock vs when-unlocked. Keep after-first-unlock-this-device-only
   because background sync runs while the phone is locked.
3. **Backup.** Provider credentials are never backed up on any platform; keep
   Android `allowBackup="false"`. Because a Keychain item can outlive an
   uninstall, add a first-launch/reinstall purge keyed on an install marker kept
   outside the Keychain: with no marker, delete every credential, identity and
   fence key before auth is admitted.
4. **Offline RPO.** Rule, not numbers: each enabled journey's profile names its
   RPO and loss window (uninstall, key invalidation, restore, logout) as measured
   evidence. Cached client authority grants nothing; every replayed intent is
   re-authorised server-side at effect time (live session, roles, scope, target).
5. **Lifetimes.** Rule, not numbers: access token short-lived and memory-only;
   cached offline authority is a bounded lease, charged on read, fails closed on
   clock rollback, renewed only by a live backend fetch.
6. **Logout.**
   - Before an explicit logout purges the owner's queue, count unsynced intents.
     If any exist, offer "sync first" when online, otherwise require a
     confirmation that names the count. Never discard unsynced work silently.
   - Online logout: an authenticated native backend logout that sets the session
     cutoff and revokes at the provider. (No such call exists in the app today.)
   - Offline logout: local purge always completes; a non-credential tombstone
     (session id + time) is kept and the revocation is sent at next connectivity.
     Until then the provider session stays live — stated plainly, not hidden.
   - What survives logout: nothing usable as a credential or as another user's
     data. Identity blobs are deleted by prefix, not via the fence key.
7. **Shared devices.** In scope: no spec excludes them, and rule 7 requires
   them. User switch and sign-out on a shared device are binding for every native
   profile (purge per principal, fence on principal change). A kiosk profile
   using option E is deferred to its own profile and threat model.
8. **Migration and gates.** No distributed build with the dual-key layout is
   known (the owner confirms in the store consoles). Legacy keys are deleted on
   first launch with verified deletion; the existing session is migrated to the
   refresh-only form. There are two separate gates: the release workflow gate
   (`native-release-profile-approval.json`) and the in-app custody kill switch.
   The kill switch must also gate provider sign-in and session persistence, not
   only bearer release and refresh.

## Owner items (requirements recorded, not performed)

- Reverse or confirm the residual-risk acceptance in item 1.
- Real-device iOS backup/restore/device-migration test and uninstall/reinstall behaviour.
- Measurement on a low-end Android, including a software-only keystore device.
- Production provider session timebox, inactivity bound and token lifetimes.
- Per-journey RPO and lease numbers in the release profile.
- Confirm no build was distributed; decide whether a kiosk profile is ever enabled.
- Sign `native-release-profile-approval.json` once the evidence exists.

## Engineering work (P4, local)

Rewrite ADR-010 against int-all; native backend logout + provider revocation +
offline tombstone; unsynced-intent check before logout; first-launch purge;
kill switch gates sign-in and persistence; prefix purge of identity blobs;
verify server-side re-authorisation in the typed-intake and sync controllers;
tests for shared-device switch, clock rollback and stale-generation writes;
the native threat model under `docs/security/threat-models/`.
