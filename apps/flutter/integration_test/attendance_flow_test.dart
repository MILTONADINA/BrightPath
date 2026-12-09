// integration_test/attendance_flow_test.dart
//
// E2E-FLUTTER-ATTEND: Teacher opens the attendance list, sees the class
// picker and a students-ready placeholder. Smoke-level end-to-end because
// the real backend isn't reachable from CI — providers are overridden with
// in-memory fakes following the pattern in
// test/features/attendance/screens/attendance_list_screen_test.dart.
//
// Exposes [runAttendanceFlowTests] so the bodies can run as widget tests
// via test/integration/attendance_flow_integration_test.dart on CI; the
// standalone main() here is for on-device `flutter drive` runs.

import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/attendance/screens/attendance_list_screen.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';

import 'helpers/fake_secure_storage.dart';

/// A signed-in teacher identity.
///
/// AttendanceListScreen's "Today —" header is the TENANT's calendar day: it is
/// resolved through `tenantClockProvider`, which watches this identity's
/// timezone rather than the device zone. On a real device the notifier would
/// carry a live Supabase session; in this harness it would instead reach an
/// uninitialised `Supabase.instance`, so the identity is faked here.
class _SignedInTeacher extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
        tenantId: 'tenant-1',
        tenantTimezone: 'Africa/Nairobi',
      );
}

List<AttendanceClassItem> _sampleClasses() => const [
      AttendanceClassItem(
        id: 'class-5a',
        name: 'Grade 5A',
        subject: 'Mathematics',
        students: 30,
        time: '08:00',
        marked: false,
      ),
      AttendanceClassItem(
        id: 'class-6b',
        name: 'Grade 6B',
        subject: 'English',
        students: 28,
        time: '10:00',
        marked: true,
      ),
    ];

Future<Widget> _buildScreen({
  required List<AttendanceClassItem> classes,
  FakeSecureStorage? queueStorage,
}) async {
  final storage = queueStorage ?? FakeSecureStorage();
  final queue = SyncQueueManager(storage: storage);
  await queue.init();
  addTearDown(queue.dispose);
  final router = GoRouter(
    routes: [
      GoRoute(path: '/', builder: (_, __) => const AttendanceListScreen()),
      // Stub destination so context.push('/attendance/mark', ...) doesn't
      // throw "No GoRouter found in context" when a class card is tapped.
      GoRoute(
        path: '/attendance/mark',
        builder: (_, __) =>
            const Scaffold(body: Text('attendance-mark-placeholder')),
      ),
    ],
  );
  return ProviderScope(
    overrides: [
      authProvider.overrideWith(_SignedInTeacher.new),
      syncQueueProvider.overrideWithValue(queue),
      apiClientProvider.overrideWithValue(ApiClient(storage: storage)),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
      attendanceClassesProvider.overrideWith((_) async => classes),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

/// Registers the E2E-FLUTTER-ATTEND test group.
void runAttendanceFlowTests() {
  group('E2E-FLUTTER-ATTEND', () {
    testWidgets('harness exposes an initialized isolated queue',
        (tester) async {
      final storage = FakeSecureStorage();
      storage.seed(
        'sync_queue',
        jsonEncode([
          SyncOperation(
            id: 'restored-attendance',
            type: SyncOperationType.create,
            table: 'attendance',
            entityId: 'fixture',
            data: const {},
            tenantId: 'tenant-1',
          ).toJson(),
        ]),
      );
      final screen = await tester.runAsync(
        () => _buildScreen(classes: const [], queueStorage: storage),
      );
      await tester.pumpWidget(screen!);
      await tester.pumpAndSettle();
      final container = ProviderScope.containerOf(
        tester.element(find.byType(AttendanceListScreen)),
      );
      final queue = container.read(syncQueueProvider);
      expect(queue.pendingCount, 1);
      expect(queue.all.single.id, 'restored-attendance');
    });

    testWidgets('attendance screen renders class list with AppBar',
        (tester) async {
      // Force a narrow viewport so the mobile layout is exercised — this is
      // the primary target surface for the attendance workflow.
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      final screen =
          await tester.runAsync(() => _buildScreen(classes: _sampleClasses()));
      await tester.pumpWidget(screen!);
      await tester.pumpAndSettle();

      expect(find.text('Attendance'), findsWidgets);
      expect(find.text('Grade 5A'), findsOneWidget);
      expect(find.text('Grade 6B'), findsOneWidget);
      expect(find.textContaining('Today —'), findsOneWidget);
    });

    testWidgets('marked class shows Done badge', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      final screen =
          await tester.runAsync(() => _buildScreen(classes: _sampleClasses()));
      await tester.pumpWidget(screen!);
      await tester.pumpAndSettle();

      // Grade 6B is marked=true in the fixture.
      expect(find.text('Done'), findsOneWidget);
    });

    testWidgets('empty class list renders gracefully (no crash)',
        (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      final screen =
          await tester.runAsync(() => _buildScreen(classes: const []));
      await tester.pumpWidget(screen!);
      await tester.pumpAndSettle();

      expect(find.byType(AttendanceListScreen), findsOneWidget);
      expect(find.text('Attendance'), findsWidgets);
    });

    testWidgets('tapping a class card pushes the mark-attendance route',
        (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      final screen =
          await tester.runAsync(() => _buildScreen(classes: _sampleClasses()));
      await tester.pumpWidget(screen!);
      await tester.pumpAndSettle();

      await tester.tap(find.text('Grade 5A'));
      await tester.pumpAndSettle();

      // Our stub destination renders when the list pushes /attendance/mark.
      expect(find.text('attendance-mark-placeholder'), findsOneWidget);
    });
  });
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  runAttendanceFlowTests();
}
