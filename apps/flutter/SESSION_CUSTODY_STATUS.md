# ADR-012 custody inventory and bounded F9 repair

This is local implementation evidence, not ADR acceptance, threat-model approval,
a native release-profile activation, or device certification. D1–D6 in ADR-012
are device-tier evidence requirements, not six source-code deliverables.

## Authority and scope

- ADR-012 remains Proposed: `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:3`.
  Acceptance requires the Accepted threat model, F1–F15 and D1–D6 (`:581–605`).
- Read with ADR-011 (`docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md:104–127`)
  and `docs/product/owner-decisions/OWNER-NATIVE-001.md:38–46,69–75`.
- `lib/core/auth/native_custody_activation.dart:28` still has an empty approved
  profile set. No ADR, backend, release profile or storage policy changed.
- Selected increment: the existing reinstall purge was never called by critical
  startup. Its verification also omitted the legacy Keychain policy. This repair
  implements a D3 prerequisite and the F9 local falsifier, not D3 device proof.
- No new product behavior was guessed. Deferred provider revocation remains an
  unresolved mechanism, explicitly pending in ADR-012 section 7.1 (`:384`).

## D1–D6: evidence existence

No retained real-device custody receipt for any D case was identified in the
tracked custody/release-evidence inventory, and no device case was run in this
session. Therefore none is established as existing acceptance evidence here.
The rows below distinguish existing code/tests from the missing device proof;
unit tests and lab test source are not device receipts.

| ID | Exists as accepted device evidence? | Existing source / exact missing evidence |
| --- | --- | --- |
| D1 | Not established; missing receipt | `test/core/auth/bp_native_provider_custody_rows_test.dart:74–87` explicitly identifies host-only evidence and missing storage inspection. Need the dumps across login, refresh, restart, background, kill and logout required by ADR-012 `:523`. |
| D2 | Not established; missing receipt | ADR-012 `:524` requires real locked-device/key-change/upgrade/crash observations. Host fail-closed logic is not that OS evidence; `docs/security/NATIVE_SESSION_CUSTODY_REVIEW.md:76–78` keeps these criteria open. |
| D3 | Not established; missing receipt | `lib/core/auth/install_marker.dart:53–71`, `lib/app_bootstrap.dart:46–53` and `test/core/auth/f9_bootstrap_reinstall_test.dart:57–96` now provide the reinstall logic and host startup regression. Real backup/restore, transfer and uninstall/reinstall evidence required by ADR-012 `:525` is still missing. |
| D4 | Not established; missing receipt | `lib/core/auth/app_secure_storage.dart:11–15` has no explicit Android security-level admission implementation; `test/core/auth/android_backup_exclusion_test.dart:109–117` records plugin defaults. Need actual StrongBox/TEE/software-only measurements under ADR-012 `:526`. |
| D5 | Not established; missing receipt | ADR-012 `:527` requires extraction on a rooted device followed by real server/provider revocation. `backend/src/auth/native-session.spec.ts:709–724` still records unavailable deferred provider revocation. No rooted-device test was run. |
| D6 | Not established; missing receipt | Host principal isolation tests exist at `test/core/offline/custody/f7_stale_generation_test.dart:22–53`; they are not the real shared-phone/O10 recovery run required by ADR-012 `:528`. |

## F1–F15: what passes today

PASS below means the named local CI claim was exercised in this session, not
platform custody. PARTIAL means passing tests prove only a subset (some existing
passing tests deliberately assert a known non-conformance). NOT RUN is never
counted as PASS. Paths without a repository prefix are relative to apps/flutter.

