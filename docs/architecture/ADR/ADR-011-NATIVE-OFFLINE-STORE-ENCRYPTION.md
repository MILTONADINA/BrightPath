# ADR-011: Encrypt the native offline store with SQLCipher and a device-only key

- **Status:** Accepted
- **Acceptance terms:** ADR-012 Amendment A2 (`docs/architecture/ADR/ADR-012-AMENDMENT-A2-V1-NATIVE-AT-LAUNCH.md`); acceptance is not activation.
- **Decision owner:** BrightPath technical owner (CTO), under the owner's 2026-11-18 delegation
- **Accepted:** 2026-11-18
- **Source decision:** item 2 of "DECIDED 2026-11-18 by CTO with advisor" in the
  stage-3 owner-decisions note. The note sits outside this repository and is
  not cited by path.
- **Scope:** the Flutter Drift database (`apps/flutter/lib/core/database/`) and
  its key. The provider-session credential is out of scope (see "Relationship
  to native session custody").
- **Not a release enablement:** the native release profile stays disabled until
  the device evidence in "Verification evidence before enablement" exists.

## Numbering note

The requested name was ADR-008. That number is already taken in this tree by
`ADR-008-MIGRATION-REPLAY-PARITY.md`, and ADR-009 is the self-hosted target.
ADR-010 is used by a Proposed native session-custody ADR on branch
`feature/par-p4a-20261110` (`ADR-010-NATIVE-SESSION-CUSTODY.md`) that has not
merged. This ADR therefore takes ADR-011 so that no two ADRs share a number
after those branches merge.

## Context

- `CLAUDE.md` rule 3: one native session authority owns provider credential
  custody through **one platform-backed secure adapter**. The safe at-rest
  provider-session representation is a pending threat-model/ADR decision, and
  the native release profile stays disabled until it is approved and proved.
- `CLAUDE.md` rule 6: native apps use Drift/SQLite with durable intent,
  explicit conflict/indeterminate states and custody-aware quarantine or purge.
- `NATIVE_APP_ARCHITECTURE.md` section 6: "Sensitive fields receive the
  at-rest, backup and diagnostic protections selected by the mobile threat
  model." No protection was selected for the database file itself.
- `specs/SECURITY_SPEC.md` section 2.2 and `SEC-STORE-AC-001`: storage
  accessibility, backup/restore, device migration, screen-lock change and key
  invalidation must be named and tested. Selecting a package is not evidence.

What the code does today (read at this branch's HEAD):

1. `AppDatabase.open()` (`apps/flutter/lib/core/database/app_database.dart`)
   creates `brightpath.sqlite` in `getApplicationDocumentsDirectory()` with
   `NativeDatabase.createInBackground` and sets only `journal_mode = WAL` and
   `busy_timeout`. The file, its `-wal` and its `-shm` are plaintext SQLite.
2. The database holds learner rosters, attendance, grades, timetable,
   messages, clinic visits, offline intents, sync checkpoints and placement-log
   drafts (17 tables, schema version 8). Clinic visits and messages are
   sensitive personal data about minors.
3. Two partial protections exist inside the file:
   - conduct drafts are sealed per partition with AES-256 keys held in platform
     secure storage (`conduct_drafts_table.dart`, `conduct_draft_key_store.dart`,
     `features/security/conduct_draft_cipher.dart`);
   - `RefusingIntentSealer` (`core/offline/intent/intent_sealer.dart`) refuses
     to author an offline intent at all, because no at-rest representation was
     approved.
4. The shared secure-storage policy is `appSecureStorage`
   (`core/auth/app_secure_storage.dart`): iOS Keychain
   `first_unlock_this_device`, Android Keystore-backed
   `flutter_secure_storage`.
5. `android/app/src/main/AndroidManifest.xml` sets `android:allowBackup="false"`.
   No `android:dataExtractionRules` or `android:fullBackupContent` resource
   exists (`res/xml/` holds only `network_security_config.xml`). No iOS backup
   exclusion is set on the database files.
6. `pubspec.yaml` depends on `drift` and `sqlite3_flutter_libs`. No SQLCipher
   build is a dependency. This ADR adds none; the dependency change belongs to
   the implementation.
7. No native build has shipped to any store or device cohort. There are no
   user databases in the field.

## Decision

1. **Cipher.** The whole Drift database is encrypted with SQLCipher
   (page-level AES-256 with per-page HMAC). The `-wal` and `-shm` companions
   are covered by the same key because SQLCipher encrypts WAL frames. The
   per-partition conduct-draft sealing stays as a second layer; SQLCipher does
   not replace partition isolation between principals on one device.
2. **Key.** One random 256-bit key per installation, generated on the device
   from a cryptographically secure source (`Random.secure()`), never derived
   from a password, PIN, user id or device id, and never sent off the device.
3. **Custody.** The key is an entry in the **single platform-backed secure
   adapter** of `CLAUDE.md` rule 3, under the same accessibility policy as
   `appSecureStorage`. It is not a second adapter, a preference, a file, a
   Drift row, a log field or a build constant. It is never released to any
   transport.
4. **This device only, no backup.** The key uses a this-device-only
   accessibility class and is excluded from every backup and device-transfer
   path. The database files are excluded from backup as well (see "Backup
   exclusion").
5. **Existing plaintext database: purge and resync.** A plaintext database
   found on first open is deleted with its `-wal` and `-shm`, and the app
   resyncs from NestJS. This is valid **only because no native build has
   shipped**. If any native build reaches users before this lands, this item is
   void and must be replaced by an in-place `sqlcipher_export` migration under
   `INV-SEC-024`-style verify-before-delete rules.
6. **Key loss: purge and resync, never guess.** If the key is missing,
   unreadable or does not open the database, the app deletes the database and
   its companions, generates a new key, resyncs, and surfaces every possibly
   unsynced local write as the explicit **indeterminate** state of rule 6. It
   never tries another key, never falls back to plaintext and never reports
   "nothing was lost".
7. **Release gate.** The native release profile stays disabled until the
   evidence below is recorded from real devices.

## Relationship to native session custody

- The database key and the provider-session credential share **one** secure
  adapter and one accessibility policy. They are different entries with
  different owners: `NativeSessionAuthority` owns the session entry; a local
  store key custodian owns the database key entry. Neither reads the other's
  entry. The key custodian has no transport path.
- This ADR does **not** decide the at-rest provider-session representation.
  That remains the pending decision named in `CLAUDE.md` rule 3, proposed in
  ADR-010 (branch `feature/par-p4a-20261110`, status Proposed) and governed by
  `INV-SEC-022`.
- **This ADR MUST NOT be cited as `session_custody_adr` evidence.**
  `scripts/verify-session-custody-claims.mjs` registers every ADR in this
  directory whose first Status begins with "Accepted", without checking its
  topic. Citing this ADR in a custody claim would satisfy that verifier's ADR
  prong for the wrong reason. See "Unresolved".
- ADR-010's owner decisions 2 (iOS accessibility class) and 3 (iOS backup
  policy) are answered here **for the database key only**: this-device-only
  and never backed up. If ADR-010 later selects a stricter class for the
  session entry, the database key keeps an after-first-unlock class, because
  background sync must open the database while the device is locked.
- Logout, principal switch and revocation follow `NATIVE_APP_ARCHITECTURE.md`
  section 5. This ADR adds only the cryptographic-erase step in "Shared device
  and logout".

## Key lifecycle

### Generation

On the first open where no key entry and no database file exist:

1. Generate 32 bytes with `Random.secure()`.
2. Write them to the adapter under one fixed, versioned key name (for example
   `bp_local_store_key_v1`). The exact name is an implementation choice;
   `INV-SEC-070` requires the portal's closed list of native-owned keys to be
   extended in the same change that adds it.
3. Read the entry back and compare bytes. A failed write or a mismatch blocks
   admission and offers a retry. No database is created with an unverified
   key.
4. Create the database with that key.

### Storage and wrapping

- **iOS:** Keychain item with `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`
  (`KeychainAccessibility.first_unlock_this_device`, the existing
  `appSecureStorage` value). The item is unavailable after reboot until first
  unlock, available to background work afterwards, excluded from iCloud
  Keychain and from encrypted backups' restore to other hardware.
- **Android:** the stored key bytes are wrapped by a non-exportable Android
  Keystore key. Request StrongBox (`setIsStrongBoxBacked(true)`, API 28+) and
  fall back to TEE-backed Keystore when StrongBox is unavailable. A software
  only keystore is not acceptable for an enabled profile. The obtained
  security level (`KeyInfo.getSecurityLevel` on API 31+,
  `isInsideSecureHardware` before) is recorded as a diagnostic enum with no
  key material. `minSdk` is 24, so StrongBox will be absent on part of the
  cohort; the profile states the share measured.
- Whether `flutter_secure_storage` 10.x exposes a StrongBox request and a
  this-device-only Android posture is **not verified** here. If it does not,
  the implementation needs a reviewed platform channel inside the same
  adapter, not a second store.

### Use

- The key is read once per database open, passed to SQLCipher as a **raw
  key** (`PRAGMA key = "x'<64 hex>'"`), and then dropped from Dart memory as
  far as Dart allows. Raw-key form skips SQLCipher's PBKDF2, which is
  unnecessary for a random key and costly on low-end phones.
- `PRAGMA key` is the first statement in the `setup` callback, before
  `journal_mode = WAL`. The next statement is `PRAGMA cipher_version`; an
  empty result means plain SQLite was linked, and the open fails closed.
- Then a read of `sqlite_master` proves the key opens the file. A failure
  enters the key-loss path.
- The background isolate (WorkManager sync) opens the database through the
  same custodian. It never receives the key by message or argument.

### Rotation

No scheduled rotation for the first profile. The key never leaves the device
and is erased on purge. Rekey (`PRAGMA rekey`) is reserved for a suspected
compromise and needs its own evidence before use.

### Erasure

Deleting the key entry and the three database files is the cryptographic
erase. Order: close the database, delete the key entry, delete
`brightpath.sqlite`, `-wal`, `-shm`, then confirm all four are gone. Deleting
the key first means an interrupted erase leaves only undecryptable bytes.

## Open-state matrix and migration

| Key entry | Database file | Action |
|---|---|---|
| absent | absent | Generate, verify, create (first install) |
| present | absent | Create with the existing key |
| present | encrypted, opens | Normal open |
| present | encrypted, does not open | Key loss: purge, regenerate, resync, indeterminate notice |
| absent or unreadable | encrypted | Key loss: same as above |
| any | plaintext SQLite header | Plaintext purge: delete the files, then follow the first two rows. Valid only while no native build has shipped |
| locked (before first unlock) | any | Not key loss. Defer the open and retry after unlock; never purge |

A plaintext file is detected by its 16-byte header `SQLite format 3\0`.
SQLCipher files have no readable header. Detection and purge run before
authentication initialization and before any sync, database drain or push
initialization, matching `SEC-STORE-AC-002`. A deletion failure blocks
admission and offers a retry.

The Drift schema migrations (`onUpgrade`, versions 1 to 8) are unchanged.
Encryption is a property of the connection, not a schema version.

The database location is also an implementation decision. Today it is the
Documents directory, which iOS backs up by default and which is user-visible
through file sharing when that is enabled. Moving it to a dedicated
subdirectory of Application Support makes backup exclusion one directory-level
setting. A move is a plaintext purge in practice, so it costs nothing extra
while no build has shipped.

## Failure modes

| Failure | Cause | Behaviour |
|---|---|---|
| Key unavailable before first unlock | Reboot, background wake | Defer open; sync waits; no purge; no data loss |
| Keystore key invalidated | Screen lock removed or changed on some Android devices, factory reset of keystore | Key loss path |
| Keychain item absent after restore | Restore to new hardware (this-device-only) | Key loss path; restored database files, if any slipped through, are purged |
| Reinstall | iOS Keychain may survive an uninstall while files do not | Present key, no file: create with existing key. Implementation may instead delete stale keys on first launch by an install marker |
| Wrong key or corrupted page | HMAC failure | Key loss path. Corruption and wrong key are not distinguished; both purge |
| Plain SQLite linked by mistake | Dependency or build error | `cipher_version` empty: open fails closed, no plaintext file is written |
| Adapter write fails at generation | Storage error | Block admission, localized retry, no database created |
| Purge interrupted | Process death | Next start finds key absent with files present, or files absent: the matrix converges |
| Disk full during resync | Low-end storage | Typed unavailable state; never a partial "fresh" claim |

### Key loss and unsynced writes

The offline intents, sync operations, placement-log drafts and conduct drafts
live inside the database. After key loss they cannot be read, so the app
cannot know whether any were unsynced. Rule 6 therefore applies as follows:

1. The state shown is **indeterminate**, not "lost" and not "none". The user
   sees that local data on this device could not be opened and that changes
   made on this device and not yet confirmed by the server may not have been
   recorded. Copy is localized and contains no learner data.
2. After resync, server truth is shown. Intents that reached NestJS were
   recorded under their `intent_id` and idempotency key and appear in the
   resynced projection. Intents that never left the device are gone and must
   be re-entered.
3. An intent that might have been sent is never re-sent from memory or a
   guess (`INV-CONC-014`). Only a server reconciliation can settle it.
4. The notice persists until the user acknowledges it. The fact that a
   key-loss purge happened (timestamp and cause enum, nothing else) may be
   kept in the adapter so the notice survives a restart.

## Backup exclusion

### iOS

- Set `NSURLIsExcludedFromBackupKey` (`URLResourceKey.isExcludedFromBackupKey`)
  to true on `brightpath.sqlite`, `brightpath.sqlite-wal` and
  `brightpath.sqlite-shm`, and on the containing directory if a dedicated one
  is used.
- Re-apply it on **every open**. SQLite deletes and recreates `-wal` and
  `-shm`, and a recreated file does not carry the attribute. Apply it to the
  directory as well so a newly created companion is covered between opens.
- Setting the attribute needs native code (a method channel or an existing
  plugin). This ADR names the requirement; the implementation picks the
  mechanism without a new unreviewed dependency.

### Android

- Keep `android:allowBackup="false"`.
- On Android 12 (API 31) and later, `allowBackup="false"` no longer stops
  device-to-device transfer. Add `android:dataExtractionRules` with
  `<cloud-backup>` and `<device-transfer>` sections that exclude the database
  directory and the secure-storage preferences file, and
  `android:fullBackupContent` with the same exclusions for API 30 and below.
- If the key's preferences file is transferred anyway, the Keystore wrapping
  key is not, so the transferred entry cannot be unwrapped. That is the key
  loss path, not a leak. The exclusion rules still apply, so that no encrypted
  learner data leaves the device.

## Low-end Android performance budget

Thresholds are versioned profile evidence (`CLAUDE.md` rule 7), recorded as a
`DEVICE_ENVELOPE` record under `INV-VERIFY-093`. This ADR names what to
measure; it does not set the numbers. Each metric is measured on the same
current, obtainable low-end Android device as the plaintext baseline, release
build, at least 10 runs, median and p95:

1. Cold-start database open: key read from the adapter (StrongBox and TEE
   separately), `PRAGMA key`, `cipher_version`, first `sqlite_master` read.
2. First interactive frame of the attendance roster after cold start.
3. Attendance mark for one class: authoring the intent through commit.
4. Sync pull: rows per second for a representative roster and timetable
   batch.
5. Database size after a representative sync, against plaintext.
6. CPU time and battery over one sync cycle.
7. Peak memory, including SQLCipher's page cache.

Proposed initial acceptance, to be confirmed or replaced by the profile: each
encrypted median within 15% of the plaintext median on the same device, and
cold-start open under 300 ms at p95 with TEE. These two numbers are proposals,
not facts.

Tuning SQLCipher settings (`cipher_memory_security`, page size, KDF) away from
defaults needs measured evidence and a note in the profile. KDF settings do not
apply to a raw key.

## Threat model limits

What this protects:

- A lost or stolen phone that is powered off or has not been unlocked since
  boot: the key is unavailable and the files are ciphertext.
- File extraction through backups, device transfer, a USB file browser, or a
  forensic copy of the app container without the keystore.
- Leaks of the database file through logs, crash attachments or support
  tooling.

What it does not protect:

- **Rooted or jailbroken device, or same-UID code.** Code running as the app
  or as root can ask the keystore for the key or read it from process memory.
  SQLCipher adds nothing there. Rooted-device detection is not part of this
  decision.
- **After-first-unlock extraction.** On iOS the key is available while the
  device is locked once it has been unlocked since boot. A forensic tool that
  can extract a phone in that state can obtain it.
- **Shared devices.** The key is per installation, not per principal. Every
  user who signs in on the device opens the same database. Isolation between
  principals remains the partitioning, fencing and wipe rules of
  `NATIVE_APP_ARCHITECTURE.md` sections 5 and 6 and the conduct-draft partition
  keys.
- **The unlocked, signed-in app.** Shoulder surfing, screenshots and a malicious
  accessibility service are out of scope.

### Shared device and logout

- **Explicit sign-out with no unsynced intents for any principal on the
  device:** cryptographic erase (see "Erasure"), then a new key at next sign-in.
  This is the strongest shared-device outcome and is cheap with SQLCipher.
- **Explicit sign-out with unsynced intents:** the existing row-level policy in
  `core/auth/auth_offline_wipe.dart` applies: cached reads are wiped, the owner's
  queue is purged only after the user confirms, other principals' fenced
  intents are kept. The database and key stay.
- **Involuntary session loss:** no erase. Unsynced work stays fenced to its
  owner (R44/R45 behaviour in `auth_offline_wipe.dart`).

## Verification evidence before enablement

The native profile may not enable a journey that writes to the offline store
until each item below is recorded against a named device, OS version, app
build and package versions. Unit tests prove logic; they are not custody
evidence (`SEC-STORE-AC-001`).

Repository tests (Flutter, run from `apps/flutter/`):

1. The database cannot be opened without the key, and opening with a wrong key
   enters the key-loss path.
2. `cipher_version` empty makes the open fail closed (simulated plain link).
3. Each row of the open-state matrix, including interrupted purge and the
   locked-before-first-unlock row that must not purge.
4. Plaintext detection purges `-wal` and `-shm` as well as the main file.
5. The key never appears in logs, Sentry extras, Drift, preferences or
   exceptions (seeded canary).
6. The key custodian has no path to the authenticated transport.
7. The key-loss notice is indeterminate and persists across restart.
8. Mutation proof for each guard: remove it, watch the test fail, restore it.

Device evidence (iOS and Android, including the low-end Android reference
device):

9. Pull the app container (debug-signed for inspection, then a release build)
   and show that the three database files have no `SQLite format 3` header and
   that `sqlite3` cannot read them.
10. iOS: the three files report `isExcludedFromBackup = true` after open, after
    a WAL checkpoint and after a restart; an encrypted device backup restored to
    a second device has no database and no key, and the app takes the key-loss
    or first-install path.
11. Android: `adb backup` and a cloud backup contain neither the database nor
    the key file; device-to-device transfer (API 31+) does not carry them.
12. Reboot, then a background sync before first unlock: the open is deferred,
    nothing is purged; after unlock the sync completes.
13. Screen-lock removal or change on Android: behaviour is the key-loss path
    with the indeterminate notice, never a crash or a plaintext fallback.
14. The obtained Keystore security level (StrongBox or TEE) on each test
    device.
15. The performance metrics above, with the plaintext baseline.

These records follow `docs/audit/VERIFICATION.md`. A debug or emulator run is
not release evidence (`apps/flutter/AGENTS.md`).

## Platform invariants touched

Existing clauses (all present in `specs/PLATFORM_INVARIANTS_SPEC.md`):

- `INV-SEC-022`: native credential-custody acceptance requires its own
  accepted threat model and ADR. This ADR is not that evidence and must not be
  cited as it.
- `INV-SEC-024`: obsolete plaintext is removed before admission and a failure
  blocks admission with a retry. The plaintext-database purge follows the same
  discipline.
- `INV-SEC-070`: the portal's closed list of native-owned secure-storage keys
  must be extended in the same change that adds the database key entry.
- `INV-CONC-014`: an intent whose outcome is unknown after key loss stays
  non-repeatable until reconciled.
- `INV-VERIFY-082`: the native release workflow stays gated on an approved
  release profile; this ADR does not loosen that gate.
- `INV-VERIFY-093`: the performance and device envelope evidence lives in an
  evidence record that enables nothing by itself.

New clause, id reserved on 2026-11-18 with `tools/workers/reserve-inv.py`
(label `native-offline-store-encryption-adr`). It is **not** landed in the
spec by this ADR. It lands with the implementation and its gate, so that it is
never recorded as `UNENFORCED` and the unenforced baseline does not grow.

> **NEW-CLAUSE `INV-SEC-072` — The native offline store MUST be encrypted at
> rest with a device-only key held by the one secure adapter, and MUST fail
> closed on a missing key or a plaintext file.**
>
> **Applies to:** `apps/flutter/lib/core/database/**` and the local store key
> custodian.
>
> **Normative:** The Drift database MUST be opened only through SQLCipher with
> a random 256-bit raw key read from the single platform-backed secure adapter
> under a this-device-only, non-backed-up accessibility class. The open MUST
> verify that SQLCipher is linked before any other statement runs. A missing,
> unreadable or non-opening key MUST lead to purge and resync with an explicit
> indeterminate notice for possibly unsynced intents, and MUST NOT try another
> key or fall back to plaintext. A plaintext database file MUST be purged before
> authentication initialization. The database files MUST be excluded from
> platform backup and device transfer. The key MUST NOT be logged, persisted
> elsewhere or released to any transport.
>
> **Falsified by:** a `NativeDatabase` opened without a key; a key derived from
> a user or device identifier; a key in preferences, Drift, a file or a build
> define; a successful open on a build where `cipher_version` is empty; a
> plaintext fallback or retry with a second key; a purge before first unlock; a
> database file without backup exclusion; key loss reported as "no data lost".
>
> **Enforced by (to add with the implementation):** a Semgrep rule in
> `.claude/semgrep/brightpath-invariants.yml` that flags `NativeDatabase` or
> `NativeDatabase.createInBackground` without the custodian's setup; Flutter
> tests 1 to 8 above; a `ci-local-gates.sh` gate that names this clause.

## Consequences

- The implementation adds a SQLCipher build to `apps/flutter`. It conflicts with
  `sqlite3_flutter_libs` (both link a `libsqlite3`), so one replaces the other.
  The exact package and version are pinned and reviewed in that change; this
  ADR adds no dependency.
- `AppDatabase.open()` gains a key custodian and the setup order above. Each
  Flutter library file stays under the 200-line cap; the custodian and the
  backup-exclusion helper go in new files.
- New Android XML resources for `dataExtractionRules` and `fullBackupContent`.
- An iOS native hook for backup exclusion.
- `RefusingIntentSealer` is not changed by this ADR. Whether an intent payload
  may then rely on SQLCipher alone, or still needs per-partition sealing like
  conduct drafts, is open (see "Unresolved").
- The native release profile stays disabled. Accepting this ADR enables no
  journey, operation or build.

## Unresolved

1. **Custody verifier topic blindness.** `verify-session-custody-claims.mjs`
   counts any Accepted ADR in this directory as custody ADR evidence. It should
   restrict the ADR prong to an allowlisted custody ADR id. Until then, the rule
   in "Relationship to native session custody" is a written control only.
2. **Intent payload sealing.** Whether offline intents may be stored under
   SQLCipher alone (replacing `RefusingIntentSealer`) or need per-partition
   sealing for shared devices. This needs a decision before attendance
   authoring is enabled.
3. **StrongBox and this-device-only on Android through the current adapter.**
   Not verified for `flutter_secure_storage` 10.x.
4. **Performance numbers.** The two proposed ceilings are unmeasured.
5. **ADR-010 status.** The session-custody ADR is Proposed on an unmerged
   branch. If it is accepted with a different adapter shape, this ADR's
   custodian moves with it; the key stays in the one adapter either way.
6. **Reinstall with surviving iOS Keychain item.** Reuse the key or delete it
   on an install marker. Either is safe; the implementation picks one and tests
   it.
