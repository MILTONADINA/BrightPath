import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_dio_failure_helper.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/offline_attention/offline_attention_provider.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'attention_test_helpers.dart';

/// US-25.2 / BP-BLUEPRINT-0314-R02-AC-001: queue attendance commits, answer
/// them with 409, 401, a timeout and retry exhaustion; each intent stays and
/// appears in "Needs attention" with preserved work and a typed next action.
void main() {
  testWidgets(
    'journey: BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent',
    (tester) async {
      final queue = await attentionQueue([
        attentionOp(id: 'a409', timestamp: 1),
        attentionOp(id: 'a401', timestamp: 2),
        attentionOp(id: 'atimeout', timestamp: 3),
        attentionOp(id: 'aexhaust', timestamp: 4),
      ]);
      SyncOperation op(String id) => queue.all.firstWhere((o) => o.id == id);

      await tester.runAsync(() async {
        await handleSyncDioFailure(
          queue,
          op('a409'),
          httpFailure(409, envelope('SYNC.CONFLICT', 'review_conflict')),
        );
        await handleSyncDioFailure(
          queue,
          op('a401'),
          httpFailure(401, envelope('AUTH.UNAUTHENTICATED', 'sign_in_again')),
        );
        await handleSyncDioFailure(queue, op('atimeout'), timeoutFailure());
        for (var i = 0; i < SyncQueueManager.maxRetries; i++) {
          await handleSyncDioFailure(
            queue,
            op('aexhaust'),
            httpFailure(500, const {'unexpected': true}),
          );
        }
      });

      expect(queue.all, hasLength(4), reason: 'no response deleted an intent');
      expect(op('aexhaust').status, SyncStatus.failed);
      expect(
        op('aexhaust').status,
        isNot(SyncStatus.committed),
        reason: 'reaching the limit never reports success',
      );

      final snapshot = buildAttentionSnapshot(queue.all, scopeKnown: false);
      final actions = {
        for (final item in snapshot.items) item.operationId: item.nextAction,
      };
      expect(actions, {
        'a409': AttentionNextAction.reviewConflict,
        'a401': AttentionNextAction.signInAgain,
        'atimeout': AttentionNextAction.retryLater,
        'aexhaust': AttentionNextAction.retryNow,
      });
      for (final item in snapshot.items) {
        expect(item.preservedWork['status'], 'present');
        expect(item.savedOnServer, isFalse);
      }

      await tester.pumpWidget(attentionApp(queue));
      await tester.pumpAndSettle();
      expect(
        find.byKey(const ValueKey('attention-action-reviewConflict-a409')),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey('attention-action-signInAgain-a401')),
        findsOneWidget,
      );
      expect(find.textContaining('Delete'), findsNothing);
    },
  );
}
