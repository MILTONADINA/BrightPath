// ADR-012 F7 — stale generation authorizes nothing (NATIVE-SESSION-AC-003),
// for feature-57 TYPED intents at the four entry points the falsifier names:
// the deferred startup drain, the WorkManager job, a push wake-up and a deep
// link. (f7_entry_points_test.dart proves the same for the legacy queue's
// typed replay kinds; f7_stale_generation_test.dart proves the dispatcher.)
//
// A typed intent lives in the Drift IntentStore, stamped with the session
// generation it was captured under. Production drains that store only through
// `IntentDispatcher` (the Riverpod `intentDispatcherProvider`, generation
// resolver `intentSessionGenerationProvider`). The startup drain
// (`bootstrapStartupSyncService`), the WorkManager job (`runBackgroundSyncTask`)
// and the push/deep-link paths do not wire it. ADR-012 section 6 and 7.8 say
// a protected intent waits for a current generation and that wake-ups and
// links carry no credentials; they do not require those entry points to drain
// the typed store. So this file keeps the fail-closed behaviour and proves:
//
//   1. each entry point, run as production wires it on the SAME database and
//      custody entry, sends nothing and leaves the stale typed intent untouched;
//   2. the only typed drain that exists (the real dispatcher with the custody
//      generation resolver) never sends it either: it moves to quarantine
//      (CHANGED_AUTHORITY) under its owner with its capture generation;
//   3. a control under the current generation sends, so (2) is the fence.
//
// Typed-intent DELIVERY from these entry points is NOT_PROVEN: they do not
// drain the typed store at all (asserted below), because ADR-012 leaves that
// wiring undecided.

import 'dart:async';
import 'dart:io';

import 'package:brightpath/app_bootstrap.dart' show bootstrapStartupSyncService;
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/notifications/notification_router.dart';
import 'package:brightpath/core/notifications/push_background_handler.dart';
import 'package:brightpath/core/notifications/push_event_feed_wake.dart';
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_test/flutter_test.dart';

import '../intent/intent_test_support.dart';
import 'custody_stack.dart';

const _genA = 'gen-A';
const _genB = 'gen-B';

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

/// An ApiClient whose every request reaches the stack's recording backend.
ApiClient _recordedApi(CustodyStack stack) =>
    ApiClient(storage: stack.storage)
      ..dio.httpClientAdapter = stack.backend;

/// Entry point 1: the deferred startup foreground drain, as
/// `app_bootstrap.deferredInit` builds it, on the same database.
Future<void> _startupDrain(CustodyStack stack) async {
  final service = bootstrapStartupSyncService(
    api: _recordedApi(stack),
    queue: driftSyncQueue(stack.db, legacyStorage: stack.storage),
    currentUserId: () => stack.storage.rawRead(syncUserIdKey),
    currentTenantId: () => stack.storage.rawRead(syncTenantIdKey),
    currentGeneration: () => persistedSessionGeneration(stack.storage),
  );
  await service.processQueue();
  service.dispose();
}

/// Entry point 2: the WorkManager task body, on the same database file.
Future<void> _workManager(CustodyStack stack, File file) async {
  final reported = await runBackgroundSyncTask(
    storage: stack.storage,
    databaseFactory: () async => fileDb(file),
  );
  expect(reported, isTrue, reason: 'the WorkManager task must run cleanly');
}

/// Entry point 3: a push wake-up whose payload claims the CURRENT generation.
/// The background handler does nothing; the wake is pointed at the only typed
/// drain that exists, so a payload claim can be shown not to be authority.
Future<void> _pushWakeUp(CustodyStack stack) async {
  final drained = Completer<void>();
  configurePushEventFeedWake(() {
    unawaited(stack.dispatcher.drain().whenComplete(drained.complete));
  });
  try {
    await handleBackgroundMessage(
      const RemoteMessage(
        data: {
          'route': '/attendance',
          'bp_generation': _genB,
          'tenant_id': 'tenant-1',
          'user_id': 'teacher-a',
        },
      ),
    );
    expect(stack.backend.requests, isEmpty, reason: 'push handler sent');
    wakeEventFeedFromPush();
    await drained.future.timeout(const Duration(seconds: 10));
  } finally {
    configurePushEventFeedWake(() {});
  }
}

