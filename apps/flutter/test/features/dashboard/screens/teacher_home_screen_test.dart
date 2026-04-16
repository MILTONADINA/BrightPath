import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/features/dashboard/screens/teacher_home_screen.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/shared/widgets/sync_status_indicator.dart';

// ---------------------------------------------------------------------------
// Minimal GoRouter so context.push / context.go don't crash.
// ---------------------------------------------------------------------------
GoRouter _testRouter() => GoRouter(
      initialLocation: '/home',
      routes: [
        GoRoute(path: '/home', builder: (_, __) => const TeacherHomeScreen()),
        GoRoute(path: '/attendance', builder: (_, __) => const Scaffold(body: Text('Attendance'))),
        GoRoute(path: '/grades', builder: (_, __) => const Scaffold(body: Text('Grades'))),
        GoRoute(path: '/messages', builder: (_, __) => const Scaffold(body: Text('Messages'))),
        GoRoute(path: '/timetable', builder: (_, __) => const Scaffold(body: Text('Timetable'))),
      ],
    );

Widget _buildScreen() {
  return ProviderScope(
    overrides: [
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
    ],
    child: MaterialApp.router(routerConfig: _testRouter()),
  );
}

void main() {
  group('TeacherHomeScreen — layout', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      expect(find.byType(TeacherHomeScreen), findsOneWidget);
    });

    testWidgets('shows BrightPath in the app bar', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      expect(find.text('BrightPath'), findsOneWidget);
    });

    testWidgets('shows a greeting text (Good morning/afternoon/evening)',
        (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      // Greeting depends on time-of-day; verify it includes a known suffix.
      final greetingFinder = find.textContaining('Good ');
      expect(greetingFinder, findsOneWidget);
    });

    testWidgets('shows Ms. Wanjiku in the greeting', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      expect(find.textContaining('Ms. Wanjiku'), findsOneWidget);
    });

    testWidgets("shows Today's Schedule section", (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      expect(find.text("Today's Schedule"), findsOneWidget);
    });

    testWidgets('shows Quick Actions section', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      expect(find.text('Quick Actions'), findsOneWidget);
    });

    testWidgets('shows Mark Attendance card', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      expect(find.text('Mark Attendance'), findsOneWidget);
    });

    testWidgets('shows Grades quick action', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      expect(find.text('Grades'), findsOneWidget);
    });

    testWidgets('shows Messages quick action', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      expect(find.text('Messages'), findsOneWidget);
    });

    testWidgets('shows Timetable quick action', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      expect(find.text('Timetable'), findsOneWidget);
    });

    testWidgets('shows schedule time slots', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      expect(find.text('8:00'), findsOneWidget);
    });
  });

  group('TeacherHomeScreen — offline indicator', () {
    testWidgets('shows sync indicator when online', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      // SyncStatusIndicator is in the AppBar actions.
      expect(find.byType(SyncStatusIndicator), findsOneWidget);
    });

    testWidgets('shows cloud_off icon when offline', (tester) async {
      final offlineScreen = ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(false),
          syncStateProvider.overrideWithValue(
            const SyncState(pendingCount: 0, failedCount: 0),
          ),
        ],
        child: MaterialApp.router(routerConfig: _testRouter()),
      );
      await tester.pumpWidget(offlineScreen);
      await tester.pump();
      expect(find.byIcon(Icons.cloud_off), findsOneWidget);
    });
  });
}
