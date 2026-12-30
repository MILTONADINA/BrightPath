// test/features/attendance/screens/attendance_marking_body_coverage_test.dart
//
// Coverage-focused widget tests for AttendanceMarkingBody
// (lib/features/attendance/screens/attendance_marking_body.dart).
//
// The sibling test (attendance_marking_body_test.dart) only reaches the ERROR
// state, because it uses the real ApiClient whose network GET always fails in
// the test environment. This file injects a fake ApiClient that returns canned
// enrollment data, so the *success / data* branches are exercised:
//   - _loadStudents success path (parses students, seeds all-present map)
//   - build() data branch: AttendanceHeader + AttendanceSearchBar + ListView +
//     AttendanceSaveBar all rendered
//   - AttendanceSearchBar.onChanged → _searchQuery → _filteredStudents filter
//   - AttendanceStudentRow.onToggle → flips a student to absent (ABSENT badge,
//     present/absent counts recompute)
//   - the empty-class branch (GET returns []) → empty ListView, 0/0 counts
//   - _save() flow through AttendanceSaveService (online success) → snackbar +
//     onSaved callback invoked
//
// All providers that would otherwise touch the network, secure storage, the
// sync queue, or Supabase are overridden with in-memory fakes:
//   - apiClientProvider → a fake ApiClient (super(storage: FakeSecureStorage))
//   - isOnlineProvider  → true
//   - syncStateProvider → a fixed SyncState
//   - syncQueueProvider → a real SyncQueueManager backed by FakeSecureStorage
//   - authProvider      → a fake AuthNotifier returning a fixed AuthState
//                         (so build() never calls Supabase.instance)

import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_conflict_refresh.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/ux/semantic_status_badge.dart';
import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/core/time/tenant_clock_provider.dart';
import 'package:brightpath/features/attendance/screens/attendance_marking_body.dart';

import '../../../core/offline/sync_service_test_helpers.dart';
import '../../../helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

/// Fake ApiClient that returns canned GET data and records POSTs. Subclasses
/// ApiClient with FakeSecureStorage so no platform channel or real network is
/// ever touched.
class _FakeApiClient extends ApiClient {
  _FakeApiClient({
    this.enrollments = const <dynamic>[],
  }) : super(storage: FakeSecureStorage());

  /// Returned (as the response body) for the enrollments GET.
  final List<dynamic> enrollments;

  /// Returned for the attendance-records GET. Set per test after
  /// construction (see the conflict-refresh case), never at construction.
  dynamic attendanceRecords = const <dynamic>[];

  /// Returned for GET /attendance/policies/current.
  Map<String, dynamic> attendancePolicy = const {
    'configuration': {
      'sessions': [
        {'id': 'session-1'},
      ],
      'statuses': ['PRESENT', 'ABSENT'],
    },
  };

  /// Returned for POST /attendance/configured-sessions.
  Map<String, dynamic> configuredSession = const {
    'id': 'session-1',
    'roster_version': 1,
    'policy_version_id': 'policy-1',
    'status': 'open',
  };

  /// Returned for GET /attendance/configured-sessions/{id}/roster.
  List<dynamic> configuredRoster = const <dynamic>[
    <String, dynamic>{
      'learner_id': 'aaaaaaaa-1111-4111-8111-111111111111',
      'status': 'UNMARKED',
    },
    <String, dynamic>{
      'learner_id': 'bbbbbbbb-2222-4222-8222-222222222222',
      'status': 'UNMARKED',
    },
  ];

  /// When non-null, the attendance-records GET throws this instead of
  /// answering — the offline/transport failure a conflict refresh can hit.
  Object? attendanceRecordsError;

