import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:drift/native.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/features/security/screens/round_form_screen.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../core/offline/intent/intent_test_support.dart'
    show AdmittingCaptureLease, FakeSealer, FakeTransport, gateAll;
import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';

/// Fake ApiClient that records every POST and optionally throws — keeps the
/// save path off the network.
class _RecordingApiClient extends ApiClient {
  final List<({String path, dynamic data})> posts = [];
  bool shouldThrow = false;

  _RecordingApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add((path: path, data: data));
    if (shouldThrow) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

/// Fake AuthNotifier returning a fixed AuthState so build() never reaches
/// Supabase.instance (RoundSaveService reads authProvider.tenantId on save).
class _FakeAuthNotifier extends FakeAuthNotifier {
  _FakeAuthNotifier()
      : super(
          fakeRoles: const ['security_guard'],
          fakeUserId: 'security-round-test-user',
          fakeOrganizationId: 'school-1',
        );
}

/// Wraps the form in a GoRouter so context.pop()/context.go() resolve, and a
/// ProviderScope with the providers the save path reads.
Widget _buildForm({
  ApiClient? api,
  SyncQueueManager? queue,
  bool isOnline = false,
  FakeTransport? transport,
  AppDatabase? db,
}) {
  final fakeStorage = FakeSecureStorage();
  final router = GoRouter(
    initialLocation: '/security/round/new',
    routes: [
      GoRoute(
        path: '/security/round/new',
        builder: (_, __) => const RoundFormScreen(),
      ),
      GoRoute(
        path: '/security/log',
        builder: (_, __) => const Scaffold(body: Text('log')),
      ),
    ],
  );
  return ProviderScope(
    overrides: [
      apiClientProvider
          .overrideWithValue(api ?? ApiClient(storage: fakeStorage)),
      isOnlineProvider.overrideWithValue(isOnline),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
      if (queue != null) syncQueueProvider.overrideWithValue(queue),
      authProvider.overrideWith(_FakeAuthNotifier.new),
      // A patrol round is ONE typed intent (feature 57).
      if (db != null) appDatabaseProvider.overrideWithValue(db),
      intentReleaseGateProvider.overrideWithValue(gateAll),
      intentCaptureLeaseProvider.overrideWithValue(AdmittingCaptureLease()),
      intentPayloadSealerProvider.overrideWithValue(FakeSealer()),
      if (transport != null) intentTransportProvider.overrideWithValue(transport),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

// The form is taller than the default 800x600 test viewport, so the last
// ListView item (the Save button) would never be built. A tall surface lays
// out every field — including the button — so they are all findable.
Future<void> _pumpTallForm(
  WidgetTester tester, {
  ApiClient? api,
  SyncQueueManager? queue,
  bool isOnline = false,
  FakeTransport? transport,
  AppDatabase? db,
}) async {
  final activeQueue = queue ??
      SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
  if (queue == null) await activeQueue.init();
  await tester.binding.setSurfaceSize(const Size(800, 1600));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  await tester.pumpWidget(
    _buildForm(
      api: api,
      queue: activeQueue,
      isOnline: isOnline,
      transport: transport,
      db: db,
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  group('RoundFormScreen', () {
    testWidgets('renders the checkpoint field, status, notes and save button',
        (tester) async {
      await _pumpTallForm(tester);

      expect(find.text('Patrol Round'), findsOneWidget);
      expect(find.text('Checkpoint *'), findsOneWidget);
      expect(find.text('Status'), findsOneWidget);
      expect(find.text('Notes'), findsOneWidget);
      // Status segmented control shows both options.
      expect(find.text('All clear'), findsOneWidget);
      expect(find.text('Issue found'), findsOneWidget);
      expect(find.widgetWithText(FilledButton, 'Save Round'), findsOneWidget);
    });

    testWidgets('shows a validation error when checkpoint is empty',
        (tester) async {
      await _pumpTallForm(tester);

      await tester.tap(find.widgetWithText(FilledButton, 'Save Round'));
      await tester.pumpAndSettle();

      expect(find.text('Checkpoint is required'), findsOneWidget);
    });

    testWidgets('checkpoint autocomplete suggests and fills checkpoints',
        (tester) async {
      await _pumpTallForm(tester);

      // Focus the empty field — every common checkpoint is suggested.
      await tester.tap(find.byType(TextFormField).first);
      await tester.pumpAndSettle();
      expect(find.text('Reception'), findsOneWidget);
      expect(find.text('Perimeter Fence'), findsOneWidget);

      // Typing filters the suggestions.
      await tester.enterText(find.byType(TextFormField).first, 'gate');
      await tester.pumpAndSettle();
      expect(find.text('Main Gate'), findsOneWidget);
      expect(find.text('Reception'), findsNothing);

      // Selecting a suggestion fills the field.
      await tester.tap(find.text('Main Gate'));
      await tester.pumpAndSettle();
      expect(find.text('Main Gate'), findsOneWidget);
    });

    testWidgets('online happy path sends the round intent and opens the log',
        (tester) async {
      final api = _RecordingApiClient();
      final transport = FakeTransport();
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      await _pumpTallForm(
        tester,
        api: api,
        isOnline: true,
        transport: transport,
        db: db,
      );

      // Free text that matches no suggestion keeps the options overlay closed.
      await tester.enterText(
        find.byType(TextFormField).first,
        'Back Gate Annex',
      );
      await tester.pumpAndSettle();

      // Pick the non-default status — covers onSelectionChanged.
      await tester.tap(find.text('Issue found'));
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextFormField).at(1), 'Broken latch');
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(FilledButton, 'Save Round'));
      await tester.pumpAndSettle();

      expect(api.posts, isEmpty, reason: 'no generic POST: a typed intent');
      final wire = transport.sentBatches.single.single;
      expect(wire['operation_id'], 'security_rounds.upsert');
      final body = wire['payload'] as Map;
      expect(body['checkpoint'], 'Back Gate Annex');
      expect(body['status'], 'issue');
      expect(body['notes'], 'Broken latch');

      expect(find.text('Round saved'), findsOneWidget);
      // canPop() is false on the initial route → context.go('/security/log').
      expect(find.text('log'), findsOneWidget);
    });

    testWidgets(
        'offline happy path retains the round intent (with round_time) and '
        'shows the offline SnackBar', (tester) async {
      final api = _RecordingApiClient();
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      final transport = FakeTransport();
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      await _pumpTallForm(
        tester,
        api: api,
        queue: queue,
        isOnline: false,
        transport: transport,
        db: db,
      );

      await tester.enterText(
        find.byType(TextFormField).first,
        'Back Gate Annex',
      );
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(FilledButton, 'Save Round'));
      await tester.pumpAndSettle();

      // Never hit the network; ONE retained intent, no generic queue write.
      expect(api.posts, isEmpty);
      expect(transport.sentBatches, isEmpty);
      expect(queue.pendingCount, 0);
      final snapshot = await ProviderContainer(
        overrides: [
          appDatabaseProvider.overrideWithValue(db),
          intentPayloadSealerProvider.overrideWithValue(FakeSealer()),
        ],
      ).read(intentStoreProvider).load(
            IntentPartition.require(
              principalId: 'security-round-test-user',
              tenantId: 'tenant-1',
              schoolId: 'school-1',
            ),
          );
      final intent = snapshot.intents.single;
      expect(intent.operation, IntentOperationId.securityRoundUpsert);
      expect(intent.state, IntentState.queued);
      expect(intent.payload['checkpoint'], 'Back Gate Annex');
      expect(intent.payload['status'], 'clear'); // default status
      // The on-device patrol time rides along as an ISO8601 string.
      expect(
        DateTime.parse(intent.payload['round_time'] as String).isUtc,
        isTrue,
      );

      expect(
        find.text('Saved offline — will sync when connected'),
        findsOneWidget,
      );
      expect(find.text('log'), findsOneWidget);
    });

    testWidgets('rejects checkpoint and notes beyond sync DTO limits',
        (tester) async {
      await _pumpTallForm(tester);
      await tester.enterText(
        find.byType(TextFormField).first,
        ''.padRight(256, 'x'),
      );

      expect(tester.state<FormState>(find.byType(Form)).validate(), isFalse);
      await tester.pump();
      expect(find.text('Maximum 255 characters'), findsOneWidget);

      await tester.enterText(find.byType(TextFormField).first, 'Gate');
      await tester.enterText(
        find.byType(TextFormField).at(1),
        ''.padRight(2001, 'x'),
      );
      expect(tester.state<FormState>(find.byType(Form)).validate(), isFalse);
      await tester.pump();
      expect(find.text('Maximum 2000 characters'), findsOneWidget);
    });

    testWidgets('accepts checkpoint and notes at exact sync DTO limits',
        (tester) async {
      await _pumpTallForm(tester);
      await tester.enterText(
        find.byType(TextFormField).first,
        ''.padRight(255, 'x'),
      );
      await tester.enterText(
        find.byType(TextFormField).at(1),
        ''.padRight(2000, 'x'),
      );

      expect(tester.state<FormState>(find.byType(Form)).validate(), isTrue);
    });
  });
}
