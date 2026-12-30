// test/features/clinic/clinic_visits_screen_test.dart
//
// Widget tests for ClinicVisitsScreen: list rendering from an overridden
// clinicVisitsProvider, empty / loading / error states, pull-to-refresh, and
// the FAB navigating to the new-visit form via a GoRouter harness.

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/clinic/models/clinic_visit.dart';
import 'package:brightpath/features/clinic/providers/clinic_providers.dart';
import 'package:brightpath/features/clinic/screens/clinic_visits_screen.dart';

GoRouter _router() => GoRouter(
      initialLocation: '/clinic/visits',
      routes: [
        GoRoute(
          path: '/clinic/visits',
          builder: (_, __) => const ClinicVisitsScreen(),
        ),
        GoRoute(
          path: '/clinic/visit/new',
          builder: (_, __) => const Scaffold(body: Text('new-visit-route')),
        ),
      ],
    );

Future<void> _pumpScreen(
  WidgetTester tester, {
  required Future<List<ClinicVisit>> Function() visits,
  bool settle = true,
}) async {
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        isOnlineProvider.overrideWithValue(true),
        syncStateProvider.overrideWithValue(
          const SyncState(pendingCount: 0, failedCount: 0),
        ),
        clinicVisitsProvider.overrideWith((ref) => visits()),
      ],
      child: MaterialApp.router(routerConfig: _router()),
    ),
  );
  if (settle) {
    await tester.pumpAndSettle();
  } else {
    await tester.pump();
  }
}

const _visits = [
  ClinicVisit(
    id: 'v1',
    studentId: 's1',
    complaint: 'Headache',
    visitTime: '09:30',
    status: 'discharged',
    temperature: 37.5,
  ),
  // No time/status/temperature and an empty complaint — exercises the
  // fallback title, the null subtitle and the null trailing branches.
  ClinicVisit(id: 'v2', studentId: 's2', complaint: ''),
];

void main() {
  group('ClinicVisitsScreen — list rendering', () {
    testWidgets('renders visit tiles with subtitle and temperature',
        (tester) async {
      await _pumpScreen(tester, visits: () async => _visits);

      expect(find.text('Clinic Visits'), findsOneWidget);
      expect(find.text('Headache'), findsOneWidget);
      // visit_time • status label joined subtitle.
      expect(find.text('09:30 • Discharged'), findsOneWidget);
      expect(find.text('37.5°'), findsOneWidget);
      // Empty complaint falls back to the generic title.
      expect(find.text('Clinic visit'), findsOneWidget);
      expect(find.byType(ListTile), findsNWidgets(2));
    });

    testWidgets('pull-to-refresh invalidates and reloads the provider',
        (tester) async {
      var loads = 0;
      await _pumpScreen(
        tester,
        visits: () async {
          loads++;
          return _visits;
        },
      );
      expect(loads, 1);

      await tester.fling(find.byType(ListView), const Offset(0, 300), 1000);
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();

      expect(loads, greaterThan(1));
      expect(find.text('Headache'), findsOneWidget);
    });

    testWidgets('labels an optimistic queued visit as pending sync',
        (tester) async {
      await _pumpScreen(
        tester,
        visits: () async => const [
          ClinicVisit(
            id: 'queued',
            studentId: 'student',
            complaint: 'Sprain',
            localSyncStatus: 'pending',
          ),
        ],
      );

      expect(find.text('Pending sync'), findsOneWidget);
    });
  });

  group('ClinicVisitsScreen — states', () {
    testWidgets('empty list shows the empty state', (tester) async {
      await _pumpScreen(tester, visits: () async => const []);

      expect(find.text('No clinic visits yet'), findsOneWidget);
      expect(
        find.text('Tap "Log Visit" to record a student visit.'),
        findsOneWidget,
      );
    });

    testWidgets('shows a spinner while loading', (tester) async {
      final never = Completer<List<ClinicVisit>>();
      await _pumpScreen(tester, visits: () => never.future, settle: false);

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('error is visibly different from an empty medical log',
        (tester) async {
      await _pumpScreen(
        tester,
        visits: () => Future<List<ClinicVisit>>.error(StateError('boom')),
      );

      expect(find.text('Error'), findsOneWidget);
      expect(find.text('Check your connection and try again.'), findsOneWidget);
      expect(find.text('No clinic visits yet'), findsNothing);
    });
  });

  group('ClinicVisitsScreen — navigation', () {
    testWidgets('FAB navigates to /clinic/visit/new', (tester) async {
      await _pumpScreen(tester, visits: () async => const []);

      await tester.tap(find.text('Log Visit'));
      await tester.pumpAndSettle();

      expect(find.text('new-visit-route'), findsOneWidget);
    });
  });
}
