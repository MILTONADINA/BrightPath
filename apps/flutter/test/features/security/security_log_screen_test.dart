// Widget tests for SecurityLogScreen:
//   - both tabs render with the app-bar chrome
//   - rounds tab: loading spinner, populated list of RoundTiles, empty state,
//     and pull-to-refresh re-querying the provider
//   - incidents tab: populated list of IncidentTiles and empty state
//   - both FABs navigate to their forms
//
// roundsProvider/incidentsProvider are overridden with canned data;
// isOnlineProvider/syncStateProvider feed the SyncStatusIndicator so no
// connectivity plugin or queue is ever touched.

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
// flutter_riverpod 3.x does not re-export the `Override` type from its main
// barrel; it lives in the `misc.dart` sub-library.
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/security/models/security_incident.dart';
import 'package:brightpath/features/security/models/security_round.dart';
import 'package:brightpath/features/security/providers/security_providers.dart';
import 'package:brightpath/features/security/screens/security_log_screen.dart';
import 'package:brightpath/features/security/screens/security_log_tiles.dart';

const _rounds = [
  SecurityRound(
    id: 'r1',
    checkpoint: 'Main Gate',
    status: 'clear',
    roundTime: '07:30',
  ),
  SecurityRound(
    id: 'r2',
    checkpoint: 'Perimeter Fence',
    status: 'issue',
    roundTime: '22:15',
  ),
];
const _incidents = [
  SecurityIncident(
    id: 'i1',
    incidentType: 'Theft',
    severity: 'high',
    title: 'Stolen bike',
    location: 'Parking Lot',
  ),
  SecurityIncident(
    id: 'i2',
    incidentType: 'Vandalism',
    severity: 'low',
    title: 'Broken window',
  ),
];

Future<void> _pumpLog(
  WidgetTester tester, {
  required List<Override> overrides,
}) async {
  final router = GoRouter(
    initialLocation: '/security/log',
    routes: [
      GoRoute(
        path: '/security/log',
        builder: (_, __) => const SecurityLogScreen(),
      ),
      GoRoute(
        path: '/security/round/new',
        builder: (_, __) => const Scaffold(body: Text('round-form-stub')),
      ),
      GoRoute(
        path: '/security/incident/new',
        builder: (_, __) => const Scaffold(body: Text('incident-form-stub')),
      ),
    ],
  );

  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        isOnlineProvider.overrideWithValue(true),
        syncStateProvider.overrideWithValue(const SyncState()),
        ...overrides,
      ],
      child: MaterialApp.router(routerConfig: router),
    ),
  );
}

List<Override> _dataOverrides({
  List<SecurityRound> rounds = const [],
  List<SecurityIncident> incidents = const [],
}) =>
    [
      roundsProvider.overrideWith((ref) async => rounds),
      incidentsProvider.overrideWith((ref) async => incidents),
    ];

