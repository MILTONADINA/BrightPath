// integration_test/native_offline_attention_test.dart
//
// Feature 25 D5 device lane (BPA-NATIVE-OFFLINE-JOURNEYS): a real durable
// SyncQueueManager answered with 409, 401 after refresh failure, a timeout,
// an exhausted retry budget and a lost response. Run on the low-end Android
// device with `flutter test integration_test/native_offline_attention_test.dart`;
// the bodies are also runnable as widget tests (no network).

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_dio_failure_helper.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import 'helpers/fake_secure_storage.dart';

SyncOperation _attendance(String id) => SyncOperation(
  id: id,
  type: SyncOperationType.create,
  table: 'attendance_records',
  entityId: 'entity-$id',
  data: {'status': 'present', 'class_id': 'class-1', 'date': '2026-11-10'},
  tenantId: 'tenant-1',
  userId: 'teacher-1',
);

DioException _answer(String path, int status, Map<String, Object?> error) {
  final options = RequestOptions(path: path);
  return DioException(
    requestOptions: options,
    response: Response<dynamic>(
      requestOptions: options,
      statusCode: status,
      headers: Headers.fromMap({
        Headers.contentTypeHeader: ['application/json'],
      }),
      data: {'success': false, 'data': null, 'error': error},
    ),
    type: DioExceptionType.badResponse,
  );
}

Future<SyncQueueManager> _queue(List<SyncOperation> ops) async {
  final queue = SyncQueueManager(storage: FakeSecureStorage());
  await queue.init();
  for (final op in ops) {
    await queue.enqueue(op);
  }
  return queue;
}

void main() {
  test('acceptance: BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent', () async {
    final ops = ['1', '2', '3', '4'].map(_attendance).toList();
    final queue = await _queue(ops);
    for (final op in ops) {
      await queue.claim(op.id);
    }

    await handleSyncDioFailure(
      queue,
      ops[0],
      _answer('/sync/attendance_records', 409, {
        'code': 'SYNC.CONFLICT',
        'client_transition': 'review_conflict',
        'envelope_version': 1,
      }),
    );
    await handleSyncDioFailure(
      queue,
      ops[1],
      _answer('/sync/attendance_records', 401, {
        'code': 'AUTH.SESSION.EXPIRED',
        'client_transition': 'sign_in_again',
        'envelope_version': 1,
      }),
    );
    await handleSyncDioFailure(
      queue,
      ops[2],
      DioException(
        requestOptions: RequestOptions(path: '/sync/attendance_records'),
        type: DioExceptionType.connectionTimeout,
      ),
    );
    for (var i = 0; i < SyncQueueManager.maxRetries; i++) {
      await queue.claim(ops[3].id);
      await handleSyncDioFailure(
        queue,
        ops[3],
        _answer('/sync/attendance_records', 500, {
          'code': 'INTERNAL.ERROR',
          'client_transition': 'retry_later',
          'envelope_version': 1,
          'correlation_id': 'corr-12345678',
        }),
      );
    }

    expect(queue.all.map((o) => o.id).toSet(), {'1', '2', '3', '4'});
    final items = attentionList(
      queue.all,
      maxRetries: SyncQueueManager.maxRetries,
    );
    final byId = {for (final item in items) item.operationId: item};
    expect(byId['1']!.nextAction, AttentionNextAction.reviewConflict);
    expect(byId['2']!.nextAction, AttentionNextAction.signInAgain);
    expect(byId['3']!.nextAction, AttentionNextAction.retryLater);
    expect(byId['4']!.reason, AttentionReason.retryBudgetExhausted);
    expect(
      queue.all.firstWhere((o) => o.id == '4').status,
      SyncStatus.failed,
      reason: 'a limit is never reported as success',
    );
    for (final item in items) {
      expect(item.preservedWork['status'], 'present');
      expect(item.savedOnServer, isFalse);
    }
  });

  test('acceptance: BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost', () async {
    final op = _attendance('intent-1');
    final queue = await _queue([op]);
    await queue.claim(op.id);

    await handleSyncDioFailure(
      queue,
      op,
      _answer('/sync/attendance_records', 409, {
        'code': 'IDEMPOTENCY_OUTCOME_INDETERMINATE',
        'message': 'did not record an outcome',
      }),
    );

    final retained = queue.all.single;
    expect(retained.id, op.id, reason: 'same intent and request key');
    expect(retained.lastError, attentionMarkerIndeterminate);
    expect(await queue.requeueFailed(), 0);
    expect(
      attentionList(
        queue.all,
        maxRetries: SyncQueueManager.maxRetries,
      ).single.nextAction,
      AttentionNextAction.waitForReconciliation,
    );
  });
}
