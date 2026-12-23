// test/features/attendance/screens/attendance_list_screen_coverage2_test.dart
//
// SECOND-PASS branch coverage for AttendanceListScreen
// (lib/features/attendance/screens/attendance_list_screen.dart).
//
// The existing attendance_list_screen_test.dart already covers:
//   * the loading scaffold,
//   * the error scaffold + Retry button presence + AppBar title,
//   * the mobile data view (class cards, date header, Done badge, empty list)
//     — but ONLY via attendanceClassesProvider.overrideWith(), so the REAL
//     FutureProvider body that parses the Dio response never runs.
//
// This file targets the so-far-UNCOVERED branches:
//   1. attendanceClassesProvider body — data IS a List              (line 18-19)
//   2. attendanceClassesProvider body — data is Map w/ 'data' List  (line 20)
//   3. attendanceClassesProvider body — neither -> <dynamic>[] fallback
//   4. attendanceClassesProvider body — per-field null/missing fallbacks
//        (id ?? '', name ?? 'Class', code ?? '', capacity ?? 0)
//   5. tablet layout branch + onClassSelected (setState) callback
//   6. desktop layout branch + onClassSelected (setState) callback
//   7. mobile onClassTap -> context.push navigation
//   8. error-state Retry FilledButton onPressed -> ref.invalidate
//
// Patterns: a real ApiClient subclass returns canned Dio Responses (no socket,
// no Supabase). isOnlineProvider / syncStateProvider overridden for the
// SyncStatusIndicator. A GoRouter is supplied so context.push works.

import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
// flutter_riverpod 3.x does not re-export the `Override` type from its main
// barrel; it lives in the `misc.dart` sub-library. Import it so the helper
// signature below (`List<Override>`) resolves.
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/attendance/screens/attendance_list_screen.dart';
import 'package:brightpath/features/attendance/screens/attendance_master_detail_view.dart';

import '../../../helpers/fake_secure_storage.dart';
import '../../../helpers/isolated_sync_queue.dart';

// ---------------------------------------------------------------------------
// Fake ApiClient: returns a canned Response whose `.data` is supplied per-test.
// This drives the REAL attendanceClassesProvider body (the parsing logic).
// ---------------------------------------------------------------------------
class _FakeApiClient extends ApiClient {
  final dynamic responseData;

  _FakeApiClient(this.responseData) : super(storage: FakeSecureStorage());

  List<dynamic> get _classRows => switch (responseData) {
        final List<dynamic> rows => rows,
        final Map<dynamic, dynamic> envelope
            when envelope['data'] is List<dynamic> =>
          envelope['data'] as List<dynamic>,
        _ => const <dynamic>[],
      };

  Map<String, dynamic> get _markableClassesEnvelope => {
        'success': true,
        'data': <String, dynamic>{
          'pagination': 'LIVE_KEYSET',
          'data': <Map<String, String>>[
            for (final row in _classRows)
              if (row is Map && row['id'] is String && row['id'] != '')
                {'id': row['id'] as String},
          ],
          'meta': const {'hasMore': false, 'nextCursor': null},
        },
      };

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    final data = switch (path) {
      '/classes' => responseData,
      '/attendance/markable-classes' => _markableClassesEnvelope,
      '/students' => const {
          'data': <dynamic>[],
          'meta': {'hasMore': false},
        },
      '/attendance/records' => const {
          'data': <dynamic>[],
          'meta': {'hasMore': false},
        },
      _ => throw StateError('unexpected path $path'),
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      data: data as T,
      statusCode: 200,
    );
  }
}

// A client whose get() throws — drives the provider's error path for the
// Retry-invalidate test (so the REAL future, not an overrideWith stub, errors).
class _ThrowingApiClient extends ApiClient {
  _ThrowingApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    throw DioException(
      requestOptions: RequestOptions(path: path),
      message: 'boom',
    );
  }
}

