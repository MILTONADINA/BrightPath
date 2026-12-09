import 'dart:io' show SocketException;

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/cache_refresh_contract.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/core/time/tenant_clock_provider.dart';
import 'package:brightpath/features/attendance/data/attendance_roster_cache.dart';
import 'package:brightpath/features/attendance/data/attendance_roster_loader.dart';
import 'package:brightpath/features/attendance/data/attendance_snapshot_cache.dart';
import 'package:brightpath/features/attendance/screens/attendance_marking_body.dart';
import 'package:dio/dio.dart';
import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_secure_storage.dart';

const _calendarDay = '2026-08-12';
final _tenantClock = TenantClock(
  'Africa/Nairobi',
  instant: () => DateTime.utc(2026, 8, 12, 12),
);

class _TeacherAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

class _OfflineApi extends ApiClient {
  _OfflineApi() : super(storage: FakeSecureStorage());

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

class _SwitchableRosterApi extends ApiClient {
  _SwitchableRosterApi() : super(storage: FakeSecureStorage());

  bool offline = false;
  Map<String, dynamic>? attendanceRecord;

  /// How the unreachable network fails. Defaults to dio's typed connection
  /// error; a test overrides it with the mid-response reset dio leaves as
  /// [DioExceptionType.unknown].
  DioException Function(String path) offlineFailure = (path) => DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (offline) {
      throw offlineFailure(path);
    }
    final data = path == '/students'
        ? <Map<String, dynamic>>[
            {
              'id': 'aaaaaaaa-1111-4111-8111-111111111111',
              'first_name': 'Amara',
              'last_name': 'Okafor',
              'admission_number': 'ADM-001',
            },
          ]
        : attendanceRecord == null
            ? <Map<String, dynamic>>[]
            : [attendanceRecord!];
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T,
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('successful roster fetch is persisted for the next offline load',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _SwitchableRosterApi()
      ..attendanceRecord = {
        'updated_at': '2026-07-31T07:00:00.000Z',
        'attendance_entries': [
          {
            'student_id': 'aaaaaaaa-1111-4111-8111-111111111111',
            'status': 'present',
          },
        ],
      };

    final live = await loadAttendanceRoster(
      api: api,
      dao: db.studentsDao,
      attendanceDao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      calendarDay: _calendarDay,
    );
    expect(live.students.single.name, 'Amara Okafor');

    api.offline = true;
    final cached = await loadAttendanceRoster(
      api: api,
      dao: db.studentsDao,
      attendanceDao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      calendarDay: _calendarDay,
    );
    expect(cached.students.single.admissionNumber, 'ADM-001');
  });

