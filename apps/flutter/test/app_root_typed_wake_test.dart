// ADR-012 F7: the push-receipt and deep-link wake that app_root registers
// (configurePushEventFeedWake) drains typed intents through the foreground
// dispatcher. These widget tests pump the real BrightPathApp, so the callback
// is the one app_root builds; only the I/O providers are overridden.
//
// Limit: a deep-link tap reaches the wake through PushNotificationService's
// private _dispatch, which has no test seam. Both paths call the same public
// wakeEventFeedFromPush(), and the deep-link test drives that call.

import 'package:brightpath/app_root.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/notifications/push_event_feed_wake.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_service.dart' show syncQueueProvider;
import 'package:brightpath/core/realtime/event_feed_provider.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/features/offline_preload/providers/offline_preload_providers.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'core/offline/custody/custody_stack.dart';

const _genA = 'gen-A';

/// Polls [condition] on the real clock (the drain runs on real I/O).
Future<void> _until(Future<bool> Function() condition) async {
  final deadline = DateTime.now().add(const Duration(seconds: 10));
  while (!await condition()) {
    if (DateTime.now().isAfter(deadline)) {
      fail('the typed drain did not commit within 10 seconds');
    }
    await Future<void>.delayed(const Duration(milliseconds: 20));
  }
}

/// True once the single typed intent of [stack] is committed by the reply.
Future<bool> _committed(CustodyStack stack) async =>
    (await stack.intents()).singleOrNull?.state == IntentState.committed;

/// Signed in as partition A with one typed intent captured under [_genA].
Future<CustodyStack> _signedInStackWithIntent(WidgetTester tester) async {
  final stack = CustodyStack(storage: storageUnder(_genA));
  await tester.runAsync(() async {
    await stack.capture();
    await writeSyncSessionUserFence(stack.storage, 'teacher-a');
    await writeSyncSessionTenantFence(stack.storage, 'tenant-1');
    await writeSyncSessionOrganizationFence(stack.storage, 'school-1');
  });
  return stack;
}

/// Pumps the real app; the dispatcher that app_root reads is [stack]'s real
/// dispatcher, so an invocation shows as a batch sent to the fake backend.
Future<void> _pumpApp(WidgetTester tester, CustodyStack stack) async {
  addTearDown(() => configurePushEventFeedWake(() {}));
  final queue = driftSyncQueue(stack.db, legacyStorage: stack.storage);
  await tester.runAsync(queue.init);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        routerProvider.overrideWith(
          (ref) => GoRouter(
            routes: [
              GoRoute(
                path: '/',
                builder: (context, state) => const SizedBox.shrink(),
              ),
            ],
          ),
        ),
        partitionFenceSyncProvider.overrideWith((ref) async => null),
        durableEventFeedProvider.overrideWith((ref) => null),
        syncQueueProvider.overrideWithValue(queue),
        // Keeps the overlay off the connectivity platform channel.
        isOnlineProvider.overrideWithValue(true),
        intentDispatcherProvider.overrideWith((ref) => stack.dispatcher),
      ],
      child: const BrightPathApp(),
    ),
  );
  await tester.pump();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets(
      'ADR-012 F7 NATIVE-SESSION-AC-003: a push receipt, through the wake that '
      'app_root registers, invokes the typed dispatcher and sends the '
      'current-generation intent once', (tester) async {
    final stack = await _signedInStackWithIntent(tester);
    await _pumpApp(tester, stack);
    expect(stack.batchSends, 0);

    await tester.runAsync(() async {
      // What the foreground FCM listener does first (push_notification_service).
      wakeEventFeedFromPush();
      await _until(() async => _committed(stack));
      expect(stack.batchSends, 1, reason: 'the drain sent more than once');
    });
    final rows = await tester.runAsync(stack.intents);
    expect(rows!.single.state, IntentState.committed);
  });

  testWidgets(
      'ADR-012 F7 NATIVE-SESSION-AC-003: a deep-link tap, through the same '
      'wake that app_root registers, invokes the typed dispatcher and sends '
      'the current-generation intent once', (tester) async {
    final stack = await _signedInStackWithIntent(tester);
    await _pumpApp(tester, stack);
    expect(stack.batchSends, 0);

    await tester.runAsync(() async {
      // PushNotificationService._dispatch wakes the feed before it routes.
      wakeEventFeedFromPush();
      await _until(() async => _committed(stack));
      expect(stack.batchSends, 1, reason: 'the drain sent more than once');
    });
    final rows = await tester.runAsync(stack.intents);
    expect(rows!.single.state, IntentState.committed);
  });
}
