import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/dashboard/screens/teacher_home_screen.dart';
import 'package:brightpath/features/dashboard/providers/dashboard_profile_provider.dart';
import 'package:brightpath/features/dashboard/providers/teacher_dashboard_provider.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/shared/widgets/sync_status_indicator.dart';

import '../../../helpers/fake_auth_notifier.dart';

// ---------------------------------------------------------------------------
// Minimal GoRouter so context.push / context.go don't crash.
// ---------------------------------------------------------------------------
GoRouter _testRouter() => GoRouter(
      initialLocation: '/home',
      routes: [
        GoRoute(path: '/home', builder: (_, __) => const TeacherHomeScreen()),
        GoRoute(
          path: '/attendance',
          builder: (_, __) => const Scaffold(body: Text('Attendance')),
        ),
        GoRoute(
          path: '/grades',
          builder: (_, __) => const Scaffold(body: Text('Grades')),
        ),
        GoRoute(
          path: '/messages',
          builder: (_, __) => const Scaffold(body: Text('Messages')),
        ),
        GoRoute(
          path: '/timetable',
          builder: (_, __) => const Scaffold(body: Text('Timetable')),
        ),
      ],
    );

/// Builds the screen with overridable, fake data providers (no network).
Widget _buildScreen({
  DashboardProfile profile = const DashboardProfile(fullName: 'Grace Otieno'),
  AttendanceClassItem? primaryClass,
  List<TeacherScheduleSlot> schedule = const [],
  bool online = true,
}) {
  return ProviderScope(
    overrides: [
      // This is a signed-in teacher's dashboard: the greeting and the
      // "today" it is built around come from `tenantClockProvider`, which
      // reads the tenant timezone off the authenticated identity. Without a
      // fake identity the real notifier reaches Supabase.instance (never
      // initialised in a widget test) and the whole provider graph errors.
      authProvider.overrideWith(
        () => FakeAuthNotifier(fakeRoles: const ['teacher']),
      ),
      isOnlineProvider.overrideWithValue(online),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
      dashboardProfileProvider.overrideWith((ref) async => profile),
      teacherPrimaryClassProvider.overrideWith((ref) async => primaryClass),
      teacherScheduleProvider.overrideWith((ref) async => schedule),
    ],
    child: MaterialApp.router(routerConfig: _testRouter()),
  );
}

const _class = AttendanceClassItem(
  id: 'c1',
  name: 'Form 1 West',
  subject: 'MATH',
  students: 32,
  time: '',
  marked: false,
);

const _schedule = [
  TeacherScheduleSlot(time: '08:00', label: 'Form 1 West', subject: 'Math'),
  TeacherScheduleSlot(time: '10:00', label: 'Form 2 East', subject: 'Math'),
];

void main() {
  group('TeacherHomeScreen — layout', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.byType(TeacherHomeScreen), findsOneWidget);
    });

    testWidgets('shows BrightPath in the app bar', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.text('BrightPath'), findsOneWidget);
    });

    testWidgets('greets the real user name from the profile provider',
        (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.textContaining('Grace Otieno'), findsOneWidget);
    });

    testWidgets('falls back to a plain greeting when no name is available',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(profile: const DashboardProfile()),
      );
      await tester.pumpAndSettle();
      expect(find.textContaining('Good '), findsOneWidget);
      expect(find.textContaining('Ms. Wanjiku'), findsNothing);
    });

    testWidgets('uses the email local part when only an email is present',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(profile: const DashboardProfile(email: 'amina@x.school')),
      );
      await tester.pumpAndSettle();
      expect(find.textContaining('amina'), findsOneWidget);
    });

    testWidgets("shows Today's Schedule section", (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.text("Today's Schedule"), findsOneWidget);
    });

    testWidgets('shows Quick Actions section', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.text('Quick Actions'), findsOneWidget);
    });

    testWidgets('shows Mark Attendance card', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.text('Mark Attendance'), findsOneWidget);
    });

    testWidgets('shows Grades, Messages, Timetable quick actions',
        (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.text('Grades'), findsOneWidget);
      expect(find.text('Messages'), findsOneWidget);
      expect(find.text('Timetable'), findsOneWidget);
    });
  });

  group('TeacherHomeScreen — populated data', () {
    testWidgets('shows the real class in the attendance subtitle',
        (tester) async {
      await tester.pumpWidget(_buildScreen(primaryClass: _class));
      await tester.pumpAndSettle();
      expect(find.textContaining('Form 1 West'), findsWidgets);
      // `/classes.capacity` is not enrollment, and this feed has no mark state.
      expect(find.textContaining('32 students'), findsNothing);
      expect(find.textContaining('Not marked'), findsNothing);
    });

    testWidgets('renders schedule cards from the provider', (tester) async {
      await tester.pumpWidget(_buildScreen(schedule: _schedule));
      await tester.pumpAndSettle();
      expect(find.text('08:00'), findsOneWidget);
      expect(find.text('10:00'), findsOneWidget);
    });
  });

  group('TeacherHomeScreen — empty states', () {
    testWidgets('shows attendance prompt when teacher has no class',
        (tester) async {
      await tester.pumpWidget(_buildScreen(primaryClass: null));
      await tester.pumpAndSettle();
      expect(find.text('Tap to mark attendance'), findsOneWidget);
    });

    testWidgets('shows empty schedule message when no lessons today',
        (tester) async {
      await tester.pumpWidget(_buildScreen(schedule: const []));
      await tester.pumpAndSettle();
      expect(find.text('No classes scheduled today'), findsOneWidget);
    });
  });

  group('TeacherHomeScreen — offline indicator', () {
    testWidgets('shows sync indicator when online', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();
      expect(find.byType(SyncStatusIndicator), findsOneWidget);
    });

    testWidgets('shows cloud_off icon when offline', (tester) async {
      await tester.pumpWidget(_buildScreen(online: false));
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.cloud_off), findsOneWidget);
    });
  });
}