  /// Recorded POSTs (the bulk attendance writes).
  final List<({String path, dynamic data})> posts = [];
  final List<({String path, Map<String, dynamic>? query})> gets = [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    gets.add((path: path, query: queryParameters));
    if (path == '/attendance/records' && attendanceRecordsError != null) {
      throw attendanceRecordsError!;
    }
    Object? data;
    if (path == '/students') {
      data = enrollments;
    } else if (path == '/attendance/records') {
      data = attendanceRecords;
    } else if (path == '/attendance/policies/current') {
      data = attendancePolicy;
    } else if (RegExp(r'^/attendance/configured-sessions/[^/]+/roster$')
        .hasMatch(path)) {
      data = <String, dynamic>{
        'data': configuredRoster,
        'meta': {'hasMore': false},
      };
    } else {
      data = const <dynamic>[];
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T,
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add((path: path, data: data));
    Object? responseData;
    if (path == '/attendance/configured-sessions') {
      responseData = configuredSession;
    } else {
      responseData = const <dynamic>[];
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: responseData as T,
    );
  }
}

/// Fake AuthNotifier returning a fixed AuthState so build() never reaches
/// Supabase.instance. AttendanceSaveService reads `ref.read(authProvider)`.
class _FakeAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: 'teacher-a',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-14T00:00:00Z',
        ),
        roles: ['teacher'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/// Two flat GET /students rows (STUDENTS_LIST_SELECT projection) in the shape
/// AttendanceMarkingBody._loadStudents parses. Ids are real UUIDs — the body
/// drops non-UUID rows (they could never satisfy the sync replay's @IsUUID).
List<dynamic> _twoStudents() => <dynamic>[
      <String, dynamic>{
        'id': 'aaaaaaaa-1111-4111-8111-111111111111',
        'first_name': 'Amara',
        'last_name': 'Okafor',
        'admission_number': 'ADM-001',
      },
      <String, dynamic>{
        'id': 'bbbbbbbb-2222-4222-8222-222222222222',
        'first_name': 'Biko',
        'last_name': 'Mensah',
        'admission_number': 'ADM-002',
      },
    ];

/// Builds the widget under a ProviderScope with all collaborators faked.
Widget _buildBody({
  required _FakeApiClient api,
  required SyncQueueManager queue,
  void Function(int, int)? onSaved,
  bool useSafeArea = false,
  TenantClock? tenantClock,
}) {
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  return ProviderScope(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      studentsDaoProvider.overrideWithValue(db.studentsDao),
      attendanceDaoProvider.overrideWithValue(db.attendanceDao),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
      syncQueueProvider.overrideWithValue(queue),
      authProvider.overrideWith(_FakeAuthNotifier.new),
      if (tenantClock != null)
        tenantClockProvider.overrideWithValue(tenantClock),
    ],
    child: MaterialApp(
      home: Scaffold(
        body: AttendanceMarkingBody(
          classId: '44444444-4444-4444-8444-444444444444',
          className: 'Grade 5A',
          studentCount: 2,
          onSaved: onSaved,
          useSafeArea: useSafeArea,
        ),
      ),
    ),
  );
}

Future<SyncQueueManager> _makeQueue() async {
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  return queue;
}

Future<void> _pumpUntilLoaded(WidgetTester tester) async {
  for (var frame = 0; frame < 30; frame++) {
    await tester.pump();
    if (find.byType(CircularProgressIndicator).evaluate().isEmpty) return;
  }
  fail('attendance body did not finish loading within 30 frames');
}

