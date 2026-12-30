// ADR-012 F7 — typed intents drain on the four background entry points (owner
// decision 2026-11-30 20:05 CST: WIRE). The startup drain, the WorkManager job,
// push receipt and a deep link drain the typed intent store through the same
// dispatcher the foreground drain uses, behind the same fences:
//
//   - the session must be the CURRENT generation for the signed-in principal
//     (fenceIntentGenerations quarantines a stale row to CHANGED_AUTHORITY);
//   - signed out, or another principal signed in, drains nothing and leaves
//     every row untouched (the partition predicate reads only that principal);
//   - a replay of a committed intent does not send it again (same intent id).
//
// Each entry point runs as production wires it, on the same database and
// custody entry. Only the release gate and the sealer are test doubles, as an
// approved profile supplies them in production (none is approved today, so
// production drains nothing; see intentReleaseGateProvider).

import 'dart:io';

import 'package:brightpath/app_bootstrap.dart' show bootstrapStartupSyncService;
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/notifications/notification_router.dart';
import 'package:brightpath/core/notifications/push_background_handler.dart';
import 'package:brightpath/core/notifications/push_event_feed_wake.dart';
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/intent/intent_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_session_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_test/flutter_test.dart';

import '../intent/intent_test_support.dart';
import 'custody_stack.dart';

const _genA = 'gen-A';
const _genB = 'gen-B';

typedef _Entry = Future<void> Function(CustodyStack stack, File file);

/// A stack on a file-backed database (the WorkManager task opens and closes
/// its own connection to the same bytes), holding one typed intent captured
/// under [_genA]; with [relogin] the same principal signs in again ([_genB]).
Future<({CustodyStack stack, File file, OperationIntent intent})> _stackWith({
  required bool relogin,
}) async {
  final file = tempDbFile();
  final db = fileDb(file);
  addTearDown(db.close);
  final stack = CustodyStack(storage: storageUnder(_genA), db: db);
  final intent = await stack.capture();
  expect(intent.captureGeneration, _genA);
  if (relogin) await stack.reLogin(_genB);
  return (stack: stack, file: file, intent: intent);
}

/// The real sign-in fence writes (user, tenant, school), so the in-process
/// mirror and secure storage agree the way hydration leaves them.
Future<void> _signIn(CustodyStack stack, {String user = 'teacher-a'}) async {
  await writeSyncSessionUserFence(stack.storage, user);
  await writeSyncSessionTenantFence(stack.storage, 'tenant-1');
  await writeSyncSessionOrganizationFence(stack.storage, 'school-1');
}

/// Signed out: the fence and the custody entry are both gone.
Future<void> _signOut(CustodyStack stack) async {
  await clearSyncSessionFence(stack.storage);
  await stack.storage.delete(key: nativeSessionPersistKey());
}

ApiClient _recordedApi(CustodyStack stack) =>
    ApiClient(storage: stack.storage)..dio.httpClientAdapter = stack.backend;

/// The production factory, with the test release gate and sealer.
IntentDispatcher _sessionDispatcher(CustodyStack stack) =>
    sessionIntentDispatcher(
      database: stack.db,
      dio: stack.dio,
      partition: sessionFencePartition,
      generation: () => persistedSessionGeneration(stack.storage),
      gate: gateAll,
      sealer: FakeSealer(),
    );

/// Entry point 1: the deferred startup foreground drain (app_bootstrap).
Future<void> _startup(CustodyStack stack, File file) async {
  final service = bootstrapStartupSyncService(
    api: _recordedApi(stack),
    queue: driftSyncQueue(stack.db, legacyStorage: stack.storage),
    currentUserId: () => stack.storage.rawRead(syncUserIdKey),
    currentTenantId: () => stack.storage.rawRead(syncTenantIdKey),
    currentGeneration: () => persistedSessionGeneration(stack.storage),
    intentDispatcher: _sessionDispatcher(stack),
  );
  await service.processQueue();
  service.dispose();
}

