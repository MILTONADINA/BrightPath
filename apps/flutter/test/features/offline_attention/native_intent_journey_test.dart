// Feature 57, native typed-intent journey steps 1 to 4 (b1229 b3 P4-35),
// through the routed screens.
//
// Real code: the security and management homes, the shipped Offline and
// "Needs attention" route lists, the round save service, the production default
// sealer, the Drift store and the dispatcher. Faked: the signed-in user,
// connectivity, the intent transport, the capture lease, the session
// generation, the home's data reads, the platform keystore channel and the
// device queue's storage. The router is a test one, so the production router
// and its capability redirect are not exercised, and capture calls the save
// service rather than the round form. The admitting release gate is a TEST
// override; production stays disabled.

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/router/offline_routes.dart';
import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/core/time/tenant_clock_provider.dart';
import 'package:brightpath/features/dashboard/screens/home_screen.dart';
import 'package:brightpath/features/offline_attention/offline_attention_routes.dart';
import 'package:brightpath/features/security/data/security_api.dart';
import 'package:brightpath/features/security/models/security_incident.dart';
import 'package:brightpath/features/security/providers/security_providers.dart';
import 'package:brightpath/features/security/screens/round_intent_save.dart';
import 'package:brightpath/features/security/screens/security_home_screen.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../core/offline/intent/intent_test_support.dart';
import '../../helpers/production_intent_sealer.dart';
import 'attention_test_helpers.dart';

const _principal = 'guard-a';
const _tenant = 'tenant-1';
const _school = 'school-1';

class _Guard extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['security_guard'],
        tenantId: _tenant,
        tenantTimezone: 'Africa/Nairobi',
        organizationId: _school,
        user: User(
          id: _principal,
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-01-01T00:00:00Z',
        ),
      );
}

void main() {
  final entry = find.byKey(const Key('offline-entry'));

  Future<void> pumpHome(
    WidgetTester tester,
    Widget home,
    List<Object> overrides,
  ) async {
    final router = GoRouter(
      initialLocation: '/home',
      routes: [
        GoRoute(path: '/home', builder: (_, __) => home),
        ...offlineRoutes,
        ...offlineAttentionRoutes,
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [...overrides.cast()],
        child: MaterialApp.router(routerConfig: router),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('management home shows the way in with and without its stats', (
    tester,
  ) async {
    for (final fails in [false, true]) {
      await pumpHome(tester, const HomeScreen(), [
        dashboardStatsProvider.overrideWith(
          (_) async => fails ? throw StateError('offline') : <String, dynamic>{},
        ),
      ]);
      expect(entry, findsOneWidget, reason: 'stats failed: $fails');
      expect(tester.getSize(entry).height, greaterThanOrEqualTo(48));
      await tester.pumpWidget(const SizedBox());
    }
  });

  testWidgets(
    'a patrol round kept offline is reached from the security home, names only '
    'its own principal\'s work, and leaves once committed',
    (tester) async {
      late AppDatabase db;
      late ProviderContainer container;
      final transport = FakeTransport();
      var online = false;
      await tester.runAsync(() async {
        db = memoryDb();
        final queue = await attentionQueue(const []);
        final sealer = await productionIntentSealer();
        container = ProviderContainer(
          overrides: [
            authProvider.overrideWith(_Guard.new),
            appDatabaseProvider.overrideWithValue(db),
            intentPayloadSealerProvider.overrideWithValue(sealer),
            intentReleaseGateProvider.overrideWithValue(gateAll),
            intentTransportProvider.overrideWithValue(transport),
            intentCaptureLeaseProvider.overrideWithValue(
              AdmittingCaptureLease(),
            ),
            intentSessionGenerationProvider.overrideWithValue(
              () async => 'generation-1',
            ),
            isOnlineProvider.overrideWith((_) => online),
            syncQueueProvider.overrideWithValue(queue),
            todayRoundsProvider.overrideWith(
              (ref) async => const TodayRoundsSummary(rounds: [], total: 0),
            ),
            incidentsProvider.overrideWith((ref) async => <SecurityIncident>[]),
            tenantClockProvider.overrideWithValue(TenantClock('Africa/Nairobi')),
          ],
        );
      });
      addTearDown(container.dispose);
      addTearDown(() => db.close());

      final own = IntentPartition.require(
        principalId: _principal,
        tenantId: _tenant,
        schoolId: _school,
      );
      final other = IntentPartition.require(
        principalId: 'guard-b',
        tenantId: _tenant,
        schoolId: _school,
      );
      // Capture: the shipped save service, once per principal.
      late String ownId;
      late String otherId;
      await tester.runAsync(() async {
        final context = container.read(intentSaveContextProvider);
        for (final (partition, record) in [(other, recordB), (own, recordA)]) {
          final saved = await saveRoundIntent(
            intents: context,
            partition: partition,
            roundId: record,
            checkpoint: 'Main gate',
            occurredAt: DateTime.utc(2026, 11, 12, 20),
          );
          expect(saved.success, isTrue, reason: saved.errorMessage);
          expect(saved.savedOffline, isTrue);
        }
        final store = container.read(intentStoreProvider);
        ownId = (await store.load(own)).intents.single.intentId;
        otherId = (await store.load(other)).intents.single.intentId;
      });

      final router = GoRouter(
        initialLocation: '/home',
        routes: [
          GoRoute(path: '/home', builder: (_, __) => const SecurityHomeScreen()),
          ...offlineRoutes,
          ...offlineAttentionRoutes,
        ],
      );
      addTearDown(router.dispose);

      Future<void> settle() async {
        for (var i = 0; i < 5; i++) {
          await tester.runAsync(
            () => Future<void>.delayed(const Duration(milliseconds: 50)),
          );
          await tester.pumpAndSettle();
        }
      }

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp.router(routerConfig: router),
        ),
      );
      await settle();

      // Way in, then the list. No id is typed.
      await tester.ensureVisible(entry);
      await tester.tap(entry);
      await settle();
      await tester.tap(find.byKey(const Key('offline-other-work-open')));
      await settle();
      expect(find.byKey(ValueKey('attention-work-$ownId')), findsOneWidget);
      expect(find.byKey(ValueKey('attention-work-$otherId')), findsNothing);

      // Reconnect: the typed result takes it off the waiting list.
      await tester.runAsync(() async {
        online = true;
        final states =
            await container.read(intentDispatcherProvider).sendNow([ownId]);
        expect(states[ownId], IntentState.committed);
      });
      await settle();
      expect(find.byKey(ValueKey('attention-work-$ownId')), findsNothing);
      expect(transport.sentPartitions.single.principalId, _principal);

      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 1));
    },
  );

  test('the shipped release gate admits nothing, so capture is refused', () async {
    TestWidgetsFlutterBinding.ensureInitialized();
    final db = memoryDb();
    final container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(_Guard.new),
        appDatabaseProvider.overrideWithValue(db),
      ],
    );
    addTearDown(container.dispose);
    addTearDown(db.close);
    expect(container.read(intentReleaseGateProvider).anyAdmitted, isFalse);

    final saved = await saveRoundIntent(
      intents: container.read(intentSaveContextProvider),
      partition: IntentPartition.require(
        principalId: _principal,
        tenantId: _tenant,
        schoolId: _school,
      ),
      roundId: recordA,
      checkpoint: 'Main gate',
      occurredAt: DateTime.utc(2026, 11, 12, 20),
    );

    expect(saved.success, isFalse);
    expect(await db.select(db.offlineIntents).get(), isEmpty);
  });
}
