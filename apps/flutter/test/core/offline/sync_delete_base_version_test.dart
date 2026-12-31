// FR-032 (BM-246, BM-252): a generic record delete carries the stored base
// version, and a refused delete is held as a conflict with its row kept.

import 'package:brightpath/core/offline/sync_queue_conflict_ops.dart';
import 'package:brightpath/core/offline/sync_record_dispatch.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'sync_service_test_helpers.dart';

const _stored = '2026-07-31T08:02:00.000Z';
const _older = '2026-07-31T08:01:00.000Z';
const _me = 'user-1';

/// The server's delete rule: only the exact stored version is accepted.
class _DeleteServer extends RecordingApiClient {
  final List<Uri> deletes = [];
  int effects = 0;

  @override
  Future<Response<T>> delete<T>(String path, {Object? data}) async {
    calls.add('DELETE $path');
    final uri = Uri.parse(path);
    deletes.add(uri);
    final options = RequestOptions(path: path);
    if (uri.queryParameters['_base_updated_at'] != _stored) {
      throw DioException(
        requestOptions: options,
        type: DioExceptionType.badResponse,
        response: Response<Object?>(
          requestOptions: options,
          statusCode: 409,
          data: {
            'error': {
              'code': 'SYNC.CONFLICT',
              'details': {'server_updated_at': _stored},
            },
          },
        ),
      );
    }
    effects++;
    return Response<T>(requestOptions: options, statusCode: 200);
  }
}

SyncOperation _delete({String? base}) => SyncOperation(
      id: 'op-d',
      type: SyncOperationType.delete,
      table: 'grades',
      entityId: 'grade-1',
      data: {
        'id': 'grade-1',
        if (base != null) '_base_updated_at': base,
      },
      tenantId: 'tenant-1',
      userId: _me,
      organizationId: 'school-1',
    );

Future<void> _drain(_DeleteServer server, SyncQueueManager queue) =>
    SyncService(
      api: server,
      queue: queue,
      enabledLegacyOperations: kTestEnabledLegacyReplays,
    ).processQueue(force: true);

void main() {
  test('FR-032 a delete carries the stored base version', () async {
    final server = _DeleteServer();
    final queue = await makeQueue([_delete(base: _stored)]);

    await _drain(server, queue);

    expect(server.deletes.single.path, '/sync/record/grades/grade-1');
    expect(
      server.deletes.single.queryParameters,
      {'_base_updated_at': _stored},
    );
    expect(server.effects, 1);
    expect(queue.conflictedCount, 0);
    expect(queue.pendingCount, 0);
  });

  test('FR-032 a refused delete is held as a conflict and its row is kept',
      () async {
    final server = _DeleteServer();
    final queue = await makeQueue([_delete(base: _older)]);

    await _drain(server, queue);

    expect(server.deletes.single.queryParameters, {'_base_updated_at': _older});
    expect(server.effects, 0);
    final kept = queue.all.single;
    expect(kept.status, SyncStatus.conflicted);
    expect(kept.type, SyncOperationType.delete);
    expect(kept.data, {'id': 'grade-1', '_base_updated_at': _older});
    expect(kept.conflict.server?.updatedAt, _stored);
  });

  test(
      'FR-032 a delete queued with no base is held, then keep mine sends the '
      'version the server named', () async {
    final server = _DeleteServer();
    final queue = await makeQueue([_delete()]);
    await _drain(server, queue);
    expect(server.deletes.single.hasQuery, isFalse);
    expect(queue.all.single.status, SyncStatus.conflicted);

    expect(
      await queue.requeueConflictById(
        'op-d',
        userId: _me,
        tenantId: 'tenant-1',
      ),
      isTrue,
    );
    await _drain(server, queue);

    expect(server.deletes.last.queryParameters, {'_base_updated_at': _stored});
    expect(server.effects, 1);
    expect(queue.pendingCount, 0);
    expect(queue.conflictedCount, 0);
  });

  test('FR-032 the generic record dispatch also sends the stored base',
      () async {
    final server = _DeleteServer();

    await dispatchSyncRecord(server, _delete(base: _stored));

    expect(
      server.deletes.single.queryParameters,
      {'_base_updated_at': _stored},
    );
    expect(server.effects, 1);
  });
}