/// Entry point 2: the WorkManager task body, on the same database file.
Future<void> _workManager(CustodyStack stack, File file) async {
  final reported = await runBackgroundSyncTask(
    storage: stack.storage,
    databaseFactory: () async => fileDb(file),
    api: _recordedApi(stack),
    intentDio: stack.dio,
    gate: gateAll,
    sealer: FakeSealer(),
  );
  expect(reported, isTrue, reason: 'the WorkManager task must run cleanly');
}

/// Entry point 3: a push receipt. The background handler sends nothing and
/// its payload claim is not authority; the foreground wake then runs the typed
/// drain together with the feed wake (app_root wiring).
Future<void> _push(CustodyStack stack, File file) async {
  final before = stack.backend.requests.length;
  await handleBackgroundMessage(
    const RemoteMessage(
      data: {'route': '/attendance', 'bp_generation': _genB},
    ),
  );
  expect(
    stack.backend.requests.length,
    before,
    reason: 'push handler sent',
  );
  final pending = <Future<IntentDrainReport>>[];
  configurePushEventFeedWake(() {
    pending.add(wakeTypedIntentDrain(() => _sessionDispatcher(stack)));
  });
  try {
    wakeEventFeedFromPush();
    await Future.wait(pending);
  } finally {
    configurePushEventFeedWake(() {});
  }
}

/// Entry point 4: a deep link. The tap resolves a destination, then wakes the
/// same typed drain a push receipt does (PushNotificationService._dispatch).
Future<void> _deepLink(CustodyStack stack, File file) async {
  final destination = NotificationRouter.resolve({
    'route': '/attendance',
    'tenant_id': 'tenant-1',
  });
  expect(destination, isNotNull, reason: 'the deep link must resolve');
  final pending = <Future<IntentDrainReport>>[];
  configurePushEventFeedWake(() {
    pending.add(wakeTypedIntentDrain(() => _sessionDispatcher(stack)));
  });
  try {
    wakeEventFeedFromPush();
    await Future.wait(pending);
  } finally {
    configurePushEventFeedWake(() {});
  }
}

/// Typed rows in the quarantine state (fenced for a stale generation), across
/// every partition in the database.
Future<int> _quarantined(CustodyStack stack) async {
  final rows = await stack.db.select(stack.db.offlineIntents).get();
  return rows
      .where((r) => r.state == IntentState.changedAuthority.name)
      .length;
}