Future<void> _pumpUntilSaveFinished(WidgetTester tester) async {
  for (var frame = 0; frame < 30; frame++) {
    await tester.pump();
    if (find.text('Save Attendance').evaluate().isNotEmpty) return;
  }
  fail('attendance save did not finish within 30 frames');
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('AttendanceMarkingBody — data path', () {
    testWidgets('renders header, search bar, rows and save bar once loaded',
        (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final api = _FakeApiClient(enrollments: _twoStudents());
      final queue = await _makeQueue();

      await tester.pumpWidget(_buildBody(api: api, queue: queue));
      await _pumpUntilLoaded(tester);

      // Loading and error states are gone; data UI is present.
      expect(find.byType(CircularProgressIndicator), findsNothing);
      expect(find.text('Failed to load students'), findsNothing);
      expect(find.text('Grade 5A'), findsOneWidget); // header class name
      expect(find.text('Amara Okafor'), findsOneWidget);
      expect(find.text('Biko Mensah'), findsOneWidget);
      expect(find.text('Save Attendance'), findsOneWidget); // save bar
      // All students start unmarked → "Not marked 2".
      expect(find.textContaining('Not marked 2'), findsOneWidget);
    });

    testWidgets('search filters the visible student rows', (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final api = _FakeApiClient(enrollments: _twoStudents());
      final queue = await _makeQueue();

      await tester.pumpWidget(_buildBody(api: api, queue: queue));
      await _pumpUntilLoaded(tester);

      await tester.enterText(find.byType(TextField), 'amara');
      await tester.pump();

      expect(find.text('Amara Okafor'), findsOneWidget);
      expect(find.text('Biko Mensah'), findsNothing);

      // Searching by admission number also matches.
      await tester.enterText(find.byType(TextField), 'ADM-002');
      await tester.pump();
      expect(find.text('Biko Mensah'), findsOneWidget);
      expect(find.text('Amara Okafor'), findsNothing);
    });

    testWidgets(
        'search text survives the header being disposed by scrolling and '
        'clearing restores the full list', (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final many = <dynamic>[
        for (var i = 0; i < 60; i++)
          <String, dynamic>{
            'id': '${i.toString().padLeft(8, '0')}-1111-4111-8111-111111111111',
            'first_name': 'Pupil',
            'last_name': 'N${i.toString().padLeft(2, '0')}',
            'admission_number': 'ADM-${i.toString().padLeft(3, '0')}',
          },
        <String, dynamic>{
          'id': 'ffffffff-1111-4111-8111-111111111111',
          'first_name': 'Zed',
          'last_name': 'Other',
          'admission_number': 'ZZZ-1',
        },
      ];
      final api = _FakeApiClient(enrollments: many);
      final queue = await _makeQueue();

      await tester.pumpWidget(_buildBody(api: api, queue: queue));
      await _pumpUntilLoaded(tester);

      await tester.enterText(find.byType(TextField), 'pupil');
      await tester.pump();
      expect(find.text('Zed Other'), findsNothing);

      // Scroll far enough down that the header (list index 0) is disposed.
      await tester.drag(find.byType(ListView), const Offset(0, -6000));
      await tester.pumpAndSettle();
      expect(find.byType(TextField), findsNothing);

      // Scroll back: the recreated field must still show the active filter.
      await tester.drag(find.byType(ListView), const Offset(0, 8000));
      await tester.pumpAndSettle();
      final field = tester.widget<TextField>(find.byType(TextField));
      expect(field.controller?.text, 'pupil');
      expect(find.text('Zed Other'), findsNothing);

      // Clearing clears the field and the filter together.
      await tester.tap(find.byTooltip('Clear search'));
      await tester.pump();
      expect(tester.widget<TextField>(find.byType(TextField)).controller?.text,
          '',);
      await tester.drag(find.byType(ListView), const Offset(0, -20000));
      await tester.pumpAndSettle();
      expect(find.text('Zed Other'), findsOneWidget);
    });

    testWidgets('selecting the Absent chip marks a learner absent', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final api = _FakeApiClient(enrollments: _twoStudents());
      final queue = await _makeQueue();

      await tester.pumpWidget(_buildBody(api: api, queue: queue));
      await _pumpUntilLoaded(tester);

      // Initially everyone unmarked, no Absent status badge.
      expect(
        find.widgetWithText(SemanticStatusBadge, 'Absent'),
        findsNothing,
      );

      await tester.tap(find.widgetWithText(ChoiceChip, 'Absent').first);
      await tester.pump();

      // One student now absent → badge appears, counts recompute to 0/1/1.
      expect(find.widgetWithText(SemanticStatusBadge, 'Absent'), findsOneWidget);
      expect(find.textContaining('Absent 1'), findsOneWidget);
    });

    testWidgets('server conflict refresh replaces stale attendance editor data',
        (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      var instant = DateTime.utc(2026, 8, 21, 20, 59);
      final clock = TenantClock(
        'Africa/Nairobi',
        instant: () => instant,
      );
      final api = _FakeApiClient(enrollments: _twoStudents());
      final queue = await _makeQueue();
      await tester.pumpWidget(
        _buildBody(api: api, queue: queue, tenantClock: clock),
      );
      await _pumpUntilLoaded(tester);
      expect(find.text('Amara Okafor'), findsOneWidget);
      expect(find.text('Biko Mensah'), findsOneWidget);

      await tester.tap(find.widgetWithText(ChoiceChip, 'Absent').first);
      await tester.pump();
      expect(find.widgetWithText(SemanticStatusBadge, 'Absent'), findsOneWidget);

      api.attendanceRecords = <dynamic>[
        <String, dynamic>{
          'updated_at': '2026-08-10T08:00:00.000Z',
          'attendance_entries': <dynamic>[
            <String, dynamic>{
              'student_id': 'aaaaaaaa-1111-4111-8111-111111111111',
              'status': 'present',
            },
            <String, dynamic>{
              'student_id': 'bbbbbbbb-2222-4222-8222-222222222222',
              'status': 'present',
            },
          ],
        },
      ];
      final bodyContext = tester.element(find.byType(AttendanceMarkingBody));
      final container = ProviderScope.containerOf(bodyContext);
      final refresh = container.read(syncConflictRefreshRegistryProvider);
      instant = DateTime.utc(2026, 8, 21, 21, 1);
      await refresh.refresh(
        SyncOperation(
          id: 'conflict-1',
          type: SyncOperationType.create,
          table: 'attendance_records',
          entityId: 'attendance-1',
          tenantId: 'tenant-1',
          data: {
            'class_id': '44444444-4444-4444-8444-444444444444',
            'date': '2026-08-21',
          },
        ),
      );
      await tester.pump();

      expect(find.widgetWithText(SemanticStatusBadge, 'Absent'), findsNothing);
      expect(find.textContaining('2 Present'), findsOneWidget);
      expect(
        api.gets
            .where((call) => call.path == '/attendance/records')
            .every((call) => call.query?['date'] == '2026-08-21'),
        isTrue,
        reason: 'INV-TIME-003: conflict refresh stays on the loaded day',
      );
    });

    testWidgets(
        'a conflict refresh whose snapshot fetch fails leaves a retryable '
        'error state, not a permanent spinner', (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final clock = TenantClock(
        'Africa/Nairobi',
        instant: () => DateTime.utc(2026, 8, 21, 20, 59),
      );
      final api = _FakeApiClient(enrollments: _twoStudents());
      final queue = await _makeQueue();
      await tester.pumpWidget(
        _buildBody(api: api, queue: queue, tenantClock: clock),
      );
      await _pumpUntilLoaded(tester);
      expect(find.text('Amara Okafor'), findsOneWidget);

      // The teacher taps "Use server version" while the link is still down.
      api.attendanceRecordsError = DioException(
        requestOptions: RequestOptions(path: '/attendance/records'),
        type: DioExceptionType.connectionError,
        error: 'no route to host',
      );
      final bodyContext = tester.element(find.byType(AttendanceMarkingBody));
      final container = ProviderScope.containerOf(bodyContext);
      final refresh = container.read(syncConflictRefreshRegistryProvider);
      final operation = SyncOperation(
        id: 'conflict-1',
        type: SyncOperationType.create,
        table: 'attendance_records',
        entityId: 'attendance-1',
        tenantId: 'tenant-1',
        data: {
          'class_id': '44444444-4444-4444-8444-444444444444',
          'date': '2026-08-21',
        },
      );

      // The failure must still reach the conflict sheet, so the queued write
      // is not discarded while an editor may still replay the rejected value.
      await expectLater(
        refresh.refresh(operation),
        throwsA(isA<DioException>()),
      );
      await tester.pump();

      // ...and the screen that turned the spinner on must have turned it off.
      expect(
        find.byType(CircularProgressIndicator),
        findsNothing,
        reason: 'a failed conflict refresh must not strand the marking screen '
            'on a spinner that hides the roster, search and Save bar',
      );
      expect(find.text('Failed to load students'), findsOneWidget);
      expect(find.text('Retry'), findsOneWidget);

      // The in-screen Retry is reachable and recovers once the link is back.
      api.attendanceRecordsError = null;
      await tester.tap(find.text('Retry'));
      await _pumpUntilLoaded(tester);
      expect(find.text('Amara Okafor'), findsOneWidget);
      expect(find.text('Save Attendance'), findsOneWidget);
    });

    testWidgets('empty class shows no rows and zero counts', (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final api = _FakeApiClient(enrollments: const <dynamic>[]);
      final queue = await _makeQueue();

      await tester.pumpWidget(_buildBody(api: api, queue: queue));
      await _pumpUntilLoaded(tester);

      expect(find.text('Failed to load students'), findsNothing);
      expect(find.text('Save Attendance'), findsOneWidget);
      expect(find.textContaining('0 Present'), findsOneWidget);
    });

    testWidgets('save posts attendance and invokes onSaved callback',
        (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final api = _FakeApiClient(enrollments: _twoStudents());
      final queue = await _makeQueue();
      int? savedPresent;
      int? savedAbsent;

      await tester.pumpWidget(
        _buildBody(
          api: api,
          queue: queue,
          onSaved: (present, absent) {
            savedPresent = present;
            savedAbsent = absent;
          },
        ),
      );
      await _pumpUntilLoaded(tester);

      // Mark one student present and one absent so we exercise both statuses.
      await tester.tap(find.widgetWithText(ChoiceChip, 'Present').first);
      await tester.pump();
      await tester.tap(find.widgetWithText(ChoiceChip, 'Absent').last);
      await tester.pump();

      await tester.tap(find.text('Save Attendance'));
      await _pumpUntilSaveFinished(tester);

      // Online save → one commit POST to the configured session.
      final commitPosts = api.posts
          .where((p) => p.path.contains('/attendance/configured-sessions/'))
          .where((p) => p.path.endsWith('/commits'))
          .toList();
      expect(commitPosts, isNotEmpty);
      final commitBody = commitPosts.single.data as Map<String, dynamic>;
      final marks = (commitBody['marks'] as List).cast<Map<String, dynamic>>();
      expect(marks.length, 2);
      expect(marks.where((m) => m['status'] == 'PRESENT').length, 1);
      expect(marks.where((m) => m['status'] == 'ABSENT').length, 1);
      // onSaved fired with 1 present, 1 absent.
      expect(savedPresent, 1);
      expect(savedAbsent, 1);
      // Success snackbar surfaced.
      expect(find.textContaining('Attendance saved'), findsOneWidget);
    });

    testWidgets(
        '[INV-TIME-003] a save after midnight retains the roster load day',
        (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      var instant = DateTime.utc(2026, 8, 21, 20, 59);
      final api = _FakeApiClient(enrollments: _twoStudents());
      final queue = await _makeQueue();
      await tester.pumpWidget(
        _buildBody(
          api: api,
          queue: queue,
          tenantClock: TenantClock(
            'Africa/Nairobi',
            instant: () => instant,
          ),
        ),
      );
      await _pumpUntilLoaded(tester);
      expect(
        api.gets
            .where((call) => call.path == '/attendance/records')
            .single
            .query?['date'],
        '2026-08-21',
      );

      // The teacher finishes after Nairobi midnight. Saving must use the
      // calendar day bound to the loaded snapshot, never read the clock again.
      instant = DateTime.utc(2026, 8, 21, 21, 1);
      // Mark every learner so save is allowed.
      await tester.tap(find.widgetWithText(ChoiceChip, 'Present').first);
      await tester.pump();
      await tester.tap(find.widgetWithText(ChoiceChip, 'Present').last);
      await tester.pump();
      await tester.tap(find.text('Save Attendance'));
      await _pumpUntilSaveFinished(tester);

      expect(api.posts, isNotEmpty);
      final configuredSessionPosts = api.posts
          .where((p) => p.path == '/attendance/configured-sessions')
          .toList();
      expect(configuredSessionPosts, isNotEmpty);
      expect(
        configuredSessionPosts.every(
          (call) =>
              (call.data as Map<String, dynamic>)['session_date'] ==
                  '2026-08-21',
        ),
        isTrue,
      );
    });

    testWidgets('renders no All Present control or label (FR-012)',
        (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final api = _FakeApiClient(enrollments: _twoStudents());
      final queue = await _makeQueue();

      await tester.pumpWidget(
        _buildBody(api: api, queue: queue),
      );
      await _pumpUntilLoaded(tester);

      // There is no mark-all control and no default-present: both learners
      // load UNMARKED and the "All Present" label never renders.
      expect(find.textContaining('All Present'), findsNothing);
    });
  });
}
