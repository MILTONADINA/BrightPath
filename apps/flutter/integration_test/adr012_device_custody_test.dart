// integration_test/adr012_device_custody_test.dart
//
// ADR-012 device tier, D1 / D2 / D3 / D4 / D5 / D6, as phases of ONE app on ONE
// device. Each phase is a separate process launch; the host runs the OS-level
// steps between phases (force-stop, PIN change, uninstall, root pull, logcat
// scan). See docs/evidence/native/adr-012-real-device-runbook.md.
//
// Run one phase (repository-root-relative paths, from apps/flutter):
//   flutter test integration_test/adr012_device_custody_test.dart -d <device> \
//     --dart-define=BP_ADR012_PHASE=<phase> \
//     --dart-define=SUPABASE_URL="$BP_STAGING_ORIGIN" \
//     --dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key \
//     --dart-define=API_BASE_URL="$BP_STAGING_ORIGIN/api/v1"
//
// BP_STAGING_ORIGIN is the local staging origin (scheme://host:port); the
// host runners require it and name no default host.
// The defines keep every configured origin on the local staging name; the
// provider and backend are in-process fakes, so no request leaves the device.
// Synthetic tokens only. This is not release evidence on its own: the
// release profile stays disabled and no custody profile is approved.

import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/api/auth_session_clear.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/auth_actions.dart';
import 'package:brightpath/core/auth/auth_sign_out.dart';
import 'package:brightpath/core/auth/install_marker.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_key_hardware.dart';
import 'package:brightpath/core/auth/native_logout.dart';
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_bootstrap.dart';
import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/native_session_sdk_bridge.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/revocation_tombstone.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/auth/unsynced_intent_count.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/local_store_key.dart'
    show localStoreKeyEntryName;
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:crypto/crypto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:path_provider/path_provider.dart';

import 'helpers/adr012_device_support.dart';

const phase = String.fromEnvironment('BP_ADR012_PHASE');
const tenant = 'tenant-device-1';
const school = 'school-device-1';
const teacherA = 'teacher-a';
const teacherB = 'teacher-b';
const sessionIdA = '0a0a0a0a-1111-4111-8111-aaaaaaaaaaaa';
const sessionIdB = '0b0b0b0b-2222-4222-8222-bbbbbbbbbbbb';

final persistKey = nativeSessionPersistKey();

Future<bool> reinstallPurge() => purgeSecureStorageOnReinstall(
      storage: appSecureStorage,
      marker: SandboxInstallMarker(getApplicationSupportDirectory),
    );

Future<String?> entry() => appSecureStorage.read(key: persistKey);

/// A queued chat message: a typed replay, so custody alone decides dispatch.
SyncOperation message(String id, String owner) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'conversation-$id',
      tenantId: tenant,
      userId: owner,
      organizationId: school,
      data: <String, dynamic>{
        'conversationId': 'conversation-$id',
        'content': 'device tier fixture',
        'clientMessageId': id,
        'contentType': 'text',
      },
    );

Future<int> drain(SyncQueueManager queue, RecordingApi api, String? user) =>
    runQueueFlush(
      api: api,
      queue: queue,
      currentUserId: () => user,
      currentTenantId: () => user == null ? null : tenant,
      currentGeneration: () => persistedSessionGeneration(appSecureStorage),
    );

/// The production Drift queue (driftSyncQueue) on the real encrypted store,
/// with one difference: the V1 boundary admits no operation, so a device
/// profile admitting the chat-message send stands in for an approved
/// profile, as integration_test/native_offline_boundary_test.dart does.
Future<(AppDatabase, SyncQueueManager)> openQueue() async {
  final db = await AppDatabase.open();
  final queue = SyncQueueManager(
    persistence: SyncQueueDriftStore(
      database: db,
      mayReplay: (id) => id == NativeCatalogueOperation.messageSend,
    ),
    lock: SyncQueueLock(database: db),
    currentGeneration: () => persistedSessionGeneration(appSecureStorage),
  );
  await queue.init();
  return (db, queue);
}