final _entryPoints = <String, _Entry>{
  'the startup drain': _startup,
  'the WorkManager job': _workManager,
  'a push receipt': _push,
  'a deep link': _deepLink,
};

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003 control: under the current generation '
      'the typed dispatcher sends the typed intent (so the fence is what stops '
      'the stale one)', () async {
    final s = await _stackWith(relogin: false);
    await s.stack.dispatcher.drain();
    expect(s.stack.batchSends, 1);
  });

  for (final entry in _entryPoints.entries) {
    final name = entry.key;
    final run = entry.value;

    test(
        'ADR-012 F7 NATIVE-SESSION-AC-003: $name drains a typed intent captured '
        'under the current generation', () async {
      final s = await _stackWith(relogin: false);
      await _signIn(s.stack);
      await run(s.stack, s.file);
      expect(s.stack.batchSends, 1, reason: '$name did not drain');
      final row = (await s.stack.intents()).single;
      expect(row.intentId, s.intent.intentId);
      expect(row.state, IntentState.committed);
    });

    test(
        'ADR-012 F7 NATIVE-SESSION-AC-003: $name never sends a typed intent '
        'captured under a generation that changed; it is quarantined, not '
        'deleted', () async {
      final s = await _stackWith(relogin: true);
      await _signIn(s.stack);
      await run(s.stack, s.file);
      expect(s.stack.batchSends, 0, reason: '$name sent a stale intent');
      final row = (await s.stack.intents()).single;
      expect(row.intentId, s.intent.intentId);
      expect(row.state, IntentState.changedAuthority);
      expect(row.attempts, 0);
      expect(row.captureGeneration, _genA);
    });

    test(
        'ADR-012 F7 NATIVE-SESSION-AC-003: $name drains nothing when signed out '
        'and leaves the typed intent queued', () async {
      final s = await _stackWith(relogin: false);
      await _signIn(s.stack);
      await _signOut(s.stack);
      await run(s.stack, s.file);
      expect(s.stack.batchSends, 0, reason: '$name sent while signed out');
      final row = (await s.stack.intents()).single;
      expect(row.intentId, s.intent.intentId);
      expect(row.state, IntentState.queued, reason: '$name changed the row');
      expect(row.attempts, 0);
    });

    test(
        'ADR-012 F7 NATIVE-SESSION-AC-003: $name drains nothing of another '
        "principal and leaves the first principal's typed intent queued",
        () async {
      final s = await _stackWith(relogin: false);
      await _signIn(s.stack, user: 'teacher-b');
      await run(s.stack, s.file);
      expect(s.stack.batchSends, 0, reason: '$name read another principal');
      final row = (await s.stack.intents()).single;
      expect(row.intentId, s.intent.intentId);
      expect(row.state, IntentState.queued, reason: '$name changed the row');
    });

    test(
        'ADR-012 F7 NATIVE-SESSION-AC-003: replays of $name do not duplicate a '
        'committed typed intent', () async {
      final s = await _stackWith(relogin: false);
      await _signIn(s.stack);
      await run(s.stack, s.file);
      await run(s.stack, s.file);
      expect(s.stack.batchSends, 1, reason: '$name re-sent a committed intent');
      final row = (await s.stack.intents()).single;
      expect(row.state, IntentState.committed);
    });
  }

  for (final entry in _entryPoints.entries) {
    final name = entry.key;
    final run = entry.value;

    test(
        'ADR-012 F7 NATIVE-SESSION-AC-003: $name sends nothing for revoked or '
        'quarantined typed rows and the quarantine count does not change',
        () async {
      // Both rows are captured under the first session; the re-login revokes
      // that generation, and the production foreground drain fences both.
      final s = await _stackWith(relogin: false);
      await s.stack.capture(recordId: recordB);
      await s.stack.reLogin(_genB);
      await s.stack.dispatcher.drain();
      expect(s.stack.batchSends, 0);
      expect(await _quarantined(s.stack), 2);

      await _signIn(s.stack);
      await run(s.stack, s.file);
      expect(s.stack.batchSends, 0, reason: '$name sent a revoked row');
      expect(
        await _quarantined(s.stack),
        2,
        reason: '$name changed the quarantine count',
      );
      final rows = await s.stack.intents();
      expect(rows.length, 2, reason: '$name deleted a row');
      for (final row in rows) {
        expect(row.state, IntentState.changedAuthority);
        expect(row.lastCode, intentStaleGenerationCode);
        expect(row.attempts, 0);
        expect(row.captureGeneration, _genA);
      }
    });

    test(
        'ADR-012 F7 NATIVE-SESSION-AC-003: $name fences a revoked queued row '
        'without sending it and leaves a row already in quarantine unchanged',
        () async {
      final s = await _stackWith(relogin: false);
      final quarantined = await s.stack.capture(recordId: recordB);
      await s.stack.store.transition(
        partitionA,
        quarantined.intentId,
        from: IntentState.queued,
        to: IntentState.changedAuthority,
        code: intentStaleGenerationCode,
      );
      await s.stack.reLogin(_genB);
      await _signIn(s.stack);
      expect(await _quarantined(s.stack), 1);

      await run(s.stack, s.file);
      expect(s.stack.batchSends, 0, reason: '$name sent a revoked row');
      expect(
        await _quarantined(s.stack),
        2,
        reason: '$name did not fence the revoked queued row',
      );
      final rows = {
        for (final row in await s.stack.intents()) row.intentId: row,
      };
      expect(rows.length, 2, reason: '$name deleted a row');
      final fenced = rows[s.intent.intentId]!;
      expect(fenced.state, IntentState.changedAuthority);
      expect(fenced.lastCode, intentStaleGenerationCode);
      expect(fenced.attempts, 0);
      final kept = rows[quarantined.intentId]!;
      expect(kept.state, IntentState.changedAuthority);
      expect(kept.lastCode, intentStaleGenerationCode);
      expect(kept.attempts, 0);
    });
  }
}
