// test/features/dashboard/screens/instructor_home_screen_test.dart
//
// The instructor handoff home (F0001/F0025) must (a) tell the user plainly that
// the TVET workspace is not in the native app yet, (b) actually open the portal
// route that implements it, and (c) offer only the native workflow the backend
// authorizes for `instructor` (messaging is @SkipRoles(); attendance, grades
// and timetable are @Roles(ADMIN, TEACHER)).

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/dashboard/screens/instructor_home_screen.dart';

Future<void> _pump(
  WidgetTester tester, {
  required List<String> launched,
}) async {
  await tester.binding.setSurfaceSize(const Size(800, 1600));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  final router = GoRouter(
    initialLocation: '/home',
    routes: [
      GoRoute(
        path: '/home',
        builder: (_, __) => InstructorHomeScreen(
          launcher: (url) async => launched.add(url),
        ),
      ),
      GoRoute(
        path: '/messages',
        builder: (_, __) => const Scaffold(body: Text('messages-route')),
      ),
    ],
  );
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        isOnlineProvider.overrideWithValue(true),
        syncStateProvider.overrideWithValue(
          const SyncState(pendingCount: 0, failedCount: 0),
        ),
      ],
      child: MaterialApp.router(routerConfig: router),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  group('InstructorHomeScreen', () {
    testWidgets('names the workflows that are not here and where they live',
        (tester) async {
      final launched = <String>[];
      await _pump(tester, launched: launched);

      expect(find.text('Instructor workspace'), findsOneWidget);
      expect(find.text('Not in the mobile app yet'), findsOneWidget);
      expect(
        find.text('Assigned units, competency assessments and logbooks'),
        findsOneWidget,
      );
      // The address is shown even if no browser can be launched.
      expect(find.text(instructorPortalUrl), findsOneWidget);
    });

    testWidgets('the portal control opens the instructor portal route',
        (tester) async {
      final launched = <String>[];
      await _pump(tester, launched: launched);

      await tester.tap(find.text('Open the web portal'));
      await tester.pumpAndSettle();

      expect(launched, isNotEmpty);
      expect(launched.single, instructorPortalUrl);
      expect(launched.single, endsWith('/tvet/instructor/dashboard'));
      expect(launched.single, startsWith('https://'));
    });

    testWidgets('the Messages control navigates to the messaging route',
        (tester) async {
      final launched = <String>[];
      await _pump(tester, launched: launched);

      await tester.tap(find.text('Messages'));
      await tester.pumpAndSettle();

      expect(find.text('messages-route'), findsOneWidget);
      // Navigation must not be conflated with the external handoff.
      expect(launched, isEmpty);
    });
  });
}