Future<LogoutResult> logout(SyncQueueManager queue, String user, String sid) =>
    NativeLogout(
      storage: appSecureStorage,
      port: const UnbuiltNativeLogoutPort(),
      tombstones: RevocationTombstoneStore(sessionCustodyDirectory),
      clock: DateTime.now,
    ).run(
      userId: user,
      tenantId: tenant,
      sessionId: sid,
      loadIntents: () async => queue.all,
      confirmDiscard: null,
      beforeRevocation: () async {},
      providerSignOut: () async {},
      wipeLocal: ({required bool purgeOwnerQueue}) async {
        if (purgeOwnerQueue) {
          await queue.purgeOwner(userId: user, tenantId: tenant);
        }
      },
    );

List<String> tokensOf(SyntheticTokens t, String who, int upTo) => [
      for (var n = 1; n <= upTo; n++) ...[t.access(who, n), t.refresh(who, n)],
    ];

/// BrightPath custody must be clean in every phase. [strictD1] adds the D1
/// rule that no JWT-shaped string of any origin (a bundled SDK included) may
/// be at rest outside the one entry.
void expectClean(CustodyScan scan, {bool strictD1 = false}) {
  expect(scan.violations, isEmpty, reason: scan.violations.join('; '));
  if (strictD1) {
    expect(scan.thirdParty, isEmpty, reason: scan.thirdParty.join('; '));
  }
}

/// D1 + D3 seed: fresh install, sign-in, refresh, background drain.
Future<void> d1Login() async {
  final purged = await reinstallPurge();
  final t = SyntheticTokens();
  final provider = FakeProvider({
    t.refresh('a', 1): (t.access('a', 2), t.refresh('a', 2)),
  });
  final auth = deviceAuthority(provider);
  await deviceSignIn(
    auth,
    userId: teacherA,
    tenantId: tenant,
    access: t.access('a', 1),
    refresh: t.refresh('a', 1),
  );
  final generation = sessionGeneration(await entry());
  expect(generation, isNotNull);
  expect(
    persistedSessionMap(await entry())!['access_token'],
    refreshOnlyAccessPlaceholder,
  );
  expect(await auth.refresh(), t.access('a', 2));
  expect(persistedRefreshToken(await entry()), t.refresh('a', 2));
  expect(sessionGeneration(await entry()), generation);
  final (db, queue) = await openQueue();
  // Online drain under the same generation after the refresh (the WorkManager
  // drain function), then one more capture while offline: it stays queued in
  // the encrypted Drift file (a failed attempt backs off, it is never dropped).
  await queue.enqueue(message('d1', teacherA));
  final online = RecordingApi();
  expect(await drain(queue, online, teacherA), 1);
  expect(online.posts, isNotEmpty);
  await queue.enqueue(message('d1-offline', teacherA));
  expect(await drain(queue, RecordingApi(offline: true), teacherA), 0);
  final waiting = queue.all.where(
    (o) => o.userId == teacherA && o.status != SyncStatus.committed,
  );
  expect(waiting, hasLength(1));
  await db.close();
  final scan = await scanCustody(
    persistKey: persistKey,
    liveRefresh: t.refresh('a', 2),
    allTokens: tokensOf(t, 'a', 2),
  );
  await savePhaseState({'nonce': t.nonce, 'generation': generation});
  phaseLine(
      'd1-login',
      'reinstall_purge=$purged provider_calls=${provider.calls} '
          'posts=${online.posts.length} ${scan.summary} keys=${scan.secureKeys}');
  phaseLine(phase, 'third_party_hits=${scan.thirdParty}');
  expectClean(scan, strictD1: true);
}

