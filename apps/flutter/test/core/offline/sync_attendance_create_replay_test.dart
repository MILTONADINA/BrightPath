import 'package:brightpath/core/offline/sync_operation.dart';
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
    final service = SyncService(api: api, queue: queue);

    expect(await service.processQueue(), 1);

    expect(api.calls, ['GET /attendance/records/record-1']);
    expect(queue.all, isEmpty);
  });

  test('later offline attendance correction is not mistaken for the old save',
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

    expect(await SyncService(api: api, queue: queue).processQueue(), 1);

    expect(api.calls, [
      'GET /attendance/records/record-1',
      'POST /sync/record/attendance_records',
    ]);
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

    expect(await SyncService(api: api, queue: queue).processQueue(), 1);

    expect(api.calls, [
      'GET /attendance/records/record-1',
      'POST /sync/record/attendance_records',
    ]);
  });
}
