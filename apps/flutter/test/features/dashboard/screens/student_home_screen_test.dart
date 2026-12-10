// test/features/dashboard/screens/student_home_screen_test.dart
//
// Widget tests for StudentHomeScreen: greeting, the three quick tiles, the
// fees section, and every navigation tap through a GoRouter harness. The sync
// indicator providers are overridden so no platform channel is touched.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/dashboard/screens/student_home_screen.dart';
import 'package:brightpath/shared/widgets/sync_status_indicator.dart';

import '../../../helpers/fake_auth_notifier.dart';

GoRouter _router() => GoRouter(
      initialLocation: '/home',
      routes: [
        GoRoute(path: '/home', builder: (_, __) => const StudentHomeScreen()),
        GoRoute(
          path: '/timetable',
          builder: (_, __) => const Scaffold(body: Text('timetable-route')),
        ),
        GoRoute(
          path: '/grades',
          builder: (_, __) => const Scaffold(body: Text('grades-route')),
        ),
        GoRoute(
          path: '/messages',
          builder: (_, __) => const Scaffold(body: Text('messages-route')),
        ),
        GoRoute(
          path: '/payments/fees/current',
          builder: (_, __) => const Scaffold(body: Text('fees-route')),
        ),
      ],
    );

Future<void> _pumpScreen(WidgetTester tester, {bool online = true}) async {
  await tester.binding.setSurfaceSize(const Size(800, 1600));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        // Signed-in student dashboard: the greeting and "today" come from
        // `tenantClockProvider`, which reads the tenant timezone off the
        // authenticated identity. Without a fake identity the real notifier
        // reaches Supabase.instance, which is never initialised in a widget
        // test, and the whole provider graph errors.
        authProvider.overrideWith(
          () => FakeAuthNotifier(fakeRoles: const ['student']),
        ),
        isOnlineProvider.overrideWithValue(online),
        syncStateProvider.overrideWithValue(
          const SyncState(pendingCount: 0, failedCount: 0),
        ),
      ],
      child: MaterialApp.router(routerConfig: _router()),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  group('StudentHomeScreen — layout', () {
    testWidgets('renders the app bar, greeting and subtitle', (tester) async {
      await _pumpScreen(tester);

      expect(find.text('BrightPath'), findsOneWidget);
      expect(find.textContaining('Good '), findsOneWidget);
      expect(find.text('Here is your day'), findsOneWidget);
      expect(find.byType(SyncStatusIndicator), findsOneWidget);
    });

    testWidgets('renders the three quick tiles', (tester) async {
      await _pumpScreen(tester);

      expect(find.text('Timetable'), findsOneWidget);
      expect(find.text('My Grades'), findsOneWidget);
      expect(find.text('Messages'), findsOneWidget);
      expect(find.byIcon(Icons.schedule), findsOneWidget);
      expect(find.byIcon(Icons.grade), findsOneWidget);
      expect(find.byIcon(Icons.message), findsOneWidget);
    });

    testWidgets('renders the fees section with the pay button', (tester) async {
      await _pumpScreen(tester);

      expect(find.text('Fees'), findsOneWidget);
      expect(
        find.text('View your balance and pay via M-Pesa.'),
        findsOneWidget,
      );
      expect(find.widgetWithText(FilledButton, 'Pay fees'), findsOneWidget);
    });

    testWidgets('shows the offline indicator when offline', (tester) async {
      await _pumpScreen(tester, online: false);

      expect(find.byIcon(Icons.cloud_off), findsOneWidget);
    });
  });

  group('StudentHomeScreen — navigation', () {
    testWidgets('Timetable tile navigates to /timetable', (tester) async {
      await _pumpScreen(tester);
      await tester.tap(find.text('Timetable'));
      await tester.pumpAndSettle();
      expect(find.text('timetable-route'), findsOneWidget);
    });

    testWidgets('My Grades tile navigates to /grades', (tester) async {
      await _pumpScreen(tester);
      await tester.tap(find.text('My Grades'));
      await tester.pumpAndSettle();
      expect(find.text('grades-route'), findsOneWidget);
    });

    testWidgets('Messages tile navigates to /messages', (tester) async {
      await _pumpScreen(tester);
      await tester.tap(find.text('Messages'));
      await tester.pumpAndSettle();
      expect(find.text('messages-route'), findsOneWidget);
    });

    testWidgets('Pay fees navigates to the M-Pesa payment flow',
        (tester) async {
      await _pumpScreen(tester);
      await tester.tap(find.widgetWithText(FilledButton, 'Pay fees'));
      await tester.pumpAndSettle();
      expect(find.text('fees-route'), findsOneWidget);
    });

    testWidgets('notifications icon navigates to /messages', (tester) async {
      await _pumpScreen(tester);
      await tester.tap(find.byIcon(Icons.notifications_outlined));
      await tester.pumpAndSettle();
      expect(find.text('messages-route'), findsOneWidget);
    });
  });
}
