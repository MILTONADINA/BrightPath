// test/features/dashboard/screens/dashboard_scaffold_test.dart
//
// Tests for the shared dashboard chrome: DashboardScaffold (title, app bar
// actions, children, sync indicator), DashboardSection (title, trailing,
// child), and the pure greetingFor() time-of-day boundaries.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/dashboard/screens/dashboard_scaffold.dart';
import 'package:brightpath/shared/widgets/sync_status_indicator.dart';

Widget _wrap(Widget child) => ProviderScope(
      overrides: [
        isOnlineProvider.overrideWithValue(true),
        syncStateProvider.overrideWithValue(
          const SyncState(pendingCount: 0, failedCount: 0),
        ),
      ],
      child: MaterialApp(home: child),
    );

void main() {
  group('greetingFor', () {
    test('midnight is morning', () {
      expect(greetingFor(DateTime(2026, 6, 10, 0, 0)), 'Good morning');
    });

    test('11:59 is still morning', () {
      expect(greetingFor(DateTime(2026, 6, 10, 11, 59)), 'Good morning');
    });

    test('12:00 flips to afternoon', () {
      expect(greetingFor(DateTime(2026, 6, 10, 12, 0)), 'Good afternoon');
    });

    test('16:59 is still afternoon', () {
      expect(greetingFor(DateTime(2026, 6, 10, 16, 59)), 'Good afternoon');
    });

    test('17:00 flips to evening', () {
      expect(greetingFor(DateTime(2026, 6, 10, 17, 0)), 'Good evening');
    });

    test('23:59 is evening', () {
      expect(greetingFor(DateTime(2026, 6, 10, 23, 59)), 'Good evening');
    });
  });

  group('DashboardScaffold', () {
    testWidgets('renders title, custom app bar actions and children',
        (tester) async {
      var tapped = false;
      await tester.pumpWidget(
        _wrap(
          DashboardScaffold(
            title: 'Clinic',
            appBarActions: [
              IconButton(
                icon: const Icon(Icons.notifications_outlined),
                onPressed: () => tapped = true,
              ),
            ],
            children: const [
              Text('first-child'),
              Text('second-child'),
            ],
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Clinic'), findsOneWidget);
      expect(find.byType(SyncStatusIndicator), findsOneWidget);
      expect(find.text('first-child'), findsOneWidget);
      expect(find.text('second-child'), findsOneWidget);

      await tester.tap(find.byIcon(Icons.notifications_outlined));
      expect(tapped, isTrue);
    });

    testWidgets('defaults to no extra app bar actions', (tester) async {
      await tester.pumpWidget(
        _wrap(
          const DashboardScaffold(
            title: 'Home',
            children: [Text('body')],
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Home'), findsOneWidget);
      expect(find.byType(SyncStatusIndicator), findsOneWidget);
      expect(find.byType(IconButton), findsNothing);
    });

    testWidgets('body scrolls (children live in a SingleChildScrollView)',
        (tester) async {
      await tester.pumpWidget(
        _wrap(
          const DashboardScaffold(
            title: 'Home',
            children: [SizedBox(height: 2000), Text('bottom')],
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(SingleChildScrollView), findsOneWidget);
      // Laid out even though off-screen — SingleChildScrollView builds all.
      expect(find.text('bottom', skipOffstage: false), findsOneWidget);
    });
  });

  group('DashboardSection', () {
    testWidgets('renders title, trailing and child', (tester) async {
      await tester.pumpWidget(
        _wrap(
          Scaffold(
            body: DashboardSection(
              title: "Today's Visits",
              trailing: TextButton(
                onPressed: () {},
                child: const Text('View all'),
              ),
              child: const Text('section-child'),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text("Today's Visits"), findsOneWidget);
      expect(find.text('View all'), findsOneWidget);
      expect(find.text('section-child'), findsOneWidget);
      expect(find.byType(Card), findsOneWidget);
    });

    testWidgets('renders without a trailing widget', (tester) async {
      await tester.pumpWidget(
        _wrap(
          const Scaffold(
            body: DashboardSection(
              title: 'Fees',
              child: Text('fees-child'),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Fees'), findsOneWidget);
      expect(find.text('fees-child'), findsOneWidget);
      expect(find.byType(TextButton), findsNothing);
    });
  });
}
