import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:flutter_test/flutter_test.dart';

SyncOperation _op(
  String id, {
  SyncStatus status = SyncStatus.pending,
  String? lastError,
  int retries = 0,
}) => SyncOperation(
  id: id,
  type: SyncOperationType.create,
  table: 'attendance_records',
  entityId: 'entity-$id',
  data: {'status': 'present', 'student_id': 's-$id'},
  tenantId: 'tenant-1',
  userId: 'user-1',
  status: status,
  retries: retries,
  lastError: lastError,
  timestamp: int.parse(id),
);

void main() {
  group('FR-006 US-25.2 sync attention state', () {
    test(
      'journey: BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent',
      () {
        final queue = [
          _op('1', status: SyncStatus.conflicted, lastError: 'Server value newer'),
          _op('2', lastError: attentionMarkerAuth),
          _op('3', lastError: 'offline: receiveTimeout'),
          _op('4', status: SyncStatus.failed, retries: 8, lastError: 'error:x'),
          _op('5', status: SyncStatus.indeterminate, lastError: attentionMarkerIndeterminate),
        ];
        final before = queue.map((o) => o.id).toList();
        final items = attentionList(queue, maxRetries: 8);

        expect(queue.map((o) => o.id).toList(), before, reason: 'nothing deleted');
        expect(items.map((i) => i.nextAction).toList(), [
          AttentionNextAction.reviewConflict,
          AttentionNextAction.signInAgain,
          AttentionNextAction.retryLater,
          AttentionNextAction.retryNow,
          AttentionNextAction.waitForReconciliation,
        ]);
        for (final item in items) {
          expect(item.preservedWork['status'], 'present');
          expect(item.savedOnServer, isFalse);
        }
        expect(items[3].reason, AttentionReason.retryBudgetExhausted);
      },
    );

    test('committed and untouched pending work are not attention', () {
      final items = attentionList([
        _op('1', status: SyncStatus.committed),
        _op('2'),
      ], maxRetries: 8,);
      expect(items, isEmpty);
    });
  });
}