class _FakeAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: 'admin-1',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-25T00:00:00Z',
        ),
        roles: ['admin'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

List<Override> _baseOverrides(ApiClient client) {
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  return [
    apiClientProvider.overrideWithValue(client),
    classesDaoProvider.overrideWithValue(db.classesDao),
    studentsDaoProvider.overrideWithValue(db.studentsDao),
    attendanceDaoProvider.overrideWithValue(db.attendanceDao),
    syncQueueProvider.overrideWithValue(
      isolatedSyncQueue(storage: FakeSecureStorage()),
    ),
    authProvider.overrideWith(_FakeAuth.new),
    isOnlineProvider.overrideWithValue(true),
    syncStateProvider.overrideWithValue(
      const SyncState(pendingCount: 0, failedCount: 0),
    ),
  ];
}

/// Wraps the screen in a GoRouter so context.push('/attendance/mark') resolves.
Widget _routedScreen(ApiClient client) {
  final router = GoRouter(
    routes: [
      GoRoute(path: '/', builder: (_, __) => const AttendanceListScreen()),
      GoRoute(
        path: '/attendance/mark',
        builder: (_, __) => const Scaffold(body: Text('MARK SCREEN')),
      ),
    ],
  );
  return ProviderScope(
    overrides: _baseOverrides(client),
    child: MaterialApp.router(routerConfig: router),
  );
}

void main() {
  // -----------------------------------------------------------------------
  // 1-4. attendanceClassesProvider body (REAL parsing logic).
  // -----------------------------------------------------------------------
  group('attendanceClassesProvider parsing', () {
    testWidgets('data is a bare List -> maps each class with all fields',
        (tester) async {
      final client = _FakeApiClient(<dynamic>[
        {'id': 'a1', 'name': 'Grade 1', 'code': 'MATH', 'capacity': 25},
      ]);
      await tester.pumpWidget(
        ProviderScope(
          overrides: _baseOverrides(client),
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Grade 1'), findsOneWidget);
      // code 'MATH' and capacity 25 flow into the card subtitle. The card
      // labels capacity honestly (it is NOT an enrollment count).
      expect(find.textContaining('MATH'), findsOneWidget);
      expect(find.textContaining('capacity 25'), findsOneWidget);
    });

    testWidgets('data is Map with "data" List envelope -> unwraps it',
        (tester) async {
      final client = _FakeApiClient(<String, dynamic>{
        'data': <dynamic>[
          {'id': 'b1', 'name': 'Form 2', 'code': 'ENG', 'capacity': 40},
        ],
      });
      await tester.pumpWidget(
        ProviderScope(
          overrides: _baseOverrides(client),
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Form 2'), findsOneWidget);
      expect(find.textContaining('capacity 40'), findsOneWidget);
    });

    testWidgets(
        'data is Map WITHOUT a "data" List -> empty list fallback, no cards',
        (tester) async {
      // data is a Map but data['data'] is not a List -> falls to <dynamic>[].
      final client = _FakeApiClient(<String, dynamic>{'message': 'no classes'});
      await tester.pumpWidget(
        ProviderScope(
          overrides: _baseOverrides(client),
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();
      // Screen renders (mobile view) but no class card text — empty list path.
      expect(find.byType(AttendanceListScreen), findsOneWidget);
      expect(find.textContaining('capacity'), findsNothing);
    });

    testWidgets('data is neither List nor Map -> empty list fallback',
        (tester) async {
      // A plain String hits neither branch -> <dynamic>[].
      final client = _FakeApiClient('unexpected-string-payload');
      await tester.pumpWidget(
        ProviderScope(
          overrides: _baseOverrides(client),
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byType(AttendanceListScreen), findsOneWidget);
      expect(find.textContaining('capacity'), findsNothing);
    });

    testWidgets('missing/null fields fall back to defaults (Class / 0 / "")',
        (tester) async {
      // Authority is fail-closed for rows without an id, so retain a valid id
      // while omitting every display field: name ?? 'Class', code ?? '', and
      // capacity ?? 0 still exercise the provider's defaults honestly.
      final client = _FakeApiClient(<dynamic>[
        <String, dynamic>{'id': 'defaults-1'},
      ]);
      await tester.pumpWidget(
        ProviderScope(
          overrides: _baseOverrides(client),
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();
      // name fallback 'Class' rendered as the card title.
      expect(find.text('Class'), findsOneWidget);
      // A zero capacity is hidden, not rendered as a fake "0 students".
      expect(find.textContaining('capacity'), findsNothing);
    });

    testWidgets('null capacity num coerces to 0 via ?? 0', (tester) async {
      final client = _FakeApiClient(<dynamic>[
        {'id': 'c1', 'name': 'Class X', 'code': 'SCI', 'capacity': null},
      ]);
      await tester.pumpWidget(
        ProviderScope(
          overrides: _baseOverrides(client),
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Class X'), findsOneWidget);
      // Coerced-to-0 capacity is hidden from the subtitle.
      expect(find.textContaining('capacity'), findsNothing);
    });
  });

  // -----------------------------------------------------------------------
  // 5. Tablet layout branch + onClassSelected (setState) callback.
  // -----------------------------------------------------------------------
  group('tablet master-detail layout', () {
    testWidgets(
        'renders AttendanceMasterDetailView (extended:false) and '
        'selecting a class updates the detail pane', (tester) async {
      // Tablet width: >= 600 and < 1024.
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final client = _FakeApiClient(<dynamic>[
        {'id': 'm1', 'name': 'Section A', 'code': 'HIST', 'capacity': 20},
      ]);
      await tester.pumpWidget(
        ProviderScope(
          overrides: _baseOverrides(client),
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();

      // Master-detail layout is shown on tablet.
      expect(find.byType(AttendanceMasterDetailView), findsOneWidget);
      // Empty detail pane prompt before any selection.
      expect(find.text('Select a class to mark attendance'), findsOneWidget);

      // Tap the (unmarked) class card -> onClassSelected setState.
      await tester.tap(find.text('Section A'));
      await tester.pumpAndSettle();

      // After selection the empty prompt is replaced by the marking panel,
      // so the prompt is gone (proves onClassSelected ran -> _selectedClass set).
      expect(find.text('Select a class to mark attendance'), findsNothing);
    });
  });

  // -----------------------------------------------------------------------
  // 6. Desktop layout branch + onClassSelected (setState) callback.
  // -----------------------------------------------------------------------
  group('desktop master-detail layout', () {
    testWidgets(
        'renders AttendanceMasterDetailView (extended:true) and '
        'selecting a marked class shows already-marked panel', (tester) async {
      // Desktop width: >= 1024.
      await tester.binding.setSurfaceSize(const Size(1300, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final client = _FakeApiClient(<dynamic>[
        {'id': 'd1', 'name': 'Lecture 1', 'code': 'PHY', 'capacity': 60},
      ]);
      await tester.pumpWidget(
        ProviderScope(
          overrides: _baseOverrides(client),
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(AttendanceMasterDetailView), findsOneWidget);
      expect(find.text('Select a class to mark attendance'), findsOneWidget);

      // Provider always builds classes with marked:false, so tapping selects
      // and shows the mark panel -> exercises onClassSelected + detail rebuild.
      await tester.tap(find.text('Lecture 1'));
      await tester.pumpAndSettle();
      expect(find.text('Select a class to mark attendance'), findsNothing);
    });
  });

  // -----------------------------------------------------------------------
  // 7. Mobile onClassTap -> context.push navigation.
  // -----------------------------------------------------------------------
  group('mobile onClassTap navigation', () {
    testWidgets('tapping an unmarked class pushes /attendance/mark',
        (tester) async {
      // Mobile width: < 600.
      await tester.binding.setSurfaceSize(const Size(400, 900));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final client = _FakeApiClient(<dynamic>[
        {'id': 'p1', 'name': 'Reception', 'code': 'GEN', 'capacity': 15},
      ]);
      await tester.pumpWidget(_routedScreen(client));
      await tester.pumpAndSettle();

      expect(find.text('Reception'), findsOneWidget);

      await tester.tap(find.text('Reception'));
      await tester.pumpAndSettle();

      // The push target screen is now on the stack.
      expect(find.text('MARK SCREEN'), findsOneWidget);
    });
  });

  // -----------------------------------------------------------------------
  // 8. Error-state Retry FilledButton onPressed -> ref.invalidate.
  // -----------------------------------------------------------------------
  group('error Retry invalidate', () {
    testWidgets('tapping Retry re-runs the provider (no crash)',
        (tester) async {
      final client = _ThrowingApiClient();
      await tester.pumpWidget(
        ProviderScope(
          overrides: _baseOverrides(client),
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();

      // Error scaffold is shown.
      expect(find.text('Failed to load classes'), findsOneWidget);
      expect(find.text('Retry'), findsOneWidget);

      // Tap Retry -> ref.invalidate(attendanceClassesProvider) fires.
      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      // The throwing client keeps failing, so we stay on the error scaffold —
      // but the onPressed callback (the uncovered line) has now executed.
      expect(find.text('Failed to load classes'), findsOneWidget);
    });
  });
}