/// D1 after a process kill: cold restart, background-path refresh.
Future<void> d1Restart() async {
  final purged = await reinstallPurge();
  expect(purged, isFalse, reason: 'a restart must not look like a reinstall');
  final state = await loadPhaseState();
  final t = SyntheticTokens.fromNonce(state['nonce']! as String);
  expect(persistedRefreshToken(await entry()), t.refresh('a', 2));
  expect(sessionGeneration(await entry()), state['generation']);
  final provider = FakeProvider({
    t.refresh('a', 2): (t.access('a', 3), t.refresh('a', 3)),
  });
  final auth = deviceAuthority(provider);
  expect(await auth.accessTokenForTransport(), t.access('a', 3));
  expect(persistedRefreshToken(await entry()), t.refresh('a', 3));
  expect(sessionGeneration(await entry()), state['generation']);
  final scan = await scanCustody(
    persistKey: persistKey,
    liveRefresh: t.refresh('a', 3),
    allTokens: tokensOf(t, 'a', 3),
  );
  phaseLine('d1-restart', 'provider_calls=${provider.calls} ${scan.summary}');
  phaseLine(phase, 'third_party_hits=${scan.thirdParty}');
  expectClean(scan, strictD1: true);
}

/// D1 explicit logout, offline (no revocation endpoint is built).
Future<void> d1Logout() async {
  final state = await loadPhaseState();
  final t = SyntheticTokens.fromNonce(state['nonce']! as String);
  final (db, queue) = await openQueue();
  final result = await logout(queue, teacherA, sessionIdA);
  await db.close();
  expect(result.status, LogoutStatus.revocationPending);
  expect(result.tombstoneRecorded, isTrue);
  expect(await entry(), isNull);
  final keys = (await appSecureStorage.readAll()).keys;
  expect(keys.where((k) => k.startsWith('auth_identity_')), isEmpty);
  expect(keys, isNot(contains(syncUserIdKey)));
  final scan = await scanCustody(
    persistKey: persistKey,
    liveRefresh: null,
    allTokens: tokensOf(t, 'a', 3),
  );
  phaseLine(
      'd1-logout',
      'status=${result.status.name} '
          'tombstone=${result.tombstoneRecorded} ${scan.summary} '
          'remaining_keys=${scan.secureKeys}');
  phaseLine(phase, 'third_party_hits=${scan.thirdParty}');
  expectClean(scan, strictD1: true);
}

/// D2: the provider rotates, then the process dies before the persist.
Future<void> d2RotateKill() async {
  await reinstallPurge();
  final t = SyntheticTokens();
  final provider = FakeProvider(
    {t.refresh('k', 1): (t.access('k', 2), t.refresh('k', 2))},
    beforeReply: (_) async {
      if (Platform.isIOS) return iosHostKillWindow();
      phaseLine('d2-rotate-kill', 'provider rotated; SIGKILL before persist');
      Process.killPid(pid, ProcessSignal.sigkill);
      await Future<void>.delayed(const Duration(seconds: 30));
    },
  );
  final auth = deviceAuthority(provider);
  await deviceSignIn(
    auth,
    userId: teacherA,
    tenantId: tenant,
    access: t.access('k', 1),
    refresh: t.refresh('k', 1),
  );
  final (db, queue) = await openQueue();
  await queue.enqueue(message('d2', teacherA));
  await db.close();
  await savePhaseState({
    'nonce': t.nonce,
    'generation': sessionGeneration(await entry()),
  });
  await auth.refresh();
  fail('process survived the self-kill');
}

