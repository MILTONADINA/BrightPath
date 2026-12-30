// Widget tests for SecurityHomeScreen:
//   - greeting + static chrome render
//   - empty providers → calm recent-activity empty state
//   - populated providers → recent-activity rows
//   - action taps navigate: Today's Rounds → /security/rounds,
//     Log Incident → /security/incident/new, View all → /security/log,
//     notifications icon → /messages
//
// Every provider that could touch the network, Supabase, or a platform channel
// is overridden: todayRoundsProvider/incidentsProvider with canned data,
// authProvider with a fake notifier, syncQueueProvider with a real
// SyncQueueManager backed by FakeSecureStorage, isOnlineProvider with a value.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/core/time/tenant_clock_provider.dart';
import 'package:brightpath/features/dashboard/screens/dashboard_scaffold.dart';
import 'package:brightpath/features/security/data/security_api.dart';
import 'package:brightpath/features/security/models/security_incident.dart';
import 'package:brightpath/features/security/models/security_round.dart';
import 'package:brightpath/features/security/providers/security_providers.dart';
import 'package:brightpath/features/security/screens/security_home_screen.dart';

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_secure_storage.dart';

/// Fake AuthNotifier returning a fixed AuthState so build() never reaches
/// Supabase.instance. The tenant timezone is part of the signed-in identity —
/// `tenantClockProvider` reads it, and every school-day/greeting value on this
/// screen is derived from it rather than from the device zone.
class _FakeAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['security_guard'],
        tenantId: 'tenant-1',
        tenantTimezone: _tenantZone,
      );
}

const _tenantZone = 'Africa/Nairobi';

/// 18:30 in Nairobi. Deliberately an instant whose greeting differs from the
/// UTC bootstrap fallback ("Good afternoon" at 15:30Z) so the assertion below
/// fails if the screen ever stops reading the tenant zone.
final _fixedInstant = DateTime.utc(2026, 3, 4, 15, 30);

const _rounds = [
  SecurityRound(id: 'r1', checkpoint: 'Main Gate'),
  SecurityRound(id: 'r2', checkpoint: 'Reception'),
];
const _incidents = [
  SecurityIncident(
    id: 'i1',
    incidentType: 'Theft',
    severity: 'high',
    title: 'Stolen bike',
  ),
];

Future<void> _pumpHome(
  WidgetTester tester, {
  List<SecurityRound> rounds = const [],
  List<SecurityIncident> incidents = const [],
}) async {
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();

  final router = GoRouter(
    initialLocation: '/security',
    routes: [
      GoRoute(
        path: '/security',
        builder: (_, __) => const SecurityHomeScreen(),
      ),
      GoRoute(
        path: '/security/rounds',
        builder: (_, __) => const Scaffold(body: Text('todays-rounds-stub')),
      ),
      GoRoute(
        path: '/security/incident/new',
        builder: (_, __) => const Scaffold(body: Text('incident-form-stub')),
      ),
      GoRoute(
        path: '/security/log',
        builder: (_, __) => const Scaffold(body: Text('security-log-stub')),
      ),
      GoRoute(
        path: '/messages',
        builder: (_, __) => const Scaffold(body: Text('messages-stub')),
      ),
    ],
  );

  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        todayRoundsProvider.overrideWith(
          (ref) async => TodayRoundsSummary(
            rounds: rounds,
            total: rounds.length,
          ),
        ),
        incidentsProvider.overrideWith((ref) async => incidents),
        authProvider.overrideWith(_FakeAuthNotifier.new),
        tenantClockProvider.overrideWithValue(
          TenantClock(_tenantZone, instant: () => _fixedInstant),
        ),
        syncQueueProvider.overrideWithValue(queue),
        isOnlineProvider.overrideWithValue(true),
      ],
      child: MaterialApp.router(routerConfig: router),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  group('SecurityHomeScreen', () {
    testWidgets('renders the greeting, actions and recent-activity section',
        (tester) async {
      await _pumpHome(tester);

      expect(find.text('Security'), findsOneWidget);
      expect(find.text('Good evening'), findsOneWidget);
      expect(
        greetingFor(TenantClock(_tenantZone, instant: () => _fixedInstant).now),
        'Good evening',
      );
      expect(find.text('Campus security'), findsOneWidget);
      expect(find.text("Today's Rounds"), findsOneWidget);
      expect(find.text('Log Incident'), findsOneWidget);
      expect(find.text('Recent Activity'), findsOneWidget);
      expect(find.text('View all'), findsOneWidget);
      expect(find.byIcon(Icons.directions_walk), findsOneWidget);
      expect(find.byIcon(Icons.report), findsOneWidget);
    });

    testWidgets('shows the calm empty state when nothing is logged yet',
        (tester) async {
      await _pumpHome(tester);

      expect(
        find.text('No rounds or incidents logged yet today.'),
        findsOneWidget,
      );
    });

    testWidgets('shows recent-activity rows when populated', (tester) async {
      await _pumpHome(tester, rounds: _rounds, incidents: _incidents);

      expect(find.text('2 rounds today'), findsOneWidget);
      expect(find.text('1 incident reported'), findsOneWidget);
      expect(
        find.text('No rounds or incidents logged yet today.'),
        findsNothing,
      );
    });

    testWidgets("tapping Today's Rounds navigates to /security/rounds",
        (tester) async {
      await _pumpHome(tester);

      await tester.tap(find.text("Today's Rounds"));
      await tester.pumpAndSettle();

      expect(find.text('todays-rounds-stub'), findsOneWidget);
    });

    testWidgets('tapping Log Incident navigates to /security/incident/new',
        (tester) async {
      await _pumpHome(tester);

      await tester.tap(find.text('Log Incident'));
      await tester.pumpAndSettle();

      expect(find.text('incident-form-stub'), findsOneWidget);
    });

    testWidgets('tapping View all navigates to /security/log', (tester) async {
      await _pumpHome(tester);

      // The home now lists more actions, so the link is below the fold.
      await tester.ensureVisible(find.text('View all'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('View all'));
      await tester.pumpAndSettle();

      expect(find.text('security-log-stub'), findsOneWidget);
    });

    testWidgets('tapping the notifications icon navigates to /messages',
        (tester) async {
      await _pumpHome(tester);

      await tester.tap(find.byIcon(Icons.notifications_outlined));
      await tester.pumpAndSettle();

      expect(find.text('messages-stub'), findsOneWidget);
    });
  });
}
