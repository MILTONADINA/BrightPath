// test/features/sync_repair/sync_routes_admission_test.dart
//
// Feature 41 FR-009, local custody screens (ruled 2026-12-23): a signed-in
// person can always reach their own unsent work, and nobody else can. Every
// case drives the production `routerProvider` with the production rules and no
// capability projection.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/authenticated_reachability.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_entries.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_screen.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:brightpath/l10n/sync/sync_l10n.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:connectivity_plus_platform_interface/connectivity_plus_platform_interface.dart'
    show ConnectivityPlatform;
import 'package:drift/native.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/offline_admission_fixtures.dart';
import 'conflict_exit_host.dart';

/// The screens that list the person's own rows.
const _listing = ['/sync/conflicts', '/sync/repair', '/offline/attention'];

/// The pages those screens link to: local text, no row.
const _linked = [
  '/offline/support',
  '/offline/side-state/unauthorized',
  '/offline/side-state/revoked',
  '/offline/side-state/profileDisabled',
  '/offline/side-state/unsupportedAppVersion',
  '/offline/side-state/providerDegraded',
];

/// Every local custody screen; `/offline` shows counts, not rows.
const _screens = [..._listing, '/offline', ..._linked];

// `/offline/preload` is not listed.

const _preloadUnavailable = 'Downloading data to use offline is not available.';

/// Wi-Fi up, so the app's own reachability probe runs as it does on a phone.
class _Wifi extends ConnectivityPlatform {
  @override
  Future<List<ConnectivityResult>> checkConnectivity() async =>
      const [ConnectivityResult.wifi];

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged =>
      const Stream.empty();
}

/// Lets the live count query of the Offline section answer.
Future<void> _settleCounts(WidgetTester tester) async {
  for (var i = 0; i < 6; i++) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 20)),
    );
    await tester.pump(const Duration(milliseconds: 100));
  }
}

class _SignedOut extends AuthNotifier {
  @override
  AuthState build() => const AuthState(status: AuthStatus.unauthenticated);
}

class _Restoring extends AuthNotifier {
  @override
  AuthState build() => const AuthState();
}

Future<ProviderContainer> _pump(
  WidgetTester tester, {
  required AuthNotifier Function() auth,
  required SyncQueueManager queue,
  required RecordingBoundary api,
  List<dynamic> overrides = const [],
}) async {
  tester.view.physicalSize = const Size(800, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final original = ConnectivityPlatform.instance;
  ConnectivityPlatform.instance = _Wifi();
  addTearDown(() => ConnectivityPlatform.instance = original);
  // Sign-in publishes the session scope; "Needs attention" reads it there.
  if (auth == signedIn) {
    final keys = FakeSecureStorage();
    await writeSyncSessionUserFence(keys, 'user-a');
    await writeSyncSessionTenantFence(keys, 'tenant-1');
    await writeSyncSessionOrganizationFence(keys, 'org-a');
    addTearDown(() => clearSyncSessionFence(keys));
  }
  final container = ProviderContainer(
    overrides: [
      authProvider.overrideWith(auth),
      apiClientProvider.overrideWithValue(api),
      syncQueueProvider.overrideWithValue(queue),
      syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
      ...overrides.cast(),
    ],
  );
  addTearDown(container.dispose);
  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: MaterialApp.router(
        routerConfig: container.read(routerProvider),
        localizationsDelegates: const [
          SyncLocalizations.delegate,
          ...AppLocalizations.localizationsDelegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        // The app's banner stack, which watches reachability on every screen.
        builder: (context, child) => SyncStatusBanner(child: child!),
      ),
    ),
  );
  await tester.pump();
  return container;
}