/// D2 after the kill: no plaintext, no crash loop, queue intact, the spent
/// token is rejected explicitly, the credential is cleared, work is retained.
Future<void> d2AfterKill() async {
  expect(await reinstallPurge(), isFalse);
  final state = await loadPhaseState();
  final t = SyntheticTokens.fromNonce(state['nonce']! as String);
  expect(persistedRefreshToken(await entry()), t.refresh('k', 1));
  expect(sessionGeneration(await entry()), state['generation']);
  final before = await scanCustody(
    persistKey: persistKey,
    liveRefresh: t.refresh('k', 1),
    allTokens: tokensOf(t, 'k', 2),
  );
  expectClean(before);
  final (db, queue) = await openQueue();
  expect(queue.pending.where((o) => o.userId == teacherA), hasLength(1));
  // The provider already spent k1: reuse is an explicit rejection.
  final auth = deviceAuthority(FakeProvider({}));
  expect(await auth.accessTokenForTransport(), isNull);
  await clearLocalAuthSession(appSecureStorage, authority: auth);
  expect(await entry(), isNull);
  expect(queue.all.where((o) => o.userId == teacherA), hasLength(1));
  // Same principal signs in again (new generation). O10 is not built in the
  // Drift sync queue, so the earlier work must not be sent.
  final t2 = SyntheticTokens();
  await deviceSignIn(
    deviceAuthority(FakeProvider({})),
    userId: teacherA,
    tenantId: tenant,
    access: t2.access('k', 9),
    refresh: t2.refresh('k', 9),
  );
  final api = RecordingApi();
  final sent = await drain(queue, api, teacherA);
  final retained = queue.all.where((o) => o.userId == teacherA).toList();
  await db.close();
  // The re-sign-in is the session the lock-change phases must keep intact.
  await savePhaseState({
    'nonce': t.nonce,
    'nonce2': t2.nonce,
    'generation': sessionGeneration(await entry()),
  });
  phaseLine(
      'd2-after-kill',
      '${before.summary} sent=$sent posts=${api.posts.length} '
          'retained=${retained.length} quarantined=${queue.quarantinedCount} '
          'o10_delivered=${api.posts.isNotEmpty}');
  expect(api.posts, isEmpty);
  expect(retained, hasLength(1));
}

/// D2 key events (PIN set or removed by the host): custody still readable or
/// fail-closed; never plaintext; queue intact.
Future<void> d2Verify() async {
  expect(await reinstallPurge(), isFalse);
  final state = await loadPhaseState();
  final t = SyntheticTokens.fromNonce(state['nonce']! as String);
  final second = state['nonce2'] as String?;
  final live = persistedRefreshToken(await entry());
  final (db, queue) = await openQueue();
  final count = queue.all.length;
  await db.close();
  final scan = await scanCustody(
    persistKey: persistKey,
    liveRefresh: live,
    allTokens: [
      ...tokensOf(t, 'a', 3),
      ...tokensOf(t, 'k', 2),
      if (second != null)
        ...tokensOf(SyntheticTokens.fromNonce(second), 'k', 9),
    ],
  );
  phaseLine(
      'd2-verify',
      'entry_readable=${live != null} '
          'generation_kept=${sessionGeneration(await entry()) == state['generation']} '
          'queue_rows=$count db_opened=true ${scan.summary}');
  expectClean(scan);
}

/// D3 after uninstall + reinstall: nothing travels.
///
/// Android: uninstall removes the Keystore entries, so no secure-storage key
/// may exist before the purge. iOS (ADR-012 T5: Keychain items can survive an
/// uninstall) is decided on the state AFTER the reinstall purge, see
/// [d3AfterReinstallIos].
Future<void> d3AfterReinstall() async {
  if (Platform.isIOS) return d3AfterReinstallIos();
  final leftover = (await appSecureStorage.readAll()).keys.toList();
  final dbFile = File('${(await getApplicationDocumentsDirectory()).path}'
      '/brightpath.sqlite');
  final dbSurvived = await dbFile.exists();
  final stateSurvived = (await loadPhaseState()).isNotEmpty;
  final purged = await reinstallPurge();
  final (db, queue) = await openQueue();
  final rows = queue.all.length;
  await db.close();
  phaseLine(
      'd3-after-reinstall',
      'leftover_secure_keys=${leftover.length} '
          'db_survived=$dbSurvived phase_state_survived=$stateSurvived '
          'reinstall_purge=$purged entry=${await entry() != null} queue_rows=$rows');
  expect(leftover, isEmpty);
  expect(dbSurvived, isFalse);
  expect(purged, isTrue);
  expect(await entry(), isNull);
  expect(rows, 0);
}

