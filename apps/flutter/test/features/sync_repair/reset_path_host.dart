// test/features/sync_repair/reset_path_host.dart
//
// Shared host for the one reset path: the banner mounted the way the app mounts
// it (MaterialApp.builder over the router), the production repair routes, and
// the NestJS boundary stubbed at Dio.

import 'package:material_ui/material_ui.dart';
import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';
import 'package:brightpath/core/router/app_router.dart' show routerProvider;
import 'package:brightpath/features/sync_repair/data/sync_repair_api.dart';
import 'package:brightpath/features/sync_repair/sync_repair_policy.dart';
import 'package:brightpath/features/sync_repair/sync_routes.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:brightpath/l10n/sync/sync_l10n.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';

final en = lookupAppLocalizations(const Locale('en'));

/// What a permitting release profile grants.
const permittingPolicy =
    SyncRepairPolicy(resetFailed: true, exportOwnDetails: true);

typedef AdvisoryRequest = ({
  String path,
  Map<String, dynamic> body,
  Object? key,
  int queued,
});

/// POST /sync/repair-advisories. Everything above Dio is production code.
class AdvisoryServer {
  /// `ack`, `offline`, `refused` (403) or `lost` (the reply never arrives).
  String reply = 'ack';
  final requests = <AdvisoryRequest>[];

  /// Rows queued when a request arrives, to prove advisory-before-delete.
  int Function() queueLength = () => -1;

  /// Runs while the request is in flight.
  Future<void> Function()? beforeReply;

  late final Dio dio = Dio()
    ..interceptors.add(InterceptorsWrapper(onRequest: _answer));

  Future<void> _answer(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final body = Map<String, dynamic>.from(options.data as Map);
    requests.add(
      (
        path: options.path,
        body: body,
        key: options.headers['Idempotency-Key'],
        queued: queueLength(),
      ),
    );
    await beforeReply?.call();
    switch (reply) {
      case 'offline':
        handler.reject(
          DioException.connectionError(
            requestOptions: options,
            reason: 'no route',
          ),
        );
      case 'refused':
        handler.reject(
          DioException.badResponse(
            statusCode: 403,
            requestOptions: options,
            response: Response<Object?>(
              statusCode: 403,
              requestOptions: options,
            ),
          ),
        );
      case 'lost':
        handler.reject(
          DioException.receiveTimeout(
            timeout: const Duration(seconds: 30),
            requestOptions: options,
          ),
        );
      default:
        handler.resolve(
          Response<Object?>(
            statusCode: 201,
            requestOptions: options,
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
    }
  }

  SyncRepairApi get api => SyncRepairApi(_StubApiClient(dio));
}

class _StubApiClient implements ApiClient {
  _StubApiClient(this.dio);

  @override
  final Dio dio;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class SwitchingAuth extends FakeAuthNotifier {
  SwitchingAuth({super.fakeOrganizationId = 'org-a'})
      : super(fakeUserId: 'user-a');

  void switchTo(String userId) {
    state = state.copyWith(
      user: User(
        id: userId,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-01-01T00:00:00Z',
      ),
    );
  }
}

SyncOperation queuedOp(
  String id, {
  String userId = 'user-a',
  String tenantId = 'tenant-1',
}) =>
    SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'entity-$id',
      tenantId: tenantId,
      organizationId: 'org-a',
      userId: userId,
      data: {'content': 'body-$id'},
    );

/// The signed-in owner's failed and pending work, plus another user's and
/// another tenant's failed work.
Future<SyncQueueManager> mixedQueue() async {
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  for (final op in [
    queuedOp('own-failed'),
    queuedOp('own-pending'),
    queuedOp('other-user', userId: 'user-b'),
    queuedOp('other-tenant', tenantId: 'tenant-2'),
  ]) {
    await queue.enqueue(op);
    if (op.id != 'own-pending') {
      await queue.markFailed(op.id, 'HTTP 400', permanent: true);
    }
  }
  return queue;
}

Set<String> idsOf(SyncQueueManager queue) =>
    queue.all.map((op) => op.id).toSet();

const allMixedIds = {
  'own-failed',
  'own-pending',
  'other-user',
  'other-tenant',
};

Future<GoRouter> pumpBannerApp(
  WidgetTester tester, {
  required SyncQueueManager queue,
  required AdvisoryServer server,
  SyncRepairPolicy policy = permittingPolicy,
  AuthNotifier Function()? auth,
  Iterable<LocalizationsDelegate<dynamic>> delegates = const [
    SyncLocalizations.delegate,
    ...AppLocalizations.localizationsDelegates,
  ],
}) async {
  tester.view.physicalSize = const Size(800, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  server.queueLength = () => queue.all.length;
  final router = GoRouter(
    routes: [
      GoRoute(
        path: '/',
        builder: (_, __) => const Scaffold(body: Text('Home')),
      ),
      ...syncRoutes,
    ],
  );
  addTearDown(router.dispose);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        authProvider.overrideWith(
          auth ??
              () => FakeAuthNotifier(
                    fakeUserId: 'user-a',
                    fakeOrganizationId: 'org-a',
                  ),
        ),
        syncQueueProvider.overrideWithValue(queue),
        syncStateProvider.overrideWithValue(const SyncState(failedCount: 1)),
        syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
        routerProvider.overrideWithValue(router),
        syncRepairPolicyProvider.overrideWithValue(policy),
        syncRepairApiProvider.overrideWithValue(server.api),
      ],
      child: MaterialApp.router(
        routerConfig: router,
        localizationsDelegates: delegates,
        supportedLocales: AppLocalizations.supportedLocales,
        builder: (context, child) => SyncStatusBanner(child: child!),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return router;
}

Future<void> tapBannerDiscard(WidgetTester tester) async {
  await tester.tap(find.text('Discard'));
  await tester.pumpAndSettle();
}

Future<void> openResetWarning(WidgetTester tester) async {
  await tester.tap(find.byKey(const ValueKey('repair-reset')));
  await tester.pumpAndSettle();
}

Future<void> confirmWarning(WidgetTester tester) async {
  await tester.tap(
    find.widgetWithText(FilledButton, en.syncRepairResetConfirm),
  );
  await tester.pumpAndSettle();
}

/// Lets a shown message time out so the next one is not queued behind it.
Future<void> drainMessages(WidgetTester tester) async {
  await tester.pump(const Duration(seconds: 5));
  await tester.pumpAndSettle();
}

/// The message is on screen inside a live region.
void expectAnnounced(Finder message) {
  expect(message, findsWidgets);
  expect(
    find.ancestor(
      of: message,
      matching: find.byWidgetPredicate(
        (widget) =>
            widget is Semantics && (widget.properties.liveRegion ?? false),
      ),
    ),
    findsWidgets,
  );
}

/// Captures what is copied; the returned list holds every clipboard write.
List<String> captureClipboard() {
  final copied = <String>[];
  final messenger =
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
  messenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
    if (call.method == 'Clipboard.setData') {
      final arguments = call.arguments as Map<dynamic, dynamic>;
      copied.add(arguments['text'] as String);
    }
    return null;
  });
  addTearDown(
    () => messenger.setMockMethodCallHandler(SystemChannels.platform, null),
  );
  return copied;
}
