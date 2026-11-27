// test/core/offline/fr024_intent_recovery_test.dart
//
// FR-024 (BP-OFFLINE-REPAIR-001): a 401, 409, timeout or exhausted retry budget
// must never delete an unresolved intent; it stays visible with a typed next
// action, and the copy export states the unsynced-data statement.

import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_failed_operations_copy.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import 'sync_service_test_helpers.dart';

class _TimeoutApiClient extends RecordingApiClient {
  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add('POST $path');
    throw DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.connectionTimeout,
    );
  }
}

void main() {
  group('FR-024 intent recovery', () {
    test('401 keeps the intent pending with its retry budget and asks sign-in',
        () async {
      final api = RecordingApiClient()
        ..shouldThrow = true
        ..conflictStatusCode = 401;
      final queue = await makeQueue([makeOp(id: 'op-401')]);
      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: api,
              queue: queue,)
          .processQueue();

      final op = queue.all.single;
      expect(op.id, 'op-401');
      expect(op.status, SyncStatus.pending);
      expect(op.retries, 0);
      expect(typedNextAction(op), SyncNextAction.signInAgain);
    });

    test('409 keeps the intent as conflicted, never deleted', () async {
      final api = RecordingApiClient()
        ..shouldThrow = true
        ..conflictStatusCode = 409;
      final queue = await makeQueue([makeOp(id: 'op-409')]);
      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: api,
              queue: queue,)
          .processQueue();

      final op = queue.all.single;
      expect(op.status, SyncStatus.conflicted);
      expect(typedNextAction(op), SyncNextAction.reviewConflict);
    });

    test('timeout defers the intent for retry when online and keeps it',
        () async {
      final queue = await makeQueue([makeOp(id: 'op-timeout')]);
      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: _TimeoutApiClient(),
              queue: queue,)
          .processQueue(force: true);

      final op = queue.all.single;
      expect(op.id, 'op-timeout');
      expect(op.status, SyncStatus.pending);
      expect(op.connectivityRetryNotBeforeAt, isNotNull);
      expect(typedNextAction(op), SyncNextAction.retryWhenOnline);
    });

    test('exhausted retry budget becomes visible failed work, not a deletion',
        () async {
      final queue = await makeQueue(
        [makeOp(id: 'op-exhausted').copyWith(userId: 'user-1')],
      );
      await queue.markFailed('op-exhausted', 'server rejected',
          permanent: true,);

      final op = queue.all.single;
      expect(op.id, 'op-exhausted');
      expect(op.status, SyncStatus.failed);
      expect(typedNextAction(op), SyncNextAction.copyThenDiscard);

      final copy = jsonDecode(buildFailedOperationsCopyText(
        operations: queue.all,
        tenantId: 'tenant-1',
        userId: 'user-1',
      )!,) as Map<String, dynamic>;
      expect(copy['unsyncedDataStatement'], kUnsyncedDataRpoStatement);
      final changes = copy['failedChanges'] as List<dynamic>;
      expect(
        (changes.single as Map<String, dynamic>)['nextAction'],
        SyncNextAction.copyThenDiscard.name,
      );
    });
  });
}
