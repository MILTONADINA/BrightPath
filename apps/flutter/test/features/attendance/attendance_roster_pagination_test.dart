// R100: the attendance roster loader issued ONE `/students?limit=100` call with
// no pagination, so a class of 101+ students lost everyone past the hundredth —
// they never appeared in the marking UI and could not be marked present or
// absent. The truncated roster was then written to the offline cache, so the
// loss persisted into the next offline session.
//
// R99 fixed exactly this shape in the grades assessment loader and left the
// attendance twin untouched; these tests lock the attendance side.

import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/snapshot_materialization_limit.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/features/attendance/data/attendance_roster_cache.dart';
import 'package:brightpath/features/attendance/data/attendance_roster_loader.dart';

import '../../helpers/fake_secure_storage.dart';

const _calendarDay = '2026-08-14';

String _uuid(int i) =>
    '00000000-0000-4000-8000-${i.toString().padLeft(12, '0')}';

/// Serves a 101-student class across two pages, and today's snapshot.
class _PagedRosterApi extends ApiClient {
  _PagedRosterApi({this.totalStudents = 101})
      : super(storage: FakeSecureStorage());

  final int totalStudents;
  final List<Map<String, dynamic>?> studentQueries = [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (path != '/students') {
      // Attendance snapshot for the day — no record yet.
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: {'success': true, 'data': <dynamic>[]} as T,
      );
    }
    studentQueries.add(queryParameters);
    final page = (queryParameters?['page'] ?? 1) as int;
    final limit = (queryParameters?['limit'] ?? 100) as int;
    final start = (page - 1) * limit;
    final end = (start + limit).clamp(0, totalStudents);
    final rows = [
      for (var i = start; i < end; i++)
        {
          'id': _uuid(i),
          'first_name': 'Student',
          'last_name': '$i',
          'admission_number': 'ADM-$i',
        },
    ];
    // The REAL wire shape. students.controller.ts findAll returns
    // `{ success, data: <bare array>, meta }` (F-043) and the global
    // ResponseInterceptor passes any object carrying `success` straight
    // through — so `meta` sits at the TOP level, not nested under `data`.
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: {
        'success': true,
        'data': rows,
        'meta': {
          'page': page,
          'limit': limit,
          'total': totalStudents,
          'hasMore': end < totalStudents,
        },
      } as T,
    );
  }
}

Future<AttendanceRosterLoad> _load(
  _PagedRosterApi api,
  AppDatabase db, {
  int? maxRows,
}) =>
    loadAttendanceRoster(
      api: api,
      dao: db.studentsDao,
      attendanceDao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      calendarDay: _calendarDay,
      maxRows: maxRows ?? defaultSnapshotMaterializationMaxRows,
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late AppDatabase db;

  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() => db.close());

  test('loads every student in a class larger than one page', () async {
    final api = _PagedRosterApi(totalStudents: 101);

    final load = await _load(api, db);

    expect(load.calendarDay, _calendarDay);

    // Pre-fix this was 100 — student 101 could never be marked.
    expect(load.students, hasLength(101));
    expect(load.students.last.admissionNumber, 'ADM-100');
    // `limit` is the page size, so the loader must ask for page 2.
    expect(
      api.studentQueries.map((q) => q?['page']).toList(),
      [1, 2],
    );
  });

  test('caches the FULL roster so the offline session is not truncated',
      () async {
    final api = _PagedRosterApi(totalStudents: 101);

    await _load(api, db);
    // Read back through the same path the offline fallback uses.
    final cached = await readCachedAttendanceRoster(
      db.studentsDao,
      'tenant-1',
      'class-1',
    );

    expect(cached, hasLength(101));
  });

  test('stops at one request when the server reports no more pages', () async {
    final api = _PagedRosterApi(totalStudents: 30);

    final load = await _load(api, db);

    expect(load.students, hasLength(30));
    expect(api.studentQueries, hasLength(1));
  });

  test('accepts an attendance roster exactly at its ceiling', () async {
    final load = await _load(
      _PagedRosterApi(totalStudents: 100),
      db,
      maxRows: 100,
    );

    expect(load.students, hasLength(100));
  });

  test('fails before caching an attendance roster over its ceiling', () async {
    await expectLater(
      _load(_PagedRosterApi(totalStudents: 101), db, maxRows: 100),
      throwsA(
        isA<SnapshotMaterializationLimitExceeded>()
            .having((error) => error.maxRows, 'maxRows', 100)
            .having((error) => error.attemptedRows, 'attemptedRows', 101),
      ),
    );
    expect(
      await readCachedAttendanceRoster(
        db.studentsDao,
        'tenant-1',
        'class-1',
      ),
      isEmpty,
    );
  });
}
