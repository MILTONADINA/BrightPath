// test/features/clinic/nurse_home_screen_test.dart
//
// Widget tests for NurseHomeScreen: empty / populated / loading / error states
// of today's visits, plus navigation taps through a GoRouter harness. Every
// provider that would touch the network, secure storage, or Supabase is
// overridden with in-memory fakes.

import 'dart:async';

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
import 'package:brightpath/features/clinic/data/student_directory_sync.dart';
import 'package:brightpath/features/clinic/models/clinic_visit.dart';
import 'package:brightpath/features/clinic/providers/clinic_providers.dart';
import 'package:brightpath/features/clinic/screens/nurse_home_screen.dart';

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';

GoRouter _router() => GoRouter(
      initialLocation: '/clinic',
      routes: [
        GoRoute(path: '/clinic', builder: (_, __) => const NurseHomeScreen()),
        GoRoute(
          path: '/clinic/visit/new',
          builder: (_, __) => const Scaffold(body: Text('new-visit-route')),
        ),
        GoRoute(
          path: '/clinic/visits',
          builder: (_, __) => const Scaffold(body: Text('all-visits-route')),
        ),
        GoRoute(
          path: '/messages',
          builder: (_, __) => const Scaffold(body: Text('messages-route')),
        ),
      ],
    );

/// Pumps the screen on a tall surface so every dashboard child is laid out.
/// [today] supplies the todayClinicVisitsProvider future (canned, throwing,
/// or never-completing for the loading state).
Future<void> _pumpScreen(
  WidgetTester tester, {
  required Future<List<ClinicVisit>> Function() today,
  TenantClock? tenantClock,
  bool settle = true,
}) async {
  await tester.binding.setSurfaceSize(const Size(800, 1600));
  addTearDown(() => tester.binding.setSurfaceSize(null));

  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();

  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        isOnlineProvider.overrideWithValue(true),
        clinicStudentDirectoryPrimeProvider.overrideWith((ref) async {}),
        syncQueueProvider.overrideWithValue(queue),
        authProvider.overrideWith(FakeAuthNotifier.new),
        if (tenantClock != null)
          tenantClockProvider.overrideWithValue(tenantClock),
        todayClinicVisitsProvider.overrideWith((ref) => today()),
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
  ClinicVisit(id: 'v1', studentId: 's1', complaint: 'Headache'),
  ClinicVisit(id: 'v2', studentId: 's2', complaint: ''),
  ClinicVisit(id: 'v3', studentId: 's3', complaint: 'Stomach ache'),
  ClinicVisit(id: 'v4', studentId: 's4', complaint: 'Sprained ankle'),
];

void main() {
  group('NurseHomeScreen — layout', () {
    testWidgets('renders chrome, greeting and the prominent log action',
        (tester) async {
      await _pumpScreen(tester, today: () async => const []);

      expect(find.text('Clinic'), findsOneWidget);
      expect(find.textContaining('Good '), findsOneWidget);
      expect(find.text('School clinic'), findsOneWidget);
      expect(find.text('Log Clinic Visit'), findsOneWidget);
      expect(
        find.text('Works offline — syncs when connected'),
        findsOneWidget,
      );
      expect(find.text("Today's Visits"), findsOneWidget);
      expect(find.text('View all'), findsOneWidget);
    });

    testWidgets('greeting follows the tenant timezone, not the device timezone',
        (tester) async {
      await _pumpScreen(
        tester,
        today: () async => const [],
        tenantClock: TenantClock(
          'Africa/Nairobi',
          instant: () => DateTime.parse('2026-08-21T15:30:00Z'),
        ),
      );

      expect(find.text('Good evening'), findsOneWidget);
      expect(find.text('Good morning'), findsNothing);
    });
  });

  group("NurseHomeScreen — today's visits states", () {
    testWidgets('empty list shows the calm empty state', (tester) async {
      await _pumpScreen(tester, today: () async => const []);

      expect(find.text('No visits logged yet today.'), findsOneWidget);
    });

    testWidgets('populated list shows the count and a 3-row preview',
        (tester) async {
      await _pumpScreen(tester, today: () async => _visits);

      expect(find.text('4 visits today'), findsOneWidget);
      expect(find.text('Headache'), findsOneWidget);
      // Empty complaint falls back to the generic label.
      expect(find.text('Clinic visit'), findsOneWidget);
      expect(find.text('Stomach ache'), findsOneWidget);
      // Preview is capped at 3 — the 4th visit is not rendered.
      expect(find.text('Sprained ankle'), findsNothing);
    });

    testWidgets('singular count for exactly one visit', (tester) async {
      await _pumpScreen(
        tester,
        today: () async =>
            const [ClinicVisit(id: 'v1', studentId: 's1', complaint: 'Cut')],
      );

      expect(find.text('1 visit today'), findsOneWidget);
    });

    testWidgets('shows a spinner while loading', (tester) async {
      final never = Completer<List<ClinicVisit>>();
      await _pumpScreen(tester, today: () => never.future, settle: false);

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('error is visibly different from no visits today',
        (tester) async {
      await _pumpScreen(
        tester,
        today: () => Future<List<ClinicVisit>>.error(StateError('boom')),
      );

      expect(find.text('Error'), findsOneWidget);
      expect(find.text('Check your connection and try again.'), findsOneWidget);
      expect(find.text('No visits logged yet today.'), findsNothing);
    });
  });

  group('NurseHomeScreen — navigation', () {
    testWidgets('tapping Log Clinic Visit goes to /clinic/visit/new',
        (tester) async {
      await _pumpScreen(tester, today: () async => const []);

      await tester.tap(find.text('Log Clinic Visit'));
      await tester.pumpAndSettle();

      expect(find.text('new-visit-route'), findsOneWidget);
    });

    testWidgets('tapping View all goes to /clinic/visits', (tester) async {
      await _pumpScreen(tester, today: () async => const []);

      await tester.tap(find.text('View all'));
      await tester.pumpAndSettle();

      expect(find.text('all-visits-route'), findsOneWidget);
    });

    testWidgets('tapping the notifications icon goes to /messages',
        (tester) async {
      await _pumpScreen(tester, today: () async => const []);

      await tester.tap(find.byIcon(Icons.notifications_outlined));
      await tester.pumpAndSettle();

      expect(find.text('messages-route'), findsOneWidget);
    });
  });
}
