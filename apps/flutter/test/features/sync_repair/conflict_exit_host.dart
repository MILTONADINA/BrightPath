// test/features/sync_repair/conflict_exit_host.dart
//
// The production router, banner and default (deny) repair policy, with a
// teacher's device queue. Only the network, the device key store and the
// signed-in user are substituted.

import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_providers.dart';
import 'package:brightpath/core/offline/authenticated_reachability.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_conflict_refresh.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:brightpath/l10n/sync/sync_l10n.dart';

import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../helpers/fake_secure_storage.dart';
import 'reset_path_host.dart' show SwitchingAuth;

/// Where the decision to drop a local change is recorded.
const decisionKey = 'sync_conflict_decisions';

/// Device storage for the queue that can start refusing writes.
class FailingStorage extends FakeSecureStorage {
  bool failWrites = false;

  @override
  Future<void> write({
    required String key,
    required String? value,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) {
    if (failWrites) throw PlatformException(code: 'storage_write_failed');
    return super.write(key: key, value: value);
  }
}

/// Answers the screens' reads with nothing and records every path asked for.
class RecordingBoundary extends ApiClient {
  RecordingBoundary() : super(storage: FakeSecureStorage()) {
    dio.interceptors.insert(
      0,
      InterceptorsWrapper(
        onRequest: (options, handler) {
          paths.add(options.path);
          // The reachability probe is answered, so it does not retry on a
          // timer and any later call is the screen's own.
          if (options.path == kAuthenticatedProbePath) {
            handler.resolve(
              Response<void>(requestOptions: options, statusCode: 200),
            );
            return;
          }
          handler.reject(
            DioException.connectionError(
              requestOptions: options,
              reason: 'offline',
            ),
          );
        },
      ),
    );
  }

  final paths = <String>[];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    paths.add(path);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: <String, dynamic>{} as T,
    );
  }
}

SyncOperation conflictedOp(
  String id, {
  String table = 'grades',
  String userId = 'user-a',
  String tenantId = 'tenant-1',
  String schoolId = 'org-a',
  Map<String, dynamic>? data,
  SyncStatus status = SyncStatus.conflicted,
  ConflictState conflict = const ConflictState(),
}) =>
    SyncOperation(
      id: id,
      type: SyncOperationType.update,
      table: table,
      entityId: 'entity-$id',
      tenantId: tenantId,
      organizationId: schoolId,
      userId: userId,
      status: status,
      conflict: conflict,
      data: data ?? {'marks_obtained': 88, 'max_marks': 100},
    );

class ConflictApp {
  ConflictApp(this.queue, this.storage, this.api, this.container);

  final SyncQueueManager queue;
  final FailingStorage storage;
  final RecordingBoundary api;
  final ProviderContainer container;

  GoRouter get router => container.read(routerProvider);
  String get location => router.state.uri.path;

  /// The rows on the device, read back from storage.
  Future<Set<String>> stored() async {
    final fresh = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await fresh.init();
    return fresh.all.map((op) => op.id).toSet();
  }

  Future<List<dynamic>> decisions() async {
    final raw = await const FlutterSecureStorage().read(key: decisionKey);
    return raw == null ? const [] : jsonDecode(raw) as List<dynamic>;
  }
}

/// Rows this person must never be offered: another person's, another tenant's,
/// another school's, and rows with no owner or no school.
const notOfferedRows = {
  'foreign',
  'other-tenant',
  'other-school',
  'no-school',
  'no-owner',
};

const allConflictRows = {
  'grade-row',
  'attendance-row',
  'waiting',
  ...notOfferedRows,
};

Future<SyncQueueManager> emptyQueue() async {
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  return queue;
}

