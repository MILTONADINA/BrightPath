// Feature 57 (API sync / offline): FR-025 end to end. Neither test credits the
// row: its reset-warning leg is not proven under the release policy.
//
// The PRODUCTION SyncStatusBanner is mounted as the app mounts it
// (MaterialApp.builder) with the PRODUCTION connectivityProvider ->
// isOnlineProvider -> syncDisplayStatusProvider chain, the real authenticated
// reachability probe through ApiClient, and a real Drift-backed
// SyncQueueManager.
//
// Status half (first test): the platform interface report (Wi-Fi present), the
// HTTP answer of the NestJS probe, the 409 answer, the signed-in user and the
// legacy secure storage are substituted; the repair policy is the release one.
//
// NOT_PROVEN (second test): it also substitutes the router, the HTTP answer of
// the repair advisory and a repair policy that permits a reset.

import 'dart:async';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/authenticated_reachability.dart';
import 'package:brightpath/core/offline/sync_dio_failure_helper.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';
import 'package:brightpath/core/router/app_router.dart' show routerProvider;
import 'package:brightpath/features/sync_repair/sync_repair_policy.dart';
import 'package:brightpath/features/sync_repair/sync_routes.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:connectivity_plus_platform_interface/connectivity_plus_platform_interface.dart'
    show ConnectivityPlatform;
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import '../helpers/fake_auth_notifier.dart';
import '../helpers/fake_secure_storage.dart';

const _req = 'BP-OFFLINE-STATUS-UX-001';
const _tenant = 'tenant-a';
final _en = lookupAppLocalizations(const Locale('en'));

SyncOperation _attendance(String id, {String owner = 'teacher-a'}) =>
    SyncPayloads.attendanceOp(
      classId: 'class-$id',
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: _tenant,
      userId: owner,
      recordId: id,
    ).copyWith(id: id, organizationId: 'org-a');

/// The NestJS side of the authenticated probe and the repair advisory: up
/// answers, down answers nothing (connection error), exactly like Wi-Fi with an
/// unreachable server.
ApiClient _nestJs(bool Function() up, List<String> probed) {
  final api = ApiClient(storage: FakeSecureStorage());
  api.dio.interceptors.insert(
    0,
    InterceptorsWrapper(
      onRequest: (options, handler) {
        probed.add(options.path);
        if (up() && options.path == '/sync/repair-advisories') {
          final body = Map<String, dynamic>.from(options.data as Map);
          handler.resolve(
            Response<Object?>(
              requestOptions: options,
              statusCode: 201,
              data: <String, dynamic>{
                'advisory_id': 'advisory-1',
                'intent_id': body['intent_id'],
                'unsynced_count': body['unsynced_count'],
                'disclosed_rpo': body['disclosed_rpo'],
                'acknowledged_at': '2026-12-23T00:00:00.000Z',
                'recovery_of_lost_bytes': 'NOT_CLAIMED',
              },
            ),
          );
        } else if (up()) {
          handler.resolve(
            Response<void>(requestOptions: options, statusCode: 200),
          );
        } else {
          handler.reject(
            DioException(
              requestOptions: options,
              type: DioExceptionType.connectionError,
            ),
          );
        }
      },
    ),
  );
  return api;
}

DioException _conflict() => DioException(
      requestOptions: RequestOptions(path: '/sync/native-offline/intents'),
      response: Response<Object?>(
        statusCode: 409,
        requestOptions: RequestOptions(path: '/sync/native-offline/intents'),
      ),
    );

/// Platform interface report only: Wi-Fi is present unless [emit] says so.
class _WifiPlatform extends ConnectivityPlatform {
  final _changes = StreamController<List<ConnectivityResult>>.broadcast();

  void emit(List<ConnectivityResult> results) => _changes.add(results);

  Future<void> dispose() => _changes.close();

  @override
  Future<List<ConnectivityResult>> checkConnectivity() async =>
      const [ConnectivityResult.wifi];

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged => _changes.stream;
}

