// ADR-012 F15 — a server-rejected synced intent is visible (ADR-012 section
// 6, feature 57 FR-013 and FR-024).
//
// The teacher is removed from the school while offline; on reconnect NestJS
// rejects the replay. Both shapes are covered: the guard rejects the whole
// batch (HTTP 403) and the handler answers per item (UNAUTHORIZED /
// SYNC.AUTHORITY.CHANGED). Fails if the intent disappears, is silently retried
// forever, or is missing from the attention stream that feeds the UI.

import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent_status/intent_attention_view.dart';
import 'package:brightpath/core/offline/intent_status/intent_status_copy.dart';
import 'package:brightpath/core/offline/intent_status/intent_status_record.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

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
      'stream as "held, access changed" with its loss boundary', (tester) async {
    // Drift streams run on real timers: read the real attention stream
    // outside the fake clock, then render exactly what it emitted.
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
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: IntentAttentionView(attention: Stream.value(rows!)),
        ),
      ),
    );
    await tester.pump();
    expect(
      find.text(statusText(IntentStatusKey.quarantined)),
      findsOneWidget,
    );
    expect(find.byIcon(Icons.lock_outline), findsOneWidget);
  });

  test(
      'F15 NOT_PROVEN (IntentAttentionView is not mounted in any app screen: '
      'the shell/router that would host it is outside the offline slice, and '
      'IntentStatusPanel reads only the legacy SyncQueue) — today the view '
      'exists and maps every attention state to visible copy', () {
    for (final state in IntentState.values) {
      expect(
        attentionStatusKey(state) != null,
        state.needsAttention || state == IntentState.indeterminate,
        reason: state.name,
      );
    }
  });
}
