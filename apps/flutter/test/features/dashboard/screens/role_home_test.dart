// test/features/dashboard/screens/role_home_test.dart
//
// Route-level tests for the `/home` role → dashboard mapping (F0001/F0025).
// A standalone TVET `instructor` used to render StudentHomeScreen; it must now
// render the honest InstructorHomeScreen, while every role the app really does
// serve keeps its existing dashboard.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/dashboard/providers/dashboard_profile_provider.dart';
import 'package:brightpath/features/dashboard/providers/parent_dashboard_provider.dart';
import 'package:brightpath/features/dashboard/providers/teacher_dashboard_provider.dart';
import 'package:brightpath/features/dashboard/screens/instructor_home_screen.dart';
import 'package:brightpath/features/dashboard/screens/parent_home_screen.dart';
import 'package:brightpath/features/dashboard/screens/role_home.dart';
import 'package:brightpath/features/dashboard/screens/student_home_screen.dart';
import 'package:brightpath/features/dashboard/screens/teacher_home_screen.dart';

import '../../../helpers/fake_auth_notifier.dart';

GoRouter _router() => GoRouter(
      initialLocation: '/home',
      routes: [
        GoRoute(path: '/home', builder: (_, __) => const RoleHome()),
        GoRoute(
          path: '/messages',
          builder: (_, __) => const Scaffold(body: Text('messages-route')),
        ),
        GoRoute(
          path: '/timetable',
          builder: (_, __) => const Scaffold(body: Text('timetable-route')),
        ),
        GoRoute(
          path: '/grades',
          builder: (_, __) => const Scaffold(body: Text('grades-route')),
        ),
        GoRoute(
          path: '/attendance',
          builder: (_, __) => const Scaffold(body: Text('attendance-route')),
        ),
        GoRoute(
          path: '/payments/fees/current',
          builder: (_, __) => const Scaffold(body: Text('fees-route')),
        ),
      ],
    );

Future<void> _pumpHome(WidgetTester tester, List<String> roles) async {
  await tester.binding.setSurfaceSize(const Size(800, 1600));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        authProvider.overrideWith(() => FakeAuthNotifier(fakeRoles: roles)),
        isOnlineProvider.overrideWithValue(true),
        syncStateProvider.overrideWithValue(
          const SyncState(pendingCount: 0, failedCount: 0),
        ),
        // Teacher dashboard data (only read on the teacher branch) — fake so no
        // network is touched.
        dashboardProfileProvider.overrideWith(
          (ref) async => const DashboardProfile(fullName: 'Grace Otieno'),
        ),
        teacherPrimaryClassProvider.overrideWith(
          (ref) async => const AttendanceClassItem(
            id: 'c1',
            name: 'Form 1 West',
            subject: 'MATH',
            students: 32,
            time: '',
            marked: false,
          ),
        ),
        teacherScheduleProvider.overrideWith((ref) async => const []),
        // Parent dashboard data (only read on the parent branch).
        parentRecentGradesProvider.overrideWith((ref) async => const []),
      ],
      child: MaterialApp.router(routerConfig: _router()),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  group('RoleHome — canonical TVET instructor', () {
    testWidgets(
        'R-F0025: an instructor-only identity renders InstructorHomeScreen, '
        'not StudentHomeScreen', (tester) async {
      await _pumpHome(tester, ['instructor']);

      expect(find.byType(InstructorHomeScreen), findsOneWidget);
      expect(find.byType(StudentHomeScreen), findsNothing);
      expect(find.text('Instructor workspace'), findsOneWidget);
    });

    testWidgets(
        'R-F0025: the instructor home offers no control the backend denies '
        'them', (tester) async {
      await _pumpHome(tester, ['instructor']);

      // The online attendance/grades/timetable controllers grant only
      // @Roles(ADMIN, TEACHER); the /payments route guard is parent/student.
      // None of those may be presented as an instructor control.
      expect(find.byType(InstructorHomeScreen), findsOneWidget);
      expect(find.text('Mark Attendance'), findsNothing);
      expect(find.text('Attendance'), findsNothing);
      expect(find.text('Grades'), findsNothing);
      expect(find.text('Timetable'), findsNothing);
      expect(find.text('Fees'), findsNothing);
    });
  });

  group('RoleHome — served roles keep their dashboards', () {
    testWidgets('P-F0025: a student-only identity still gets StudentHomeScreen',
        (tester) async {
      await _pumpHome(tester, ['student']);

      expect(find.byType(StudentHomeScreen), findsOneWidget);
      expect(find.byType(InstructorHomeScreen), findsNothing);
    });

    testWidgets('P-F0025: a teacher-only identity still gets TeacherHomeScreen',
        (tester) async {
      await _pumpHome(tester, ['teacher']);

      expect(find.byType(TeacherHomeScreen), findsOneWidget);
      expect(find.byType(InstructorHomeScreen), findsNothing);
    });

    testWidgets(
        'P-F0025: an instructor who is also a parent keeps the parent home',
        (tester) async {
      await _pumpHome(tester, ['instructor', 'parent']);

      expect(find.byType(ParentHomeScreen), findsOneWidget);
      expect(find.byType(InstructorHomeScreen), findsNothing);
      expect(find.byType(StudentHomeScreen), findsNothing);
    });
  });
}