/// A device queue holding [rows] as earlier sessions left them: written past
/// the school stamp, so a row may have no school or another owner.
Future<SyncQueueManager> queueHolding(
  List<SyncOperation> rows, {
  FakeSecureStorage? storage,
}) async {
  final store = storage ?? FakeSecureStorage();
  await SyncQueuePersistence(storage: store).persist(rows);
  final queue = SyncQueueManager(
    storage: store,
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  return queue;
}

/// The signed-in teacher of school org-a.
AuthNotifier signedIn() => SwitchingAuth(fakeOrganizationId: 'org-a');

const _indicatorOperation = 'TEST_ONLY_SECURITY_LOG';

Future<ConflictApp> pumpConflictApp(
  WidgetTester tester, {
  AuthNotifier Function()? auth,
  SyncConflictRefreshRegistry? registry,
  Map<String, dynamic>? gradeData,
  ConflictState gradeConflict = const ConflictState(),
  List<dynamic> overrides = const [],
}) async {
  FlutterSecureStorage.setMockInitialValues({});
  tester.view.physicalSize = const Size(800, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final storage = FailingStorage();
  await writeSyncSessionUserFence(storage, 'user-a');
  await writeSyncSessionTenantFence(storage, 'tenant-1');
  addTearDown(() => clearSyncSessionFence(storage));
  final queue = await queueHolding(
    [
      conflictedOp('grade-row', data: gradeData, conflict: gradeConflict),
      conflictedOp(
        'attendance-row',
        table: 'attendance_records',
        data: {'date': '2026-11-12'},
      ),
      conflictedOp('waiting', status: SyncStatus.pending),
      conflictedOp('foreign', userId: 'user-b'),
      conflictedOp('other-tenant', tenantId: 'tenant-2'),
      conflictedOp('other-school', schoolId: 'org-b'),
      conflictedOp('no-school', schoolId: ''),
      conflictedOp('no-owner', userId: ''),
    ],
    storage: storage,
  );
  final api = RecordingBoundary();
  final container = ProviderContainer(
    overrides: [
      authProvider.overrideWith(auth ?? signedIn),
      // A projection that admits only the screen with the indicator. The sync
      // routes keep the production rules.
      capabilityClockProvider.overrideWithValue(() => 1000),
      capabilityProjectionProvider.overrideWith(
        (ref) async => CapabilityProjection.fetched(
          releaseState: CapabilityReleaseState.admitted,
          reasonCode: 'fixture',
          admittedOperationIds: const {_indicatorOperation},
          complete: true,
          principal: ref.watch(capabilityPrincipalProvider)!,
          fetchedAtMs: 1000,
        ),
      ),
      nativeCapabilityRulesProvider.overrideWithValue(const [
        CapabilityRouteRule(
          routePrefix: '/security/log',
          operationId: _indicatorOperation,
        ),
        ...nativeCapabilityRules,
      ]),
      apiClientProvider.overrideWithValue(api),
      connectivityProvider.overrideWith((ref) => Stream.value(true)),
      syncQueueProvider.overrideWithValue(queue),
      syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
      if (registry != null)
        syncConflictRefreshRegistryProvider.overrideWithValue(registry),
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
        builder: (context, child) => SyncStatusBanner(child: child!),
      ),
    ),
  );
  await tester.pumpAndSettle();
  container.read(routerProvider).go('/security/log');
  await tester.pumpAndSettle();
  return ConflictApp(queue, storage, api, container);
}

Finder useServerButton(String id) =>
    find.byKey(ValueKey('local-conflict-use-server-$id'));

/// From a screen with the indicator: tap it, then "Review the conflict".
Future<void> openFromIndicator(WidgetTester tester) async {
  await tester.tap(find.byIcon(Icons.merge_type));
  await tester.pumpAndSettle();
  await tester.tap(find.text('Review the conflict').first);
  await tester.pumpAndSettle();
}

Future<void> openWarning(WidgetTester tester, String id) async {
  await tester.tap(useServerButton(id));
  await tester.pumpAndSettle();
}

Future<void> confirmDiscard(WidgetTester tester) async {
  await tester.tap(find.widgetWithText(FilledButton, 'Delete'));
  await tester.pumpAndSettle();
}
