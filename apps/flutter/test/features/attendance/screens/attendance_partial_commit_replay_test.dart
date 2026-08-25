import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

const _tenant = '10000000-0000-4000-8000-000000000001';
const _teacher = '20000000-0000-4000-8000-000000000002';
const _classId = '30000000-0000-4000-8000-000000000003';
const _presentStudent = '50000000-0000-4000-8000-000000000005';
const _absentStudent = '60000000-0000-4000-8000-000000000006';

const _roster = [
  AttendanceStudent(
    id: _presentStudent,
    name: 'First student',
    admissionNumber: 'FIRST',
  ),
  AttendanceStudent(
    id: _absentStudent,
    name: 'Second student',
    admissionNumber: 'SECOND',
  ),
];

void main() {
  test('the online effect is one indivisible full-roster request', () async {
    final posts = <Map<String, dynamic>>[];
    final queued = <SyncOperation>[];
    final result = await AttendanceSaveService.withDeps(
      apiPost: (path, body) async {
        expect(path, '/sync/record/attendance_records');
        posts.add(body);
      },
      isOnline: () => true,
      enqueueSync: (operation) async => queued.add(operation),
      tenantIdProvider: () => _tenant,
      userIdProvider: () => _teacher,
      loadedCalendarDay: '2026-08-14',
    ).save(
      classId: _classId,
      students: _roster,
      attendance: const {
        _presentStudent: 'present',
        _absentStudent: 'absent',
      },
    );

    expect(result.success, isTrue);
    expect(posts, hasLength(1));
    expect(posts.single['entries'], [
      {'student_id': _presentStudent, 'status': 'present'},
      {'student_id': _absentStudent, 'status': 'absent'},
    ]);
    expect(queued, isEmpty);
  });

  test('a lost atomic response queues exactly the same full roster', () async {
    Map<String, dynamic>? attempted;
    final queued = <SyncOperation>[];
    final result = await AttendanceSaveService.withDeps(
      apiPost: (path, body) async {
        attempted = Map<String, dynamic>.from(body);
        throw DioException(
          requestOptions: RequestOptions(path: path),
          type: DioExceptionType.connectionError,
        );
      },
      isOnline: () => true,
      enqueueSync: (operation) async => queued.add(operation),
      tenantIdProvider: () => _tenant,
      userIdProvider: () => _teacher,
      loadedCalendarDay: '2026-08-14',
    ).save(
      classId: _classId,
      students: _roster,
      attendance: const {
        _presentStudent: 'present',
        _absentStudent: 'absent',
      },
    );

    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    expect(queued, hasLength(1));
    expect(queued.single.data, attempted);
    expect(queued.single.tenantId, _tenant);
    expect(queued.single.userId, _teacher);
  });
}