/// D3 on iOS. The Keychain items that survived the uninstall are recorded
/// (count and key names, never values; T5 itself), then the D3 row is
/// asserted on the post-purge state: the purge ran; no entry of either
/// accessibility is left; the session entry is gone and the background path
/// has no session; the old database key is gone and the new install's key is
/// a different one, so nothing the new install holds opens old data; no queue
/// row of the old install is visible; a sign-in starts a new generation.
Future<void> d3AfterReinstallIos() async {
  final survivors = await appSecureStorage.readAll();
  final legacySurvivors =
      await appSecureStorage.readAll(iOptions: legacyWhenUnlockedIOSOptions);
  final dbFile = File('${(await getApplicationDocumentsDirectory()).path}'
      '/brightpath.sqlite');
  final dbSurvived = await dbFile.exists();
  final stateSurvived = (await loadPhaseState()).isNotEmpty;
  final purged = await reinstallPurge();
  final afterPurge = await appSecureStorage.readAll();
  final afterPurgeLegacy =
      await appSecureStorage.readAll(iOptions: legacyWhenUnlockedIOSOptions);
  final sessionAfterPurge = await entry();
  final provider = FakeProvider({});
  final auth = deviceAuthority(provider);
  final transport = await auth.accessTokenForTransport();
  final (db, queue) = await openQueue();
  final rows = queue.all.length;
  await db.close();
  final oldKey = survivors[localStoreKeyEntryName];
  final newKey = await appSecureStorage.read(key: localStoreKeyEntryName);
  final oldKeyUsable = oldKey != null && oldKey == newKey;
  final t = SyntheticTokens();
  await deviceSignIn(
    auth,
    userId: teacherA,
    tenantId: tenant,
    access: t.access('r', 1),
    refresh: t.refresh('r', 1),
  );
  final oldGeneration = sessionGeneration(survivors[persistKey]);
  final newGeneration = sessionGeneration(await entry());
  phaseLine(
      'd3-after-reinstall',
      'leftover_secure_keys=${survivors.length} '
          'leftover_legacy_keys=${legacySurvivors.length} '
          'db_survived=$dbSurvived phase_state_survived=$stateSurvived '
          'reinstall_purge=$purged after_purge_keys=${afterPurge.length} '
          'after_purge_legacy_keys=${afterPurgeLegacy.length} '
          'entry=${sessionAfterPurge != null} '
          'transport_session=${transport != null} '
          'provider_calls=${provider.calls} queue_rows=$rows '
          'old_db_key_survived=${oldKey != null} new_db_key=${newKey != null} '
          'old_db_key_usable=$oldKeyUsable '
          'old_generation_survived=${oldGeneration != null} '
          'new_generation_differs=${newGeneration != oldGeneration}');
  phaseLine(phase, 'survivor_keys=${survivors.keys.toList()..sort()}');
  await clearLocalAuthSession(appSecureStorage, authority: auth);
  final remaining = (await appSecureStorage.readAll()).keys.toList()..sort();
  phaseLine(phase, 'after_sign_out_keys=$remaining');
  expect(purged, isTrue);
  expect(afterPurge, isEmpty);
  expect(afterPurgeLegacy, isEmpty);
  expect(sessionAfterPurge, isNull);
  expect(transport, isNull);
  expect(provider.calls, 0);
  expect(dbSurvived, isFalse);
  expect(rows, 0);
  expect(newKey, isNotNull);
  expect(oldKeyUsable, isFalse);
  expect(newGeneration, isNotNull);
  expect(newGeneration, isNot(oldGeneration));
}

/// D5 (extraction leg only): code running as the app UID reads the refresh
/// token in plaintext. Prints a hash prefix, never the token.
Future<void> d5Extract() async {
  final state = await loadPhaseState();
  final t = SyntheticTokens.fromNonce(state['nonce']! as String);
  final extracted = persistedRefreshToken(await entry());
  String h(String? v) => v == null
      ? 'none'
      : sha256.convert(utf8.encode(v)).toString().substring(0, 12);
  phaseLine(
      'd5-extract',
      'same_uid_read=${extracted != null} '
          'sha256_12=${h(extracted)} expected_sha256_12=${h(t.refresh('a', 2))}');
  expect(extracted, t.refresh('a', 2));
}