/// Entry point 4: a deep link resolves a destination (presentation only, no
/// credentials); the destination reconciles through the startup drain.
Future<void> _deepLink(CustodyStack stack) async {
  final destination = NotificationRouter.resolve({
    'route': '/attendance',
    'bp_generation': _genB,
    'tenant_id': 'tenant-1',
  });
  expect(destination, isNotNull, reason: 'the deep link must resolve');
  await _startupDrain(stack);
}

/// The entry point alone sent nothing and did not touch the typed intent.
Future<void> _expectUntouched(
  CustodyStack stack,
  OperationIntent captured,
  String entryPoint,
) async {
  expect(
    stack.backend.requests.map((r) => r.uri.path).toList(),
    isEmpty,
    reason: '$entryPoint sent a request with a typed intent queued',
  );
  final row = (await stack.intents()).single;
  expect(row.intentId, captured.intentId);
  expect(row.state, IntentState.queued, reason: '$entryPoint changed the row');
  expect(row.attempts, 0, reason: '$entryPoint attempted the typed intent');
  expect(row.captureGeneration, _genA);
}

/// No typed intent captured under [_genA] was sent; it is quarantined under
/// its owner, never deleted and never re-bound.
Future<void> _expectFenced(
  CustodyStack stack,
  OperationIntent captured,
  String entryPoint,
) async {
  expect(
    stack.batchSends,
    0,
    reason: '$entryPoint dispatched the typed intent captured under $_genA',
  );
  final row = (await stack.intents()).single;
  expect(row.intentId, captured.intentId);
  expect(row.state, IntentState.changedAuthority);
  expect(row.attempts, 0);
  expect(row.captureGeneration, _genA);
}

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

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003: the deferred startup drain never sends '
      'a typed intent captured under the old generation', () async {
    final s = await _stackWith(relogin: true);
    await _startupDrain(s.stack);
    await _expectUntouched(s.stack, s.intent, 'the startup drain');
    await s.stack.dispatcher.drain();
    await _expectFenced(s.stack, s.intent, 'the startup drain');
  });

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003: the WorkManager job never sends a '
      'typed intent captured under the old generation', () async {
    final s = await _stackWith(relogin: true);
    await _workManager(s.stack, s.file);
    await _expectUntouched(s.stack, s.intent, 'the WorkManager job');
    await s.stack.dispatcher.drain();
    await _expectFenced(s.stack, s.intent, 'the WorkManager job');
  });

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003: a push wake-up claiming the current '
      'generation never sends a typed intent captured under the old one',
      () async {
    final s = await _stackWith(relogin: true);
    await _pushWakeUp(s.stack);
    await _expectFenced(s.stack, s.intent, 'a push wake-up');
  });

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003: a deep link never authorizes a typed '
      'intent captured under the old generation', () async {
    final s = await _stackWith(relogin: true);
    await _deepLink(s.stack);
    await _expectUntouched(s.stack, s.intent, 'a deep link');
    await s.stack.dispatcher.drain();
    await _expectFenced(s.stack, s.intent, 'a deep link');
  });

  test(
      'ADR-012 F7 NOT_PROVEN typed-intent delivery from the startup drain, '
      'WorkManager and deep-link entry points: ADR-012 (section 6, 7.8) does '
      'not decide that they drain the typed store, so they stay fail-closed and '
      'send nothing even under the current generation', () async {
    final s = await _stackWith(relogin: false);
    await _startupDrain(s.stack);
    await _workManager(s.stack, s.file);
    await _deepLink(s.stack);
    await _expectUntouched(s.stack, s.intent, 'the unwired entry points');
  });
}