/// One row of each kind the screens list: a conflict and a failed change, for
/// the signed-in teacher and for everyone who is not them.
Future<SyncQueueManager> _queue() => queueHolding([
      for (final (who, userId, tenantId, schoolId) in const [
        ('own', 'user-a', 'tenant-1', 'org-a'),
        ('other-person', 'user-b', 'tenant-1', 'org-a'),
        ('other-tenant', 'user-a', 'tenant-2', 'org-a'),
        ('other-school', 'user-a', 'tenant-1', 'org-b'),
        ('no-school', 'user-a', 'tenant-1', ''),
        ('no-owner', '', 'tenant-1', 'org-a'),
      ])
        for (final status in [SyncStatus.conflicted, SyncStatus.failed])
          conflictedOp(
            '$who-${status.name}',
            table: 'table_${who}_${status.name}',
            userId: userId,
            tenantId: tenantId,
            schoolId: schoolId,
            status: status,
          ),
    ]);

String _location(ProviderContainer container) =>
    container.read(routerProvider).state.uri.path;

void main() {
  for (final (session, auth) in [
    ('signed out', _SignedOut.new),
    ('still loading', _Restoring.new),
  ]) {
    testWidgets('a $session session reaches none of them', (tester) async {
      final container = await _pump(
        tester,
        auth: auth,
        queue: await _queue(),
        api: RecordingBoundary(),
      );
      final router = container.read(routerProvider);
      router.go('/attendance');
      await tester.pumpAndSettle();
      final today = _location(container);

      for (final screen in _screens) {
        router.go(screen);
        await tester.pumpAndSettle();
        expect(_location(container), today, reason: screen);
        expect(today, '/login', reason: screen);
      }
    });
  }

  for (final screen in _listing) {
    testWidgets(
        'signed in: $screen opens, shows only this person\'s rows of this '
        'tenant and school, and calls nothing', (tester) async {
      final api = RecordingBoundary();
      final queue = await _queue();
      final before = queue.all.length;
      final container = await _pump(
        tester,
        auth: signedIn,
        queue: queue,
        api: api,
      );
      await tester.pumpAndSettle();
      // The app's own reachability probe has run before any of these opens.
      expect(api.paths, contains(kAuthenticatedProbePath));
      api.paths.clear();

      container.read(routerProvider).go(screen);
      await tester.pumpAndSettle();

      expect(_location(container), screen);
      expect(api.paths, isEmpty);
      expect(queue.all, hasLength(before));
      // Some screens print a table name with spaces.
      final shown = tester
          .widgetList<Text>(find.byType(Text))
          .map((text) => text.data ?? '')
          .join(' | ')
          .replaceAll('_', ' ');
      // The teacher's own work is there.
      expect(shown, contains('table own '), reason: shown);
      for (final who in [
        'other-person',
        'other-tenant',
        'other-school',
        'no-school',
        'no-owner',
      ]) {
        expect(shown, isNot(contains('table $who ')), reason: shown);
      }
      // The teacher's school-less rows are listed apart on "Needs attention"
      // only; no one else's school-less row is anywhere.
      for (final status in ['conflicted', 'failed']) {
        expect(
          find.byKey(ValueKey('unmatched-no-school-$status')),
          screen == '/offline/attention' ? findsOneWidget : findsNothing,
          reason: shown,
        );
      }
    });
  }

  for (final page in _linked) {
    testWidgets('signed in: $page opens and calls nothing', (tester) async {
      final api = RecordingBoundary();
      final container = await _pump(
        tester,
        auth: signedIn,
        queue: await _queue(),
        api: api,
      );
      await tester.pumpAndSettle();
      api.paths.clear();

      container.read(routerProvider).go(page);
      await tester.pumpAndSettle();

      expect(_location(container), page);
      expect(api.paths, isEmpty);
    });
  }

  testWidgets(
      'signed in: /offline opens, calls nothing, says preload is not available '
      'and links nowhere refused', (tester) async {
    final api = RecordingBoundary();
    final db = AppDatabase(NativeDatabase.memory());
    // Closed after the container, which holds the live count query.
    addTearDown(db.close);
    final container = await _pump(
      tester,
      auth: signedIn,
      queue: await _queue(),
      api: api,
      overrides: [appDatabaseProvider.overrideWithValue(db)],
    );
    await tester.pumpAndSettle();
    api.paths.clear();

    final router = container.read(routerProvider);
    router.go('/offline');
    await _settleCounts(tester);

    expect(_location(container), '/offline');
    expect(api.paths, isEmpty);
    expect(find.text(_preloadUnavailable), findsOneWidget);
    // With nothing admitted the section offers nothing to tap, so it cannot
    // lead to the refusal page. A profile that lists work must be checked then.
    expect(
      find.descendant(
        of: find.byType(OfflineSectionScreen),
        matching: find.byWidgetPredicate(
          (widget) => widget is ButtonStyleButton || widget is ListTile,
        ),
      ),
      findsNothing,
    );
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 2));
  });

  testWidgets(
      "from /home the status strip's Review reaches a conflict's way out, with "
      'no capability or rule override', (tester) async {
    final container = await _pump(
      tester,
      auth: signedIn,
      queue: await _queue(),
      api: RecordingBoundary(),
    );
    await tester.pumpAndSettle();
    container.read(routerProvider).go('/home');
    await tester.pumpAndSettle();

    await tester.tap(find.text('Review').first);
    await tester.pumpAndSettle();

    expect(_location(container), '/sync/conflicts');
    expect(useServerButton('own-conflicted'), findsOneWidget);
  });

  testWidgets(
      "/offline counts only the signed-in person's rows of this tenant and "
      'school', (tester) async {
    final db = AppDatabase(NativeDatabase.memory());
    // Closed after the container, which holds the live count query.
    addTearDown(db.close);
    final device = SyncQueueManager(
      persistence: SyncQueueDriftStore(
        database: db,
        legacyStorage: FakeSecureStorage(),
        mayReplay: (_) => true,
      ),
      lock: SyncQueueLock(database: db),
    );
    await tester.runAsync(() async {
      await device.init();
      var row = 0;
      for (final (userId, tenantId, schoolId, count) in const [
        ('user-a', 'tenant-1', 'org-a', 1),
        ('user-b', 'tenant-1', 'org-a', 2),
        ('user-a', 'tenant-2', 'org-a', 4),
        ('user-a', 'tenant-1', 'org-b', 8),
      ]) {
        for (var i = 0; i < count; i++) {
          row++;
          await device.enqueue(
            SyncPayloads.attendanceOp(
              classId: 'class-$row',
              date: '2026-11-12',
              studentStatuses: const {'stu-1': 'present'},
              tenantId: tenantId,
              userId: userId,
              recordId: 'row-$row',
            ).copyWith(id: 'row-$row', organizationId: schoolId),
          );
        }
      }
    });
    final container = await _pump(
      tester,
      auth: signedIn,
      queue: await _queue(),
      api: RecordingBoundary(),
      overrides: [
        appDatabaseProvider.overrideWithValue(db),
        nativeOfflineBoundaryProvider
            .overrideWithValue(admitAllCatalogueBoundary),
        // As the device queue above: this release replays what it admits.
        offlineRecordReplayRuleProvider.overrideWithValue((_) => true),
      ],
    );
    container.read(routerProvider).go('/offline');
    await _settleCounts(tester);

    expect(find.text('1 waiting to sync'), findsOneWidget);
    expect(find.textContaining(RegExp(r'^\d{2} waiting')), findsNothing);
    for (final others in ['2', '3', '7', '9', '15']) {
      expect(find.text('$others waiting to sync'), findsNothing);
    }
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 2));
  });

  testWidgets('the versioned conflict screen and offline preload stay refused',
      (tester) async {
    final container = await _pump(
      tester,
      auth: signedIn,
      queue: await _queue(),
      api: RecordingBoundary(),
    );
    for (final refused in ['/sync/conflicts/c-1', '/offline/preload']) {
      container.read(routerProvider).go(refused);
      await tester.pumpAndSettle();
      expect(_location(container), '/capability-unavailable', reason: refused);
    }
  });

  test('the ungated list is a closed literal', () {
    expect(capabilityUngatedRoutes, {
      '/login',
      '/home',
      '/capability-unavailable',
      ..._screens,
    });
    expect(capabilityUngatedPrefixes, ['/account/']);
  });
}