  test('a mid-response connection reset still serves the cached roster',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _SwitchableRosterApi()
      ..attendanceRecord = {
        'updated_at': '2026-07-31T07:00:00.000Z',
        'attendance_entries': const <Map<String, dynamic>>[],
      };

    await loadAttendanceRoster(
      api: api,
      dao: db.studentsDao,
      attendanceDao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      calendarDay: _calendarDay,
    );

    // A carrier RST / handover drop after the request headers go out escapes
    // dio's SocketException handler, so dio hands the app a bare
    // DioExceptionType.unknown. That is a 3G teacher, not a server answer:
    // the cached roster must still open so the class can be marked offline.
    api.offline = true;
    api.offlineFailure = (path) => DioException(
          requestOptions: RequestOptions(path: path),
          type: DioExceptionType.unknown,
          error: const SocketException('Connection reset by peer'),
        );

    final cached = await loadAttendanceRoster(
      api: api,
      dao: db.studentsDao,
      attendanceDao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      calendarDay: _calendarDay,
    );

    expect(cached.students.single.admissionNumber, 'ADM-001');
    expect(cached.baseUpdatedAt, '2026-07-31T07:00:00.000Z');
  });

  test('an unknown Dio failure that is not a socket drop still surfaces',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _SwitchableRosterApi();

    await loadAttendanceRoster(
      api: api,
      dao: db.studentsDao,
      attendanceDao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      calendarDay: _calendarDay,
    );

    api.offline = true;
    api.offlineFailure = (path) => DioException(
          requestOptions: RequestOptions(path: path),
          type: DioExceptionType.unknown,
          error: const FormatException('bad payload'),
        );

    await expectLater(
      loadAttendanceRoster(
        api: api,
        dao: db.studentsDao,
        attendanceDao: db.attendanceDao,
        tenantId: 'tenant-1',
        classId: 'class-1',
        calendarDay: _calendarDay,
      ),
      throwsA(isA<DioException>()),
    );
  });

  test('cold-offline load retains the authoritative daily base version',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _SwitchableRosterApi()
      ..attendanceRecord = {
        'id': 'cccccccc-3333-4333-8333-333333333333',
        'class_id': 'class-1',
        'updated_at': '2026-07-31T08:00:00.000Z',
        'attendance_entries': [
          {
            'student_id': 'aaaaaaaa-1111-4111-8111-111111111111',
            'status': 'absent',
          },
        ],
      };

    final live = await loadAttendanceRoster(
      api: api,
      dao: db.studentsDao,
      attendanceDao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      calendarDay: _calendarDay,
    );
    expect(live.baseUpdatedAt, '2026-07-31T08:00:00.000Z');

    api.offline = true;
    final cached = await loadAttendanceRoster(
      api: api,
      dao: db.studentsDao,
      attendanceDao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      calendarDay: _calendarDay,
    );
    expect(cached.baseUpdatedAt, '2026-07-31T08:00:00.000Z');
    expect(
      cached.studentStatuses['aaaaaaaa-1111-4111-8111-111111111111'],
      'absent',
    );
  });

  test('authoritative no-record result permits the first offline marking',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _SwitchableRosterApi();

    final live = await loadAttendanceRoster(
      api: api,
      dao: db.studentsDao,
      attendanceDao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      calendarDay: _calendarDay,
    );
    expect(live.baseUpdatedAt, attendanceAbsentCreateFence);
    expect(live.studentStatuses, isEmpty);

    api.offline = true;
    final cached = await loadAttendanceRoster(
      api: api,
      dao: db.studentsDao,
      attendanceDao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      calendarDay: _calendarDay,
    );

    expect(cached.students.single.name, 'Amara Okafor');
    expect(cached.baseUpdatedAt, attendanceAbsentCreateFence);
    expect(cached.studentStatuses, isEmpty);
  });

  test('[R101 cache I5] pre-upgrade known-absent marker remains readable',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    const today = _calendarDay;
    await cacheAttendanceRoster(
      db.studentsDao,
      'tenant-1',
      'class-1',
      const [
        {
          'id': 'aaaaaaaa-1111-4111-8111-111111111111',
          'first_name': 'Legacy',
          'last_name': 'Marker',
        },
      ],
    );
    await db.attendanceDao.upsertFromApi([
      CachedAttendanceRecordsCompanion(
        id: const Value('daily:tenant-1:class-1:$today'),
        data: const Value('{"known_absent":true}'),
        tenantId: const Value('tenant-1'),
        syncedAt: Value(DateTime.utc(2026, 8, 11)),
      ),
    ]);

    final migrated = await readCachedAttendanceSnapshot(
      db.attendanceDao,
      'tenant-1',
      'class-1',
      today,
    );

    expect(migrated, isA<AttendanceDailySnapshot>());
    expect(migrated!.baseUpdatedAt, attendanceAbsentCreateFence);
    expect(migrated.studentStatuses, isEmpty);
    expect(migrated.studentStatuses.length, 0);

    final offline = await loadAttendanceRoster(
      api: _OfflineApi(),
      dao: db.studentsDao,
      attendanceDao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      calendarDay: today,
    );
    expect(offline.students, hasLength(1));
    expect(offline.students.single.name, 'Legacy Marker');
    expect(offline.baseUpdatedAt, attendanceAbsentCreateFence);
    expect(offline.studentStatuses, isEmpty);
  });

  test('[R101 cache I5 preservation] invalid legacy fence stays unavailable',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    const date = '2026-08-12';
    await db.attendanceDao.upsertFromApi([
      CachedAttendanceRecordsCompanion(
        id: const Value('daily:tenant-1:class-1:$date'),
        data: const Value(
          '{"known_absent":true,"create_fence":"invalid-fence"}',
        ),
        tenantId: const Value('tenant-1'),
        syncedAt: Value(DateTime.utc(2026, 8, 11)),
      ),
    ]);

    final rejected = await readCachedAttendanceSnapshot(
      db.attendanceDao,
      'tenant-1',
      'class-1',
      date,
    );

    expect(rejected, null);
    final stored = await db.attendanceDao.getAllForTenant('tenant-1');
    expect(stored, hasLength(1));
    expect(stored.single.data, contains('invalid-fence'));
  });

  test('[R101 cache I1] failed attendance refresh preserves cached content',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    const date = '2026-08-12';
    await cacheAttendanceSnapshot(
      db.attendanceDao,
      'tenant-1',
      'class-1',
      date,
      const AttendanceDailySnapshot(
        baseUpdatedAt: '2026-08-12T07:00:00.000Z',
        studentStatuses: {
          'cached-student': 'present',
        },
      ),
    );

    final loadToken = beginScopedCacheLoad(
      'attendance:tenant-1:class-1:$date',
    );
    addTearDown(loadToken.invalidate);
    final outcome = await applyAttendanceSnapshotResponse(
      dao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      date: date,
      requestSucceeded: false,
      serverSnapshot: const AttendanceDailySnapshot(
        baseUpdatedAt: '2026-08-12T08:00:00.000Z',
        studentStatuses: {'untrusted-student': 'absent'},
      ),
      loadToken: loadToken,
    );
    final cached = await readCachedAttendanceSnapshot(
      db.attendanceDao,
      'tenant-1',
      'class-1',
      date,
    );

    expect(outcome, CacheApplyOutcome.ignoredFailedRequest);
    expect(cached, isA<AttendanceDailySnapshot>());
    expect(cached!.studentStatuses, hasLength(1));
    expect(cached.studentStatuses, {'cached-student': 'present'});
    expect(cached.baseUpdatedAt, '2026-08-12T07:00:00.000Z');
  });

  test('[R101 cache I4] superseded attendance load cannot overwrite cache',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    const date = '2026-08-12';
    await cacheAttendanceSnapshot(
      db.attendanceDao,
      'tenant-1',
      'class-1',
      date,
      const AttendanceDailySnapshot(
        baseUpdatedAt: '2026-08-12T09:00:00.000Z',
        studentStatuses: {'new-owner-student': 'late'},
      ),
    );
    final stale = beginScopedCacheLoad(
      'attendance:tenant-1:class-1:$date',
    );
    final current = beginScopedCacheLoad(
      'attendance:tenant-1:class-1:$date',
    );
    addTearDown(stale.invalidate);
    addTearDown(current.invalidate);

    final outcome = await applyAttendanceSnapshotResponse(
      dao: db.attendanceDao,
      tenantId: 'tenant-1',
      classId: 'class-1',
      date: date,
      requestSucceeded: true,
      serverSnapshot: const AttendanceDailySnapshot(
        baseUpdatedAt: '2026-08-12T06:00:00.000Z',
        studentStatuses: {'stale-student': 'absent'},
      ),
      loadToken: stale,
    );
    final cached = await readCachedAttendanceSnapshot(
      db.attendanceDao,
      'tenant-1',
      'class-1',
      date,
    );

    expect(outcome, CacheApplyOutcome.ignoredStaleLoad);
    expect(cached!.studentStatuses, hasLength(1));
    expect(cached.studentStatuses, {'new-owner-student': 'late'});
    expect(cached.baseUpdatedAt, '2026-08-12T09:00:00.000Z');
  });

  test('roster-only cache refuses an unsafe cold-offline attendance save',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    await cacheAttendanceRoster(
      db.studentsDao,
      'tenant-1',
      'class-1',
      const [
        {
          'id': 'aaaaaaaa-1111-4111-8111-111111111111',
          'first_name': 'Amara',
          'last_name': 'Okafor',
        },
      ],
    );

    expect(
      () => loadAttendanceRoster(
        api: _OfflineApi(),
        dao: db.studentsDao,
        attendanceDao: db.attendanceDao,
        tenantId: 'tenant-1',
        classId: 'class-1',
        calendarDay: _calendarDay,
      ),
      throwsA(isA<StateError>()),
    );
  });

  test('clinic refresh cannot erase roster membership or shared student',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    const studentId = 'aaaaaaaa-1111-4111-8111-111111111111';
    await cacheAttendanceRoster(
      db.studentsDao,
      'tenant-1',
      'class-1',
      [
        {
          'id': studentId,
          'first_name': 'Amara',
          'last_name': 'Okafor',
        },
      ],
    );
    // Clinic writes the same primary-key row but deliberately leaves classId
    // absent; the typed discriminator must survive that shared-cache upsert.
    await db.studentsDao.upsertFromApi([
      const CachedStudentsCompanion(
        id: Value(studentId),
        data: Value('{"id":"$studentId","name":"Amara Okafor"}'),
        tenantId: Value('tenant-1'),
      ),
    ]);
    expect(
      await readCachedAttendanceRoster(
        db.studentsDao,
        'tenant-1',
        'class-1',
      ),
      hasLength(1),
    );

    // Removing the student from this roster clears membership, but the nurse's
    // generic cached row remains searchable instead of being deleted.
    await cacheAttendanceRoster(
      db.studentsDao,
      'tenant-1',
      'class-1',
      const [],
    );
    expect(
      await readCachedAttendanceRoster(
        db.studentsDao,
        'tenant-1',
        'class-1',
      ),
      isEmpty,
    );
    expect(await db.studentsDao.getAllForTenant('tenant-1'), hasLength(1));
  });

  testWidgets('offline cached roster mounts rows and attendance save bar',
      (tester) async {
    tester.view.physicalSize = const Size(800, 1400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    await cacheAttendanceRoster(
      db.studentsDao,
      'tenant-1',
      'class-1',
      [
        {
          'id': 'aaaaaaaa-1111-4111-8111-111111111111',
          'first_name': 'Amara',
          'last_name': 'Okafor',
          'admission_number': 'ADM-001',
        },
      ],
    );
    const today = _calendarDay;
    await cacheAttendanceSnapshot(
      db.attendanceDao,
      'tenant-1',
      'class-1',
      today,
      const AttendanceDailySnapshot(
        baseUpdatedAt: '2026-07-31T08:00:00.000Z',
        studentStatuses: {
          'aaaaaaaa-1111-4111-8111-111111111111': 'present',
        },
      ),
    );
    await cacheAttendanceRoster(
      db.studentsDao,
      'tenant-1',
      'another-class',
      [
        {
          'id': 'bbbbbbbb-2222-4222-8222-222222222222',
          'first_name': 'Wrong',
          'last_name': 'Class',
          'admission_number': 'OTHER',
        },
      ],
    );

    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          apiClientProvider.overrideWithValue(_OfflineApi()),
          studentsDaoProvider.overrideWithValue(db.studentsDao),
          attendanceDaoProvider.overrideWithValue(db.attendanceDao),
          authProvider.overrideWith(_TeacherAuth.new),
          tenantClockProvider.overrideWithValue(_tenantClock),
          isOnlineProvider.overrideWithValue(false),
          syncQueueProvider.overrideWithValue(queue),
          syncStateProvider.overrideWithValue(
            const SyncState(pendingCount: 0, failedCount: 0),
          ),
        ],
        child: const MaterialApp(
          home: Scaffold(
            body: AttendanceMarkingBody(
              classId: 'class-1',
              className: 'Grade 5',
              studentCount: 1,
            ),
          ),
        ),
      ),
    );
    // A successful body contains live Material animations, so pumpAndSettle
    // can wait forever even after the asynchronous roster load has completed.
    // Bound the proof on the actual loading indicator instead.
    for (var frame = 0; frame < 30; frame++) {
      await tester.pump();
      if (find.byType(CircularProgressIndicator).evaluate().isEmpty) break;
    }
    expect(find.byType(CircularProgressIndicator), findsNothing);

    expect(find.text('Failed to load students'), findsNothing);
    expect(find.text('Amara Okafor'), findsOneWidget);
    expect(find.text('Wrong Class'), findsNothing);
    // This bar was previously unreachable on an offline cold roster load.
    expect(find.text('Save Attendance'), findsOneWidget);
  });
}
