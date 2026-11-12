import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/attendance/data/attendance_pending_overlay.dart';
import 'package:brightpath/features/attendance/data/attendance_roster_cache.dart';
import 'package:brightpath/features/attendance/data/attendance_roster_loader.dart';
import 'package:brightpath/features/attendance/data/attendance_snapshot_cache.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_secure_storage.dart';

const _tenant = 'tenant-a';
const _teacher = 'teacher-a';
const _classId = '30000000-0000-4000-8000-000000000003';
const _studentA = 'aaaaaaaa-1111-4111-8111-111111111111';
const _studentB = 'bbbbbbbb-2222-4222-8222-222222222222';

class _OfflineRosterApi extends ApiClient {
  _OfflineRosterApi() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    throw DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.connectionError,
    );
  }
}

class _AttendanceReplayApi extends ApiClient {
  _AttendanceReplayApi() : super(storage: FakeSecureStorage());

  final List<Map<String, dynamic>> posts = [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (path == '/attendance/records') {
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: <dynamic>[] as T,
      );
    }
    throw DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.badResponse,
      response: Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 404,
      ),
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add(Map<String, dynamic>.from(data as Map));
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      '[R101 attendance regression] a queued roster from an earlier app version '
      'stays visible on reopen and is locked, never sent or dropped', () async {
    final database = AppDatabase(NativeDatabase.memory());
    addTearDown(database.close);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final today = DateTime.now().toIso8601String().split('T').first;
    await cacheAttendanceRoster(
      database.studentsDao,
      _tenant,
      _classId,
      const [
        {
          'id': _studentA,
          'first_name': 'Amina',
          'last_name': 'First',
          'admission_number': 'A1',
        },
        {
          'id': _studentB,
          'first_name': 'Biko',
          'last_name': 'Second',
          'admission_number': 'B2',
        },
      ],
    );
    await cacheAttendanceSnapshot(
      database.attendanceDao,
      _tenant,
      _classId,
      today,
      const AttendanceDailySnapshot(
        baseUpdatedAt: '2026-08-14T07:00:00.000Z',
        studentStatuses: {_studentA: 'present', _studentB: 'present'},
      ),
    );

    // Feature 01 FR-002: a new offline save is refused, so it adds nothing.
    final refused = await AttendanceSaveService.withDeps(
      post: (_, __) async => fail('offline save must not call the API'),
      isOnline: () => false,
    ).save(roster: null, attendance: const {}, intentId: 'intent-1');
    expect(refused.success, isFalse);
    expect(queue.pending, isEmpty);

    // A roster queued by an earlier app version is still on the device.
    await queue.enqueue(
      SyncOperation(
        id: 'earlier-op',
        type: SyncOperationType.create,
        table: 'attendance_records',
        entityId: 'attendance-$_classId-$today',
        tenantId: _tenant,
        userId: _teacher,
        data: {
          'class_id': _classId,
          'date': today,
          'entries': const [
            {'student_id': _studentA, 'status': 'absent'},
            {'student_id': _studentB, 'status': 'late'},
          ],
        },
      ),
    );

    final reopened = await loadAttendanceRoster(
      api: _OfflineRosterApi(),
      dao: database.studentsDao,
      attendanceDao: database.attendanceDao,
      tenantId: _tenant,
      classId: _classId,
      calendarDay: today,
      userId: _teacher,
      pendingOperations: () => queue.all,
    );
    expect(reopened.students, hasLength(2));
    expect(reopened.studentStatuses, {
      _studentA: 'absent',
      _studentB: 'late',
    });

    // Feature 39 FR-003: no profile enables the generic attendance write, so
    // the drain locks it with recovery instead of sending or dropping it.
    final api = _AttendanceReplayApi();
    final processed = await SyncService(
      api: api,
      queue: queue,
      currentTenantId: () => _tenant,
      currentUserId: () => _teacher,
    ).processQueue(force: true);
    expect(processed, 0);
    expect(api.posts, isEmpty);
    expect(queue.all, hasLength(1));
    expect(_queuedStatuses(queue.all.single), {
      _studentA: 'absent',
      _studentB: 'late',
    });
  });

  test('[R101 attendance preservation] another owner never overlays the cache',
      () {
    final foreign = SyncOperation(
      id: 'foreign-op',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'attendance-id',
      tenantId: _tenant,
      userId: 'teacher-b',
      data: const {
        'class_id': _classId,
        'date': '2026-08-14',
        'entries': [
          {'student_id': _studentA, 'status': 'absent'},
        ],
      },
    );
    final visible = overlayPendingAttendanceStatuses(
      studentStatuses: const {_studentA: 'present'},
      operations: [foreign],
      tenantId: _tenant,
      userId: _teacher,
      classId: _classId,
      date: '2026-08-14',
    );
    expect(visible, hasLength(1));
    expect(visible, {_studentA: 'present'});
  });
}

Map<String, String> _queuedStatuses(SyncOperation operation) =>
    _dataStatuses(operation.data);

Map<String, String> _dataStatuses(Map<String, dynamic> data) => {
      for (final entry in data['entries'] as List)
        (entry as Map)['student_id'] as String: entry['status'] as String,
    };