/// D6 step 1: A captures offline, logs out offline without discarding.
Future<void> d6AOffline() async {
  await reinstallPurge();
  final t = SyntheticTokens();
  await deviceSignIn(
    deviceAuthority(FakeProvider({})),
    userId: teacherA,
    tenantId: tenant,
    access: t.access('a', 1),
    refresh: t.refresh('a', 1),
  );
  final (db, queue) = await openQueue();
  await queue.enqueue(message('d6a', teacherA));
  expect(await drain(queue, RecordingApi(offline: true), teacherA), 0);
  final result = await logout(queue, teacherA, sessionIdA);
  final kept = queue.all.where((o) => o.userId == teacherA).length;
  await db.close();
  await savePhaseState({'nonce': t.nonce});
  phaseLine(
      'd6-a-offline',
      'logout=${result.status.name} '
          'unsynced=${result.unsynced.total} discarded=${result.discardedUnsynced} '
          'a_rows_kept=$kept');
  expect(result.discardedUnsynced, isFalse);
  expect(kept, 1);
}

/// D6 step 2: B signs in on the same phone and syncs online.
Future<void> d6BSignIn() async {
  expect(await reinstallPurge(), isFalse);
  final state = await loadPhaseState();
  final ta = SyntheticTokens.fromNonce(state['nonce']! as String);
  final tb = SyntheticTokens();
  await deviceSignIn(
    deviceAuthority(FakeProvider({})),
    userId: teacherB,
    tenantId: tenant,
    access: tb.access('b', 1),
    refresh: tb.refresh('b', 1),
  );
  final (db, queue) = await openQueue();
  final bView =
      UnsyncedIntentCount.of(queue.all, userId: teacherB, tenantId: tenant);
  final api = RecordingApi();
  final sentForeign = await drain(queue, api, teacherB);
  await queue.enqueue(message('d6b', teacherB));
  final sentOwn = await drain(queue, api, teacherB);
  final aRows = queue.all.where((o) => o.userId == teacherA).toList();
  final logoutB = await logout(queue, teacherB, sessionIdB);
  await db.close();
  final scan = await scanCustody(
    persistKey: persistKey,
    liveRefresh: null,
    allTokens: [...tokensOf(ta, 'a', 1), ...tokensOf(tb, 'b', 1)],
  );
  phaseLine(
      'd6-b-signin',
      'b_sees_unsynced=${bView.total} '
          'sent_before_own=$sentForeign sent_own=$sentOwn posts=${api.posts.length} '
          'a_rows_kept=${aRows.length} b_logout=${logoutB.status.name} '
          '${scan.summary}');
  expect(bView.total, 0);
  expect(sentForeign, 0);
  expect(sentOwn, 1);
  expect(api.posts, hasLength(1));
  expect(aRows, hasLength(1));
  expectClean(scan);
}

/// D6 step 3: A signs in again with the same scope (new generation).
Future<void> d6AAgain() async {
  expect(await reinstallPurge(), isFalse);
  final t = SyntheticTokens();
  await deviceSignIn(
    deviceAuthority(FakeProvider({})),
    userId: teacherA,
    tenantId: tenant,
    access: t.access('a', 7),
    refresh: t.refresh('a', 7),
  );
  final (db, queue) = await openQueue();
  final api = RecordingApi();
  final sent = await drain(queue, api, teacherA);
  final aRows = queue.all.where((o) => o.userId == teacherA).toList();
  await db.close();
  phaseLine(
      'd6-a-again',
      'sent=$sent posts=${api.posts.length} '
          'a_rows_kept=${aRows.length} quarantined=${queue.quarantinedCount} '
          'o10_delivered=${api.posts.isNotEmpty}');
  expect(aRows, hasLength(1), reason: 'A\'s work must never be deleted');
}

