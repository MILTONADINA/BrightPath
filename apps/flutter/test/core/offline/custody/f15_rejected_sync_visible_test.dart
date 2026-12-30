// ADR-012 F15 — a server-rejected synced intent is visible (ADR-012 section
// 6, feature 57 FR-013 and FR-024).
//
// The teacher is removed from the school while offline; on reconnect NestJS
// rejects the replay. Both shapes are covered: the guard rejects the whole
// batch (HTTP 403) and the handler answers per item (UNAUTHORIZED /
// SYNC.AUTHORITY.CHANGED). Fails if the intent disappears, is silently retried
// forever, or is missing from the attention stream that feeds the UI.
//
// The last two proofs cover the shipped mounting: `SyncStatusBanner` is the
// app-wide screen that hosts the attention list, and `intentAttentionProvider`
// is the stream it reads.

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart' show OfflineIntent;
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent_status/intent_attention_provider.dart';
import 'package:brightpath/core/offline/intent_status/intent_attention_view.dart';
import 'package:brightpath/core/offline/intent_status/intent_status_copy.dart';
import 'package:brightpath/core/offline/intent_status/intent_status_record.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_auth_notifier.dart';
import '../intent/intent_test_support.dart';
import 'custody_stack.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Future<void> expectVisibleAndKept(
    CustodyStack stack,
    OperationIntent intent,
    IntentState expected,
  ) async {
    for (var i = 0; i < 4; i++) {
      stack.now += 3600000;
      await stack.dispatcher.drain();
    }
    // Sent once, then held for a person: never silently retried.
    expect(stack.batchSends, 1);
    final kept = (await stack.intents()).single;
    expect(kept.intentId, intent.intentId);
    expect(kept.state, expected);
    expect(kept.state.needsAttention, isTrue);
    expect(kept.payload, intent.payload);
    final attention = await stack.store.watchAttention(partitionA).first;
    expect(attention.single.intentId, intent.intentId);
    expect(attention.single.state, expected.name);
  }

  Future<List<OfflineIntent>> rejectedRows(WidgetTester tester) async {
    // Drift streams run on real timers: read the real attention stream
    // outside the fake clock, then hand exactly what it emitted to the UI.
    final rows = await tester.runAsync(() async {
      final stack = CustodyStack(
        backend: batchReplying('UNAUTHORIZED'),
        db: memoryDb(),
      );
      await stack.capture();
      await stack.dispatcher.drain();
      final emitted = await stack.store.watchAttention(partitionA).first;
      await stack.db.close();
      return emitted;
    });
    return rows!;
  }

  test(
      'F15 BP-OFFLINE-REPAIR-001 scope removed: a whole-batch 403 becomes a retained '
      'UNAUTHORIZED attention item, not a silent retry', () async {
    final stack = CustodyStack(
      backend: (_) async => jsonBody(403, {'code': 'AUTH.SCOPE.REMOVED'}),
    );
    final intent = await stack.capture();
    await expectVisibleAndKept(stack, intent, IntentState.unauthorized);
  });

  test(
      'F15 BP-OFFLINE-SEND-001 scope removed: a per-item UNAUTHORIZED outcome is retained '
      'as attention', () async {
    final stack = CustodyStack(backend: batchReplying('UNAUTHORIZED'));
    final intent = await stack.capture();
    await expectVisibleAndKept(stack, intent, IntentState.unauthorized);
  });

  test(
      'F15 BP-OFFLINE-SEND-001 a per-item SYNC.AUTHORITY.CHANGED outcome is retained as a '
      'CHANGED_AUTHORITY attention item', () async {
    final stack = CustodyStack(
      backend: batchReplying('REJECTED', 'SYNC.AUTHORITY.CHANGED'),
    );
    final intent = await stack.capture();
    await expectVisibleAndKept(stack, intent, IntentState.changedAuthority);
  });

  testWidgets(
      'F15 BP-OFFLINE-REPAIR-001 the rejected intent is rendered from the real attention '
      'stream as "held, access changed" with its loss boundary',
      (tester) async {
    final rows = await rejectedRows(tester);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: IntentAttentionView(attention: Stream.value(rows)),
        ),
      ),
    );
    await tester.pump();
    expect(
      find.text(statusText(IntentStatusKey.quarantined)),
      findsOneWidget,
    );
    expect(find.byIcon(Icons.lock_outline), findsOneWidget);
    expect(
      find.text(boundaryText(IntentStatusKey.quarantined)),
      findsOneWidget,
    );
  });

  testWidgets(
      'F15 BP-OFFLINE-REPAIR-001 the shipped app banner hosts the attention view, so a '
      'rejected intent is named on screen without opening any other route',
      (tester) async {
    final rows = await rejectedRows(tester);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(
            () => FakeAuthNotifier(
              fakeUserId: 'teacher-a',
              fakeTenantId: 'tenant-1',
              fakeOrganizationId: 'school-1',
            ),
          ),
          intentAttentionProvider.overrideWithValue(Stream.value(rows)),
          syncStateProvider.overrideWithValue(const SyncState()),
          syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
        ],
        child: const MaterialApp(
          home: SyncStatusBanner(child: Scaffold(body: Text('App Content'))),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('App Content'), findsOneWidget);
    expect(
      find.text(statusText(IntentStatusKey.quarantined)),
      findsOneWidget,
    );
    expect(find.byIcon(Icons.lock_outline), findsOneWidget);
  });

  test(
      'F15 BP-OFFLINE-REPAIR-001 the mounted attention stream reads only the signed-in '
      'partition: the rejected intent is shown to its owner and never widened',
      () async {
    final db = memoryDb();
    addTearDown(db.close);
    final stack = CustodyStack(
      backend: batchReplying('UNAUTHORIZED'),
      db: db,
    );
    final intent = await stack.capture();
    await stack.dispatcher.drain();

    final owner = ProviderContainer(
      overrides: [
        authProvider.overrideWith(
          () => FakeAuthNotifier(
            fakeUserId: 'teacher-a',
            fakeTenantId: 'tenant-1',
            fakeOrganizationId: 'school-1',
          ),
        ),
        intentStoreProvider.overrideWithValue(stack.store),
      ],
    );
    addTearDown(owner.dispose);
    final shown = await owner.read(intentAttentionProvider).first;
    expect(shown.single.intentId, intent.intentId);
    expect(shown.single.state, IntentState.unauthorized.name);

    // No leaf school in the session: no partition, so nothing is shown rather
    // than work from a partition this session cannot name.
    final scoped = ProviderContainer(
      overrides: [
        authProvider.overrideWith(
          () => FakeAuthNotifier(
            fakeUserId: 'teacher-a',
            fakeTenantId: 'tenant-1',
          ),
        ),
        intentStoreProvider.overrideWithValue(stack.store),
      ],
    );
    addTearDown(scoped.dispose);
    expect(await scoped.read(intentAttentionProvider).toList(), isEmpty);
  });
}
