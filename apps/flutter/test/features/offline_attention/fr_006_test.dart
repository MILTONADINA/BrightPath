import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/offline_attention/attention_copy.dart';
import 'package:brightpath/features/offline_attention/offline_attention_provider.dart';
import 'package:brightpath/features/offline_attention/offline_attention_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'attention_test_helpers.dart';

/// FR-006: a 409, 401, timeout or exhausted retry budget moves the intent to
/// visible attention with preserved work and one safe typed next action; no
/// status code deletes it and no card offers a delete.
void main() {
  final ops = [
    attentionOp(id: 'conflict', status: SyncStatus.conflicted, timestamp: 1),
    attentionOp(id: 'auth', lastError: attentionMarkerAuth, timestamp: 2),
    attentionOp(id: 'timeout', lastError: 'offline: timeout', timestamp: 3),
    attentionOp(
      id: 'exhausted',
      status: SyncStatus.failed,
      retries: SyncQueueManager.maxRetries,
      lastError: 'server error',
      timestamp: 4,
    ),
    attentionOp(
      id: 'unknown',
      status: SyncStatus.failed,
      lastError: attentionMarkerIndeterminate,
      timestamp: 5,
    ),
    attentionOp(id: 'quiet', timestamp: 6),
  ];

  group('FR-006 needs-attention snapshot', () {
    test(
      'every stopped intent is listed with a typed action, oldest first',
      () {
        final snapshot = buildAttentionSnapshot(ops, scopeKnown: false);
        expect(snapshot.access, AttentionAccess.allowed);
        expect(snapshot.items.map((i) => i.operationId).toList(), [
          'conflict',
          'auth',
          'timeout',
          'exhausted',
          'unknown',
        ]);
        expect(snapshot.items.map((i) => i.nextAction).toList(), [
          AttentionNextAction.reviewConflict,
          AttentionNextAction.signInAgain,
          AttentionNextAction.retryLater,
          AttentionNextAction.retryNow,
          AttentionNextAction.waitForReconciliation,
        ]);
        for (final item in snapshot.items) {
          expect(item.savedOnServer, isFalse);
          expect(item.preservedWork['notes'], 'kept');
        }
      },
    );

    test('a known session without owner scope is denied, never widened', () {
      final denied = buildAttentionSnapshot(
        ops,
        scopeKnown: true,
        userId: null,
        tenantId: 'tenant-1',
      );
      expect(denied.access, AttentionAccess.denied);
      expect(denied.items, isEmpty);
      final other = buildAttentionSnapshot(
        ops,
        scopeKnown: true,
        userId: 'someone-else',
        tenantId: 'tenant-1',
      );
      expect(other.items, isEmpty, reason: 'another principal sees nothing');
    });

    test('no action label offers deletion', () {
      for (final action in AttentionNextAction.values) {
        final label = actionLabel(action).toLowerCase();
        expect(label.contains('delete') || label.contains('discard'), isFalse);
      }
    });
  });

  group('FR-006 needs-attention screen states', () {
    testWidgets('lists cards with state text, not-saved label and one action', (
      tester,
    ) async {
      final queue = await attentionQueue(ops);
      await tester.pumpWidget(attentionApp(queue));
      await tester.pumpAndSettle();

      expect(find.text(attentionTitle), findsOneWidget);
      expect(find.byKey(const ValueKey('attention-local')), findsOneWidget);
      expect(find.text(attentionNotSaved), findsWidgets);
      expect(find.text('Review conflict'), findsOneWidget);
      expect(find.textContaining('Delete'), findsNothing);
      expect(find.textContaining('Discard'), findsNothing);
      expect(queue.all, hasLength(ops.length), reason: 'nothing deleted');
    });

    testWidgets('empty queue shows "Nothing needs attention"', (tester) async {
      final queue = await attentionQueue([attentionOp(id: 'quiet')]);
      await tester.pumpWidget(attentionApp(queue));
      await tester.pumpAndSettle();
      expect(find.text(attentionEmpty), findsOneWidget);
    });

    testWidgets('offline is labelled as local data', (tester) async {
      final queue = await attentionQueue(ops);
      await tester.pumpWidget(attentionApp(queue, online: false));
      await tester.pumpAndSettle();
      expect(
        find.byKey(const ValueKey('attention-offline-local')),
        findsOneWidget,
      );
    });

    testWidgets('an unreadable queue is a typed error, not a crash', (
      tester,
    ) async {
      await tester.pumpWidget(
        ProviderScope(
          overrides: [isOnlineProvider.overrideWithValue(true)],
          // syncQueueProvider is not overridden: its default throws.
          child: const MaterialApp(home: OfflineAttentionScreen()),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('attention-error')), findsOneWidget);
    });
  });
}
