import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_conflict_ops.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'sync_service_test_helpers.dart';

class _AttendanceLookupApi extends RecordingApiClient {
  final Object? responseBody;

  _AttendanceLookupApi(this.responseBody);

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    calls.add('GET $path');
    return Response<T>(
      data: responseBody as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

class _RandomIdAttendanceApi extends RecordingApiClient {
  _RandomIdAttendanceApi({
    this.serverStatus = 'absent',
    this.parentStatus = 'submitted',
  });

  final String? serverStatus;

  /// PARENT record lifecycle status. The ONLINE bulk mark path stamps
  /// 'completed'; only the offline sync path ever writes 'submitted'. A
  /// DB-generated (random) id means the row came from the online path, so
  /// 'completed' is the production value here.
  final String parentStatus;
  final queries = <Map<String, dynamic>?>[];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    calls.add('GET $path');
    queries.add(queryParameters);
    if (path != '/attendance/records') {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        response: Response<void>(
          requestOptions: RequestOptions(path: path),
          statusCode: 404,
        ),
        type: DioExceptionType.badResponse,
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: {
        'data': {
          'data': [
            if (serverStatus != null)
              {
                'id': 'server-random-id',
                'class_id': 'class-1',
                'date': '2026-07-31T00:00:00.000Z',
                'status': parentStatus,
                'updated_at': '2026-07-31T08:00:00.000Z',
                'attendance_entries': [
                  {'student_id': 'student-1', 'status': serverStatus},
                ],
              },
          ],
        },
      } as T,
    );
  }
}

void main() {
  test('recovered attendance create skips an identical server roster',
      () async {
    final api = _AttendanceLookupApi({
      'data': {
        'id': 'record-1',
        'class_id': 'class-1',
        'date': '2026-07-31T00:00:00.000Z',
        'status': 'submitted',
        'notes': null,
        'attendance_entries': [
          {'student_id': 'student-1', 'status': 'present'},
        ],
      },
    });
    final operation = SyncOperation(
      id: 'queue-operation-1',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'record-1',
      data: const {
        'id': 'record-1',
        'class_id': 'class-1',
        'date': '2026-07-31',
        'status': 'submitted',
        'entries': <Map<String, String>>[
          {'student_id': 'student-1', 'status': 'present'},
        ],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
    final queue = await makeQueue([operation]);
    final service = SyncService(
      enabledLegacyOperations: kTestEnabledLegacyReplays,
      api: api,
      queue: queue,
    );

    expect(await service.processQueue(), 1);

    expect(api.calls, ['GET /attendance/records/record-1']);
    expect(queue.all, isEmpty);
  });

  test(
      '[R101-1 regression] a differing stable-id create conflicts instead of '
      'overwriting another device', () async {
    final api = _AttendanceLookupApi({
      'data': {
        'id': 'record-1',
        'class_id': 'class-1',
        'date': '2026-07-31T00:00:00.000Z',
        'status': 'submitted',
        'notes': null,
        'attendance_entries': [
          {'student_id': 'student-1', 'status': 'present'},
        ],
      },
    });
    final operation = SyncOperation(
      id: 'queue-operation-2',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'record-1',
      data: const {
        'id': 'record-1',
        'class_id': 'class-1',
        'date': '2026-07-31',
        'status': 'submitted',
        'entries': <Map<String, String>>[
          {'student_id': 'student-1', 'status': 'absent'},
        ],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
    final queue = await makeQueue([operation]);

    expect(
      await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
      ).processQueue(),
      0,
    );

    expect(api.calls, ['GET /attendance/records/record-1']);
    expect(queue.all, hasLength(1));
    expect(queue.all.single.status, SyncStatus.conflicted);
    final retainedEntries =
        (queue.all.single.data['entries'] as List).cast<Map<String, dynamic>>();
    expect(retainedEntries, hasLength(1));
    expect(retainedEntries.single['student_id'], 'student-1');
    expect(retainedEntries.single['status'], 'absent');
  });

  test('[R101-1 preservation] a versioned offline correction reaches backend',
      () async {
    final api = _AttendanceLookupApi({
      'data': {
        'id': 'record-1',
        'class_id': 'class-1',
        'date': '2026-07-31T00:00:00.000Z',
        'status': 'submitted',
        'updated_at': '2026-07-31T08:00:00.000Z',
        'attendance_entries': [
          {'student_id': 'student-1', 'status': 'present'},
        ],
      },
    });
    final operation = SyncOperation(
      id: 'queue-operation-versioned-edit',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'record-1',
      data: const {
        'id': 'record-1',
        'class_id': 'class-1',
        'date': '2026-07-31',
        'status': 'submitted',
        '_base_updated_at': '2026-07-31T08:00:00.000Z',
        'entries': <Map<String, String>>[
          {'student_id': 'student-1', 'status': 'absent'},
        ],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
    final queue = await makeQueue([operation]);

    expect(
      await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
      ).processQueue(),
      1,
    );
    expect(api.calls, [
      'GET /attendance/records/record-1',
      'POST /sync/record/attendance_records',
    ]);
    expect(queue.all, isEmpty);
  });

  test(
      'Keep Mine attendance replay is sent on the chosen version, not parked '
      'again by the preflight', () async {
    final api = _AttendanceLookupApi({
      'data': {
        'id': 'record-1',
        'class_id': 'class-1',
        'date': '2026-07-31T00:00:00.000Z',
        'status': 'submitted',
        'updated_at': '2026-07-31T08:00:00.000Z',
        'attendance_entries': [
          {'student_id': 'student-1', 'status': 'present'},
        ],
      },
    });
    final queue = await makeQueue([
      SyncOperation(
        id: 'queue-operation-keep-mine',
        type: SyncOperationType.create,
        table: 'attendance_records',
        entityId: 'record-1',
        data: const {
          'id': 'record-1',
          'class_id': 'class-1',
          'date': '2026-07-31',
          'status': 'submitted',
          '_base_updated_at': '2026-07-31T07:00:00.000Z',
          'entries': <Map<String, String>>[
            {'student_id': 'student-1', 'status': 'absent'},
          ],
        },
        tenantId: 'tenant-1',
        userId: 'teacher-1',
        status: SyncStatus.conflicted,
      ),
    ]);

    await queue.markConflicted(
      'queue-operation-keep-mine',
      'changed on the server',
      server: const ServerVersion(updatedAt: '2026-07-31T08:00:00.000Z'),
    );
    expect(
      await queue.requeueConflictById(
        'queue-operation-keep-mine',
        userId: 'teacher-1',
        tenantId: 'tenant-1',
      ),
      isTrue,
    );
    final kept = queue.pending.single;
    expect(kept.data['_base_updated_at'], '2026-07-31T08:00:00.000Z');
    expect(
      kept.conflict.resolution!.serverVersion,
      '2026-07-31T08:00:00.000Z',
    );
    expect(kept.conflict.resolution!.resolvedBy, 'teacher-1');

    expect(
      await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
      ).processQueue(),
      1,
    );
    expect(api.calls, [
      'GET /attendance/records/record-1',
      'POST /sync/record/attendance_records',
    ]);
    expect(queue.all, isEmpty);
  });

  test('attendance create proceeds when the stable record is still absent',
      () async {
    final api = _AttendanceLookupApi({'data': null});
    final operation = SyncOperation(
      id: 'queue-operation-1',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'record-1',
      data: const {'id': 'record-1'},
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
    final queue = await makeQueue([operation]);

    expect(
      await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
      ).processQueue(),
      1,
    );

    expect(api.calls, [
      'GET /attendance/records/record-1',
      'POST /sync/record/attendance_records',
    ]);
  });

  test('[R102 preservation] a genuine other-device record conflicts and parks',
      () async {
    final api = _RandomIdAttendanceApi();
    final operation = SyncOperation(
      id: 'queue-operation-response-loss',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'stable-client-id',
      data: const {
        'id': 'stable-client-id',
        'class_id': 'class-1',
        'date': '2026-07-31',
        'status': 'submitted',
        'entries': <Map<String, String>>[
          {'student_id': 'student-1', 'status': 'present'},
        ],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
    final queue = await makeQueue([operation]);

    expect(
      await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
      ).processQueue(),
      0,
    );
    expect(api.calls, isNotEmpty);
    expect(api.calls, [
      'GET /attendance/records/stable-client-id',
      'GET /attendance/records',
    ]);
    expect(api.queries, hasLength(2));
    expect(api.queries.last, {
      'class_id': 'class-1',
      'date': '2026-07-31',
      'limit': 1,
    });
    expect(queue.conflictedCount, 1);
    expect(queue.all, hasLength(1));
    expect(queue.all.single.status, SyncStatus.conflicted);
    expect(
      api.calls.where(
        (call) => call == 'POST /sync/record/attendance_records',
      ),
      isEmpty,
    );
  });

  test('identical random-id response-loss commit is completed without replay',
      () async {
    final api = _RandomIdAttendanceApi(serverStatus: 'present');
    final operation = SyncOperation(
      id: 'queue-operation-identical',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'stable-client-id',
      data: const {
        'id': 'stable-client-id',
        'class_id': 'class-1',
        'date': '2026-07-31',
        'status': 'submitted',
        'entries': <Map<String, String>>[
          {'student_id': 'student-1', 'status': 'present'},
        ],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
    final queue = await makeQueue([operation]);

    expect(
      await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
      ).processQueue(),
      1,
    );
    expect(api.calls, isNotEmpty);
    expect(api.calls, [
      'GET /attendance/records/stable-client-id',
      'GET /attendance/records',
    ]);
    expect(queue.all, isEmpty);
  });

  test(
      '[R121-0] a versioned correction on an ONLINE-marked class reaches the '
      'backend instead of parking as a conflict', () async {
    // The 08:00 online bulk save created the row with a DB-generated id and
    // status 'completed'; the queued offline edit carries that row's real
    // updated_at as its base version, so the backend's timestamp comparison —
    // not this preflight — must decide whether it is stale.
    final api = _RandomIdAttendanceApi(parentStatus: 'completed');
    final operation = SyncOperation(
      id: 'queue-operation-online-marked-edit',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'stable-client-id',
      data: const {
        'id': 'stable-client-id',
        'class_id': 'class-1',
        'date': '2026-07-31',
        'status': 'submitted',
        '_base_updated_at': '2026-07-31T08:00:00.000Z',
        'entries': <Map<String, String>>[
          {'student_id': 'student-1', 'status': 'present'},
        ],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
    final queue = await makeQueue([operation]);

    expect(
      await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
      ).processQueue(),
      1,
    );
    expect(api.calls, [
      'GET /attendance/records/stable-client-id',
      'GET /attendance/records',
      'POST /sync/record/attendance_records',
    ]);
    expect(queue.all, isEmpty);
    expect(queue.conflictedCount, 0);
  });

  test(
      '[R121-0] an identical replay onto an ONLINE-marked class dedupes '
      "instead of conflicting on 'completed' vs 'submitted'", () async {
    // Same marks already on the server: the parent status differs only because
    // two server paths use two vocabularies for "roster finalised".
    final api = _RandomIdAttendanceApi(
      serverStatus: 'present',
      parentStatus: 'completed',
    );
    final operation = SyncOperation(
      id: 'queue-operation-online-marked-duplicate',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'stable-client-id',
      data: const {
        'id': 'stable-client-id',
        'class_id': 'class-1',
        'date': '2026-07-31',
        'status': 'submitted',
        'entries': <Map<String, String>>[
          {'student_id': 'student-1', 'status': 'present'},
        ],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
    final queue = await makeQueue([operation]);

    expect(
      await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
      ).processQueue(),
      1,
    );
    expect(api.calls, [
      'GET /attendance/records/stable-client-id',
      'GET /attendance/records',
    ]);
    expect(queue.all, isEmpty);
    expect(queue.conflictedCount, 0);
  });

  test(
      '[R121-0 preservation] a create-shaped replay onto a CHANGED '
      'online-marked class still parks', () async {
    // No base version → nothing on the device can tell whether replaying would
    // clobber the newer roster, so the conflict must survive the fix.
    final api = _RandomIdAttendanceApi(parentStatus: 'completed');
    final operation = SyncOperation(
      id: 'queue-operation-online-marked-blind',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'stable-client-id',
      data: const {
        'id': 'stable-client-id',
        'class_id': 'class-1',
        'date': '2026-07-31',
        'status': 'submitted',
        'entries': <Map<String, String>>[
          {'student_id': 'student-1', 'status': 'present'},
        ],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
    final queue = await makeQueue([operation]);

    expect(
      await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
      ).processQueue(),
      0,
    );
    expect(
      api.calls.where((c) => c == 'POST /sync/record/attendance_records'),
      isEmpty,
    );
    expect(queue.all.single.status, SyncStatus.conflicted);
  });

  test('absent natural-key record proceeds to normal replay', () async {
    final api = _RandomIdAttendanceApi(serverStatus: null);
    final operation = SyncOperation(
      id: 'queue-operation-absent',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'stable-client-id',
      data: const {
        'id': 'stable-client-id',
        'class_id': 'class-1',
        'date': '2026-07-31',
        'entries': <Map<String, String>>[
          {'student_id': 'student-1', 'status': 'present'},
        ],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
    final queue = await makeQueue([operation]);

    expect(
      await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
      ).processQueue(),
      1,
    );
    expect(api.calls, isNotEmpty);
    expect(api.calls, [
      'GET /attendance/records/stable-client-id',
      'GET /attendance/records',
      'POST /sync/record/attendance_records',
    ]);
    expect(queue.all, isEmpty);
  });
}