void main() {
  group('SecurityLogScreen — chrome', () {
    testWidgets('renders the title and both tabs', (tester) async {
      await _pumpLog(tester, overrides: _dataOverrides());
      await tester.pumpAndSettle();

      expect(find.text('Security Log'), findsOneWidget);
      expect(find.text('Rounds'), findsOneWidget);
      expect(find.text('Incidents'), findsOneWidget);
    });
  });

  group('SecurityLogScreen — rounds tab', () {
    testWidgets('shows a spinner while rounds load', (tester) async {
      final never = Completer<List<SecurityRound>>();
      await _pumpLog(
        tester,
        overrides: [
          roundsProvider.overrideWith((ref) => never.future),
          incidentsProvider.overrideWith((ref) async => const []),
        ],
      );
      await tester.pump();

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('lists one RoundTile per round', (tester) async {
      await _pumpLog(tester, overrides: _dataOverrides(rounds: _rounds));
      await tester.pumpAndSettle();

      expect(find.byType(RoundTile), findsNWidgets(2));
      expect(find.text('Main Gate'), findsOneWidget);
      expect(find.text('All clear'), findsOneWidget);
      expect(find.text('Perimeter Fence'), findsOneWidget);
      expect(find.text('Issue found'), findsOneWidget);
    });

    testWidgets('shows the rounds empty state when there are none',
        (tester) async {
      await _pumpLog(tester, overrides: _dataOverrides());
      await tester.pumpAndSettle();

      expect(find.text('No rounds yet'), findsOneWidget);
      expect(
        find.text('Tap "New Round" to log a patrol checkpoint.'),
        findsOneWidget,
      );
    });

    testWidgets('a provider error is not rendered as an empty rounds log',
        (tester) async {
      await _pumpLog(
        tester,
        overrides: [
          roundsProvider.overrideWith(
            (ref) async => throw StateError('boom'),
          ),
          incidentsProvider.overrideWith((ref) async => const []),
        ],
      );
      await tester.pumpAndSettle();

      expect(find.text('Error'), findsOneWidget);
      expect(find.text('Check your connection and try again.'), findsOneWidget);
      expect(find.text('No rounds yet'), findsNothing);
    });

    testWidgets('pull-to-refresh re-queries the rounds provider',
        (tester) async {
      var fetches = 0;
      await _pumpLog(
        tester,
        overrides: [
          roundsProvider.overrideWith((ref) async {
            fetches++;
            return _rounds;
          }),
          incidentsProvider.overrideWith((ref) async => const []),
        ],
      );
      await tester.pumpAndSettle();
      expect(fetches, 1);

      await tester.fling(
        find.byType(ListView).first,
        const Offset(0, 300),
        1000,
      );
      await tester.pumpAndSettle();

      expect(fetches, greaterThan(1));
      expect(find.byType(RoundTile), findsNWidgets(2));
    });

    testWidgets('the New Round FAB navigates to /security/round/new',
        (tester) async {
      await _pumpLog(tester, overrides: _dataOverrides());
      await tester.pumpAndSettle();

      await tester.tap(find.text('New Round'));
      await tester.pumpAndSettle();

      expect(find.text('round-form-stub'), findsOneWidget);
    });
  });

  group('SecurityLogScreen — incidents tab', () {
    Future<void> switchToIncidents(WidgetTester tester) async {
      await tester.tap(find.text('Incidents'));
      await tester.pumpAndSettle();
    }

    testWidgets('lists one IncidentTile per incident', (tester) async {
      await _pumpLog(
        tester,
        overrides: _dataOverrides(incidents: _incidents),
      );
      await tester.pumpAndSettle();
      await switchToIncidents(tester);

      expect(find.byType(IncidentTile), findsNWidgets(2));
      expect(find.text('Stolen bike'), findsOneWidget);
      expect(find.text('Theft • Parking Lot'), findsOneWidget);
      expect(find.text('High'), findsOneWidget);
      expect(find.text('Broken window'), findsOneWidget);
      expect(find.text('Low'), findsOneWidget);
    });

    testWidgets('shows the incidents empty state when there are none',
        (tester) async {
      await _pumpLog(tester, overrides: _dataOverrides());
      await tester.pumpAndSettle();
      await switchToIncidents(tester);

      expect(find.text('No incidents yet'), findsOneWidget);
      expect(
        find.text('Tap "New Incident" to report a security event.'),
        findsOneWidget,
      );
    });

    testWidgets('a provider error is not rendered as an empty incidents log',
        (tester) async {
      await _pumpLog(
        tester,
        overrides: [
          roundsProvider.overrideWith((ref) async => const []),
          incidentsProvider.overrideWith(
            (ref) async => throw StateError('boom'),
          ),
        ],
      );
      await tester.pumpAndSettle();
      await switchToIncidents(tester);

      expect(find.text('Error'), findsOneWidget);
      expect(find.text('Check your connection and try again.'), findsOneWidget);
      expect(find.text('No incidents yet'), findsNothing);
    });

    testWidgets('pull-to-refresh re-queries the incidents provider',
        (tester) async {
      var fetches = 0;
      await _pumpLog(
        tester,
        overrides: [
          roundsProvider.overrideWith((ref) async => const []),
          incidentsProvider.overrideWith((ref) async {
            fetches++;
            return _incidents;
          }),
        ],
      );
      await tester.pumpAndSettle();
      await switchToIncidents(tester);
      expect(fetches, 1);

      await tester.fling(
        find.byType(ListView).first,
        const Offset(0, 300),
        1000,
      );
      await tester.pumpAndSettle();

      expect(fetches, greaterThan(1));
      expect(find.byType(IncidentTile), findsNWidgets(2));
    });

    testWidgets('the New Incident FAB navigates to /security/incident/new',
        (tester) async {
      await _pumpLog(tester, overrides: _dataOverrides());
      await tester.pumpAndSettle();
      await switchToIncidents(tester);

      await tester.tap(find.text('New Incident'));
      await tester.pumpAndSettle();

      expect(find.text('incident-form-stub'), findsOneWidget);
    });
  });
}