/// Host-read device facts for the D4 line (adb getprop / pm list features).
const hostSdk = String.fromEnvironment('BP_ADR012_SDK', defaultValue: '?');
const hostStrongbox = String.fromEnvironment(
  'BP_ADR012_STRONGBOX',
  defaultValue: '?',
);

/// D4 (ADR-012 section 3, owner decision O4): the REAL platform probe reads
/// KeyInfo of the flutter_secure_storage Keystore key, then a synthetic
/// sign-in runs through the real admission and bridge. Passes only when the
/// persistence outcome agrees with the rule for whatever level the device
/// reports: hardware-backed -> the session persists; software or unknown ->
/// refused with keyHardwareNotAdmitted, nothing persisted, also when the
/// awaited admission is bypassed and the bridge is driven directly.
Future<void> d4KeyHardware() async {
  expect(await reinstallPurge(), isTrue, reason: 'd4 starts fresh');
  final t = SyntheticTokens();
  final auth = NativeSessionAuthority(
    appSecureStorage,
    activation: NativeCustodyActivation.enabledForTesting,
    authClient: () => null,
    keyHardware: PlatformKeyHardwareProbe(),
  );
  final level = await auth.sdkBridge.keyHardwareLevel();
  // The bootstrap decision (app_bootstrap.dart initCritical): the SDK options
  // built for the boot-time level report their store to the sign-in admission.
  nativeAuthClientOptions(
    activation: NativeCustodyActivation.enabledForTesting,
    keyHardware: await bootKeyHardwareLevel(
      NativeCustodyActivation.enabledForTesting,
      auth.sdkBridge.keyHardwareLevel,
    ),
    secureAdapter: auth.localStorage(),
    reportStore: auth.sdkBridge.sdkStartedOnSecureStore,
  );
  final session = jsonEncode(
    syntheticSession(teacherA, t.access('a', 1), t.refresh('a', 1)).toJson(),
  );
  NativeSignInRefusal? refusal;
  try {
    await gatedPrimaryAuthentication(
      auth,
      () => auth.localStorage().persistSession(session),
    );
  } on NativeSignInUnavailable catch (e) {
    refusal = e.reason;
  }
  if (refusal != null) {
    auth.sdkBridge.beginSignIn();
    await auth.sdkBridge.persistFromSdk(session);
  }
  final persisted = persistedRefreshToken(await entry()) == t.refresh('a', 1);
  final anyEntry = await entry() != null;
  phaseLine(
      'd4',
      'security_level=${level.wire} sdk=$hostSdk '
          'strongbox_feature=$hostStrongbox persisted_refresh=$persisted '
          'proxy_key=false refusal=${refusal?.name ?? 'none'}');
  expect(persisted, level.admitsPersistence);
  expect(anyEntry, level.admitsPersistence);
  expect(
    refusal,
    level.admitsPersistence
        ? isNull
        : NativeSignInRefusal.keyHardwareNotAdmitted,
  );
  if (persisted) await auth.clear();
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  final phases = <String, Future<void> Function()>{
    'd1-login': d1Login,
    'd1-restart': d1Restart,
    'd1-logout': d1Logout,
    'd2-rotate-kill': d2RotateKill,
    'd2-after-kill': d2AfterKill,
    'd2-verify': d2Verify,
    'd3-after-reinstall': d3AfterReinstall,
    'd4': d4KeyHardware,
    'd5-extract': d5Extract,
    'd6-a-offline': d6AOffline,
    'd6-b-signin': d6BSignIn,
    'd6-a-again': d6AAgain,
  };
  test(
    'ADR-012 device tier phase "$phase"',
    () async {
      final run = phases[phase];
      if (run == null) fail('unknown BP_ADR012_PHASE "$phase"');
      await run();
      expect(
        NativeSessionAuthority.instance.activationEnabled,
        isFalse,
        reason: 'the build itself must stay kill-switched',
      );
    },
    timeout: const Timeout(Duration(minutes: 3)),
  );
}