| ID | Current result | File:line evidence and limitations |
| --- | --- | --- |
| F1 | PASS | `scripts/session-custody-store-scan.test.mjs` now passes 18/18. The stale `refresh_only_session.dart` known-authority entry was removed: the migration writer now routes through `NativeSessionEntryWriter` in `secure_supabase_local_storage.dart` (ADR-012 4.2), so the real repo has one approved writer and no known authority non-conformances. A new test proves the scan still fails when a second credential store appears. |
| F2 | PARTIAL | `test/core/auth/adr_012_f2_f4_custody_gate_test.dart:174–327` now also covers cold-start invisibility of a stored refresh-only entry and the auto-refresh-off guarantee that no SDK background refresh can fire. It still fakes SDK callbacks and does not establish the full pinned-SDK idle/expiry/cold-start event matrix in ADR-012 `:504`. |
| F3 | PARTIAL; existing CI cases pass | `test/core/auth/adr_012_f3_cross_isolate_single_flight_test.dart:64–155,159–220` and `test/core/auth/adr_012_f3_engine_shutdown_retirement_test.dart:110–186` run real isolate cases. The unresponsive/dead-port cases deliberately defer refresh; they are not proof of every proposed takeover path in ADR-012 section 4.4. No lock-removal mutation was run in this session. |
| F4 | PASS (local kill-switch logic) | `test/core/auth/adr_012_f2_f4_custody_gate_test.dart:53–157` exercises release/no-profile ceremony refusal and no persistence; production bootstrap uses `lib/core/auth/native_session_bootstrap.dart:26–41`. |
| F5 | PARTIAL | Matrix tests pass, but `test/core/offline/custody/f5_replay_rules_test.dart:187–226` proves same-principal sync replay still lacks the required generation binding. Existing comments claiming no generation anywhere are stale: `lib/core/auth/native_session_authority.dart:19–21` now has entry generation fencing, which does not fix the sync binding. |
| F6 | PASS (local outage logic) | `test/core/offline/custody/f6_outage_never_signs_out_test.dart:21–71,74–95` proves 503/timeout/malformed refresh preserve credentials, fence and queue through the real interceptor. |
| F7 | PARTIAL | `test/core/offline/custody/f7_stale_generation_test.dart:22–71` passes cross-principal fencing but explicitly demonstrates earlier intents dispatch after same-principal re-login. WorkManager/push/deep-link generation coverage is not complete. |
| F8 | PARTIAL | `test/core/auth/f8_logout_purge_test.dart:192–386` covers counts, confirmation, tombstones, indeterminate results and acknowledgement-only removal. `test/core/auth/f8_auth_notifier_sign_out_test.dart:162–174` still identifies three screens using bare signOut without the discard prompt. |
| F9 | PASS after this repair (host falsifier) | `test/core/auth/f9_reinstall_purge_test.dart:59–147` and `test/core/auth/f9_bootstrap_reinstall_test.dart:57–96` pass; startup purges before migration/SDK admission, checks both policies, and failed purge never admits Auth or writes the marker. Real reinstall evidence remains D3. |
| F10 | NOT RUN; incomplete provider path | Backend tests are outside this bounded Flutter increment's verification. `backend/src/auth/native-session.spec.ts:709–724` explicitly returns provider revocation PENDING for the disabled deferred adapter. Flutter HTTP/capability tests are not backend effect-time/provider revocation evidence. |
| F11 | PARTIAL | `test/core/offline/custody/f11_offline_cold_start_test.dart:59–151` proves file reopen/partition reads using a supplied partition. `:135–151` explicitly does not prove production partition hydration when the session is unreadable. |
| F12 | PARTIAL | `test/core/offline/custody/f12_offline_72h_test.dart:36–82` passes outage/reconnect logic; `:85–98` proves capture still continues beyond eight days and after clock rollback. Lease/O10 enforcement is not proved. |
| F13 | PASS (manifest/resources only) | `test/core/auth/android_backup_exclusion_test.dart:65–106` passes manifest and both backup-resource exclusion checks. `:109–117` is a separate hardware-policy gap, not hardware evidence. |
| F14 | PASS | `scripts/verify-session-custody-claims.test.mjs` passes all 11 tests, including rejection of Proposed ADRs and Accepted ADRs without the marker. |
| F15 | PARTIAL | `test/core/offline/custody/f15_rejected_sync_visible_test.dart:44–100` passes retained typed outcomes and isolated rendering, but `:103–113` identifies the missing mounted view. `test/core/offline/custody/f15_legacy_queue_test.dart:61–84` proves legacy rejection is not labelled as an access conflict. |

## Execution and retained raw output

Generation succeeded, in canonical dependency order, before Flutter consumers:

    (cd packages/dart-sdk && dart run build_runner build) && (cd apps/flutter && dart run build_runner build)

Generated ignored sources were never hand-edited. No tracked generated output
changed. Test parallelism was capped at three.

Commands from apps/flutter (all Flutter commands used the analytics override):

    FLUTTER_SUPPRESS_ANALYTICS=true flutter test --concurrency=3 --reporter=expanded
    FLUTTER_SUPPRESS_ANALYTICS=true flutter analyze
    FLUTTER_SUPPRESS_ANALYTICS=true flutter analyze lib/app_bootstrap.dart lib/core/auth/install_marker.dart test/core/auth/f9_reinstall_purge_test.dart test/core/auth/f9_bootstrap_reinstall_test.dart
    FLUTTER_SUPPRESS_ANALYTICS=true flutter test --concurrency=3 --reporter=expanded test/core/auth/f9_reinstall_purge_test.dart test/core/auth/f9_bootstrap_reinstall_test.dart

Raw outputs retained (ignored, not committed):

- `.proof/flutter-test.log`: `04:01 +4392: All tests passed!` (exit 0).
- `.proof/flutter-analyze.log`: `315 issues found. (ran in 5.5s)` (exit 1).
  All diagnostic paths are unchanged by this repair; changed-path diagnostic
  count is zero. The full analyze gate is NOT passing. No unrelated cleanup,
  suppression, floor reduction or baseline adjustment was made.
- `.proof/flutter-analyze-changed.log`: `No issues found! (ran in 2.4s)`.
- `.proof/f9-restored.log`: `00:04 +9: All tests passed!`.
- `.proof/f9-legacy-guard-mutation.log`: expected failure when the legacy-only
  refusal guard is disabled: `Expected: throws <Instance of 'ReinstallPurgeIncomplete'>`
  followed by `Which: emitted <true>` (Flutter exit 1). The guard was restored,
  then the nine-test F9 suite passed again. No assertion was removed.
- `.proof/node-store-scan.log`: Node F1 suite, 16 pass / 1 fail, exact assertion
  mismatch `actual: []` versus the historical `persist_key_writer` expectation.
- `.proof/node-verifier.log`: Node F14 suite, 11 pass / 0 fail.
- `.proof/node-custody.log`: earlier combined Node attempt timed out at 180 s;
  this is NOT a passing run. The store scan was rerun to completion separately.

Root Node commands:

    node --test --test-concurrency=3 scripts/session-custody-store-scan.test.mjs
    node --test scripts/verify-session-custody-claims.test.mjs

The restored source matches the source exercised by the full Flutter run.
The full analyze and F1 failures prevent a whole-custody completion claim.
No canonical backend, emulator, signed artifact, device lab or production check
was performed. The next owner-controlled/other-scope work remains the missing
proofs above, the provider revocation mechanism, and actual device evidence;
none is silently enabled by the F9 repair.