void main() {
  late ConnectivityPlatform original;
  late _WifiPlatform wifi;

  setUp(() {
    original = ConnectivityPlatform.instance;
    wifi = _WifiPlatform();
    ConnectivityPlatform.instance = wifi;
  });

  tearDown(() async {
    await wifi.dispose();
    ConnectivityPlatform.instance = original;
  });

  testWidgets(
    '$_req FR-025 NOT_PROVEN (the reset warning is unproven: the release '
    'default denies the reset): Wi-Fi with NestJS unreachable never shows '
    'synchronized, pending, syncing and one conflict keep all-changes-synced '
    'false',
    (tester) async {
      var serverUp = false;
      final probed = <String>[];
      final db = AppDatabase(NativeDatabase.memory());
      final queue = SyncQueueManager(
        persistence: SyncQueueDriftStore(
          database: db,
          legacyStorage: FakeSecureStorage(),
          mayReplay: (_) => true,
        ),
        lock: SyncQueueLock(database: db),
      );
      await tester.runAsync(queue.init);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            authProvider.overrideWith(
              () => FakeAuthNotifier(
                fakeUserId: 'teacher-a',
                fakeTenantId: _tenant,
                fakeOrganizationId: 'org-a',
              ),
            ),
            apiClientProvider.overrideWithValue(
              _nestJs(() => serverUp, probed),
            ),
            syncQueueProvider.overrideWithValue(queue),
            syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
          ],
          child: MaterialApp(
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            builder: (context, child) => SyncStatusBanner(child: child!),
            home: const Scaffold(body: Text('App')),
          ),
        ),
      );
      Future<void> settleProbe() async {
        for (var i = 0; i < 8; i++) {
          await tester.pump(const Duration(seconds: 1));
        }
      }

      // 1. Wi-Fi present, NestJS unreachable, empty queue: not synchronized.
      await settleProbe();
      expect(find.text(_en.syncStatusUnreachable), findsOneWidget);
      expect(find.text(_en.syncStatusSynchronized), findsNothing);
      expect(probed, contains(kAuthenticatedProbePath));

      // 2. The authenticated probe (not Wi-Fi) turns it reachable: hidden.
      serverUp = true;
      await settleProbe();
      expect(find.byKey(const ValueKey('sync-status-label')), findsNothing);

      // 3. Pending and syncing intents keep "all changes synced" false.
      await tester.runAsync(() => queue.enqueue(_attendance('own-1')));
      await tester.pump();
      expect(find.text(_en.syncStatusPending), findsOneWidget);
      await tester.runAsync(() => queue.claim('own-1'));
      await tester.pump();
      expect(queue.all.single.status, SyncStatus.syncing);
      expect(find.text(_en.syncStatusPending), findsOneWidget);
      expect(find.text(_en.syncStatusSynchronized), findsNothing);

      // 4. One unresolved conflict (a real 409 path) keeps it false.
      await tester.runAsync(
        () => handleSyncDioFailure(queue, queue.all.single, _conflict()),
      );
      await tester.pump();
      expect(queue.all.single.status, SyncStatus.conflicted);
      expect(find.text(_en.syncStatusAttention), findsOneWidget);
      expect(find.text(_en.syncStatusReview), findsOneWidget);
      expect(find.text(_en.syncStatusSynchronized), findsNothing);

      // 5. NestJS goes away while Wi-Fi stays up: unreachable again.
      serverUp = false;
      wifi.emit(const [ConnectivityResult.wifi]);
      await settleProbe();
      expect(find.text(_en.syncStatusUnreachable), findsOneWidget);
      expect(find.text(_en.syncStatusSynchronized), findsNothing);

      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(minutes: 2));
      await tester.runAsync(db.close);
    },
  );

  testWidgets(
    '$_req FR-025 NOT_PROVEN (the release default denies the reset, so its '
    'warning is reached only under a permitting repair policy, which is not a '
    'row proof): a destructive reset warns accessibly before discarding only '
    'own work',
    (tester) async {
      final semantics = tester.ensureSemantics();
      var serverUp = false;
      final probed = <String>[];
      final db = AppDatabase(NativeDatabase.memory());
      final queue = SyncQueueManager(
        persistence: SyncQueueDriftStore(
          database: db,
          legacyStorage: FakeSecureStorage(),
          mayReplay: (_) => true,
        ),
        lock: SyncQueueLock(database: db),
      );
      await tester.runAsync(queue.init);
      tester.view.physicalSize = const Size(800, 1600);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      final router = GoRouter(
        routes: [
          GoRoute(
            path: '/',
            builder: (_, __) => const Scaffold(body: Text('App')),
          ),
          ...syncRoutes,
        ],
      );
      addTearDown(router.dispose);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            authProvider.overrideWith(
              () => FakeAuthNotifier(
                fakeUserId: 'teacher-a',
                fakeTenantId: _tenant,
                fakeOrganizationId: 'org-a',
              ),
            ),
            apiClientProvider.overrideWithValue(
              _nestJs(() => serverUp, probed),
            ),
            syncQueueProvider.overrideWithValue(queue),
            syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
            routerProvider.overrideWithValue(router),
            syncRepairPolicyProvider.overrideWithValue(
              const SyncRepairPolicy(resetFailed: true),
            ),
          ],
          child: MaterialApp.router(
            routerConfig: router,
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            builder: (context, child) => SyncStatusBanner(child: child!),
          ),
        ),
      );
      Future<void> settleProbe() async {
        for (var i = 0; i < 8; i++) {
          await tester.pump(const Duration(seconds: 1));
        }
      }

      // Destructive reset: an accessible live-region warning first.
      await settleProbe();
      await tester.runAsync(() async {
        await queue.enqueue(_attendance('own-1'));
        await queue.enqueue(_attendance('own-failed'));
        await queue.enqueue(_attendance('foreign-failed', owner: 'teacher-b'));
        await queue.markFailed('own-failed', 'rejected', permanent: true);
        await queue.markFailed('foreign-failed', 'rejected', permanent: true);
      });
      await tester.pump();
      await tester.tap(find.text('Discard'));
      await tester.pumpAndSettle(const Duration(milliseconds: 100));
      Future<void> openWarning() async {
        await tester.tap(find.byKey(const ValueKey('repair-reset')));
        await tester.pumpAndSettle(const Duration(milliseconds: 100));
      }

      Future<void> confirmAndWait() async {
        await tester.tap(
          find.widgetWithText(FilledButton, _en.syncRepairResetConfirm),
        );
        for (var i = 0; i < 8; i++) {
          await tester.pump(const Duration(milliseconds: 100));
          await tester.runAsync(
            () => Future<void>.delayed(const Duration(milliseconds: 20)),
          );
        }
        await tester.pumpAndSettle(const Duration(milliseconds: 100));
      }

      await openWarning();
      final warning = find.textContaining('Warning:');
      expect(warning, findsOneWidget);
      final text = tester.widget<Text>(warning).data!;
      expect(text, contains('permanently removes 1 unsynced change'));
      expect(text, contains(kUnsyncedDataRpoStatement));
      final node = tester.getSemantics(warning);
      expect(node.label, text);
      expect(
        node.getSemanticsData().flagsCollection.isLiveRegion,
        isTrue,
      );
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle(const Duration(milliseconds: 100));
      expect(queue.all, hasLength(3));

      // NestJS is still unreachable: no acknowledgement, so nothing is deleted.
      await openWarning();
      await confirmAndWait();
      expect(find.text(_en.syncRepairAdvisoryFailed), findsOneWidget);
      expect(queue.all, hasLength(3));

      // Once NestJS acknowledges, only the signed-in owner failed work goes.
      serverUp = true;
      await settleProbe();
      await openWarning();
      await confirmAndWait();
      expect(
        queue.all.map((op) => op.id),
        unorderedEquals(['own-1', 'foreign-failed']),
      );

      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(minutes: 2));
      await tester.runAsync(db.close);
      semantics.dispose();
    },
  );
}
