import 'dart:async';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/api/replay_policy_guard.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/sync_replay_scope.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

void main() {
  test('replay requests use the durable queue operation id for idempotency',
      () async {
    final storage = FakeSecureStorage()..seed('access_token', 'token');
    final interceptor = AuthInterceptor(storage, Dio());

    Future<String?> captureKey(String operationId) async {
      final operation = SyncOperation(
        id: operationId,
        type: SyncOperationType.create,
        table: 'attendance_records',
        entityId: 'attendance-1',
        data: const {},
        tenantId: 'tenant-1',
        userId: 'teacher-1',
      );
      final options = RequestOptions(path: '/sync/record/attendance_records');
      final handler = _CapturingRequestHandler();

      await runInSyncReplayScope(operation, () async {
        interceptor.onRequest(options, handler);
        await handler.options;
      });
      return options.headers['Idempotency-Key'] as String?;
    }

    expect(await captureKey('queue-op-1'), 'queue-op-1');
    expect(await captureKey('queue-op-2'), 'queue-op-2');
  });

  test('ADR-012 F5: the sync replay binding records the capture generation',
      () async {
    final interceptor = AuthInterceptor(FakeSecureStorage(), Dio());
    Future<SyncReplayBinding?> bindingFor(String captureGeneration) async {
      final operation = SyncOperation(
        id: 'queue-op-1',
        type: SyncOperationType.create,
        table: 'attendance_records',
        entityId: 'attendance-1',
        data: const {},
        tenantId: 'tenant-1',
        userId: 'teacher-1',
        captureGeneration: captureGeneration,
      );
      final options = RequestOptions(path: '/sync/record/attendance_records');
      final handler = _CapturingRequestHandler();
      await runInSyncReplayScope(operation, () async {
        interceptor.onRequest(options, handler);
        await handler.options;
      });
      return options.extra[syncReplayBindingExtraKey] as SyncReplayBinding?;
    }

    expect((await bindingFor('gen-A'))?.sessionGeneration, 'gen-A');
    expect((await bindingFor('gen-B'))?.sessionGeneration, 'gen-B');
    // A legacy row without a capture generation can never match on replay.
    final legacy = await bindingFor('');
    expect(legacy?.sessionGeneration, '');
    expect(legacy!.sameAs(legacy), isFalse);
  });
}

class _CapturingRequestHandler extends RequestInterceptorHandler {
  final Completer<RequestOptions> _completer = Completer<RequestOptions>();

  Future<RequestOptions> get options => _completer.future;

  @override
  void next(RequestOptions requestOptions) {
    if (!_completer.isCompleted) _completer.complete(requestOptions);
  }
}
