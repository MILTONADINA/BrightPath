import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/attendance/data/attendance_snapshot_cache.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';
import '../../../core/offline/sync_service_test_helpers.dart';

const _tenant = '10000000-0000-4000-8000-000000000001';
const _teacher = '20000000-0000-4000-8000-000000000002';
const _classId = '30000000-0000-4000-8000-000000000003';
const _serverRecordId = '40000000-0000-4000-8000-000000000004';
const _presentStudent = '50000000-0000-4000-8000-000000000005';
const _absentStudent = '60000000-0000-4000-8000-000000000006';
const _commitVersion = '2026-08-14T09:00:00.000Z';
const _calendarDay = '2026-08-14';

const _roster = [
  AttendanceStudent(
    id: _presentStudent,
    name: 'First Batch',
    admissionNumber: 'FIRST',
  ),
  AttendanceStudent(
    id: _absentStudent,
    name: 'Failed Batch',
    admissionNumber: 'SECOND',
  ),
];

class _PartialCommitServer {
  int savePosts = 0;
  int replayPosts = 0;
  Map<String, dynamic>? record;

  Future<void> savePost(String path, Map<String, dynamic> body) async {
    expect(path, '/attendance/records/bulk');
    savePosts++;
    if (savePosts == 1) {
      final ids = (body['studentIds'] as List).cast<String>();
      record = {
        'id': _serverRecordId,
        'class_id': body['classId'],
        'date': '${body['date']}T00:00:00.000Z',
        'status': 'completed',
        'updated_at': _commitVersion,
        'attendance_entries': [
          for (final id in ids) {'student_id': id, 'status': body['status']},
        ],
      };
      return;
    }
    throw DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.connectionError,
      message: 'link dropped after first commit',
    );
  }

  Future<Object?> savePostWithResponse(
    String path,
    Map<String, dynamic> body,
  ) async {
    await savePost(path, body);
    return firstCommitResponse();
  }

  Object firstCommitResponse() => {
        'data': [
          {
            'attendance_record_id': _serverRecordId,
            'student_id': _presentStudent,
            'status': 'present',
            'updated_at': _commitVersion,
          },
        ],
      };
}

class _PartialCommitReplayApi extends ApiClient {
  _PartialCommitReplayApi(this.server) : super(storage: FakeSecureStorage());

  final _PartialCommitServer server;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    final record = server.record;
    if (path == '/attendance/records') {
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: {
          'data': {
            'data': [if (record != null) record],
          },
        } as T,
      );
    }
    if (record != null && path == '/attendance/records/${record['id']}') {
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: {'data': record} as T,
      );
    }
    throw DioException(
      requestOptions: RequestOptions(path: path),
      response: Response<void>(
        requestOptions: RequestOptions(path: path),
        statusCode: 404,
      ),
      type: DioExceptionType.badResponse,
    );
  }

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    expect(path, '/sync/record/attendance_records');
    final body = (data as Map).cast<String, dynamic>();
    expect(body['id'], _serverRecordId);
    expect(body['_base_updated_at'], _commitVersion);
    final serverVersion =
        DateTime.parse(server.record!['updated_at'] as String);
    final baseVersion = DateTime.parse(body['_base_updated_at'] as String);
    if (serverVersion.isAfter(baseVersion)) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        response: Response<void>(
          requestOptions: RequestOptions(path: path),
          statusCode: 409,
        ),
        type: DioExceptionType.badResponse,
      );
    }
    final entries = (body['entries'] as List).cast<Map<String, dynamic>>();
    expect(entries, hasLength(2));
    server.replayPosts++;
    server.record = {
      ...server.record!,
      'status': body['status'],
      'attendance_entries': entries,
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

Future<
    ({
      _PartialCommitServer server,
      SyncQueueManager queue,
      AttendanceSaveResult save,
    })> _saveAcrossPartialCommit() async {
  final server = _PartialCommitServer();
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  final saveService = AttendanceSaveService.withDeps(
    apiPost: server.savePost,
    apiPostWithResponse: server.savePostWithResponse,
    isOnline: () => true,
    enqueueSync: queue.enqueue,
    tenantIdProvider: () => _tenant,
    userIdProvider: () => _teacher,
    loadedCalendarDay: _calendarDay,
  );
  final save = await saveService.save(
    classId: _classId,
    students: _roster,
    attendance: const {
      _presentStudent: 'present',
      _absentStudent: 'absent',
    },
    baseUpdatedAt: attendanceAbsentCreateFence,
  );
  return (server: server, queue: queue, save: save);
}

void main() {
  test(
      '[R102 partial-commit regression] first bulk commits, second drops, '
      'then the full roster replays exactly once', () async {
    final fixture = await _saveAcrossPartialCommit();
    final server = fixture.server;
    final queue = fixture.queue;
    final save = fixture.save;

    expect(save.success, isTrue);
    expect(save.savedOffline, isTrue);
    expect(server.savePosts, 2);
    expect(queue.all, hasLength(1));
    expect(queue.all.single.tenantId, _tenant);
    expect(queue.all.single.userId, _teacher);
    expect(queue.all.single.entityId, _serverRecordId);
    expect(queue.all.single.data['id'], _serverRecordId);
    expect(queue.all.single.data['_base_updated_at'], _commitVersion);
    expect(queue.all.single.data['entries'], hasLength(2));

    final sync = SyncService(
      api: _PartialCommitReplayApi(server),
      queue: queue,
      currentTenantId: () => _tenant,
      currentUserId: () => _teacher,
      allowLegacyUnownedOperations: false,
    );
    expect(await sync.processQueue(), 1);
    expect(await sync.processQueue(), 0);
    expect(server.replayPosts, 1);
    expect(queue.all, isEmpty);
    final entries = (server.record!['attendance_entries'] as List)
        .cast<Map<String, dynamic>>();
    expect(entries, [
      {'student_id': _presentStudent, 'status': 'present'},
      {'student_id': _absentStudent, 'status': 'absent'},
    ]);
  });

  test(
      '[R102 preservation] a newer other-device edit still conflicts and parks',
      () async {
    final fixture = await _saveAcrossPartialCommit();
    final server = fixture.server;
    final queue = fixture.queue;
    server.record = {
      ...server.record!,
      'updated_at': '2026-08-14T09:05:00.000Z',
      'attendance_entries': const [
        {'student_id': _presentStudent, 'status': 'absent'},
      ],
    };

    final processed = await SyncService(
      api: _PartialCommitReplayApi(server),
      queue: queue,
      currentTenantId: () => _tenant,
      currentUserId: () => _teacher,
      allowLegacyUnownedOperations: false,
    ).processQueue();

    expect(processed, 0);
    expect(server.replayPosts, 0);
    expect(queue.all, hasLength(1));
    expect(queue.all.single.status, SyncStatus.conflicted);
    expect(queue.all.single.entityId, _serverRecordId);
    expect(queue.all.single.data['_base_updated_at'], _commitVersion);
    expect(server.record!['attendance_entries'], const [
      {'student_id': _presentStudent, 'status': 'absent'},
    ]);
  });
}
