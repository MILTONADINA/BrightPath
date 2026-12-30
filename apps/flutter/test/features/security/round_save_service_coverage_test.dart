// Coverage-focused WIDGET tests for round_save_service.dart that exercise the
// paths the sibling `round_save_service_test.dart` does NOT cover:
//
//   1. The *default* `RoundSaveService(WidgetRef ref)` constructor and the
//      static `_apiPostFromRef` helper — the production wiring that reads
//      apiClientProvider / isOnlineProvider / syncQueueProvider / authProvider.
//      (The sibling file only covers the `withDeps` test constructor.)
//      Includes asserting the offline op carries `round_time` as an ISO8601
//      string in its data — the on-device patrol time must survive replay.
//
//   2. The free `showRoundSaveSnackBar` function — all three SnackBar branches
//      (online success, savedOffline, failure) plus the `!context.mounted`
//      early-return guard.
//
// Mirrors test/features/attendance/screens/attendance_save_service_coverage_test.dart:
// UncontrolledProviderScope + Consumer hand back a live WidgetRef, and every
// provider that would touch the network, secure storage, or Supabase is
// overridden with in-memory fakes.

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:drift/native.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/security/screens/round_save_service.dart';

import '../../core/offline/intent/intent_test_support.dart'
    show AdmittingCaptureLease, FakeSealer, FakeTransport, gateAll;
import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

/// Fake ApiClient that records every POST and optionally throws.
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
      // R9-22: the offline fallback only triggers on a genuine connectivity
      // drop, so model that here (a 4xx/5xx badResponse now surfaces instead).
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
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
/// Supabase.instance. The default RoundSaveService constructor reads
/// `ref.read(authProvider).tenantId`.
class _FakeAuthNotifier extends AuthNotifier {
  final String? _tenantId;
  _FakeAuthNotifier(this._tenantId);

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: const ['security_guard'],
        tenantId: _tenantId,
        organizationId: 'school-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
        user: const User(
          id: 'test-user',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-01-01T00:00:00Z',
        ),
      );
}

/// Builds a [ProviderContainer] backed entirely by in-memory fakes.
Future<
    ({
      ProviderContainer container,
      _RecordingApiClient api,
      SyncQueueManager queue,
      FakeTransport transport,
      AppDatabase db,
    })> _container({
  required bool isOnline,
  required bool apiThrows,
  String? tenantId = 'tenant-1',
}) async {
  final api = _RecordingApiClient()..shouldThrow = apiThrows;
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  // A patrol round is ONE typed `security_rounds.upsert` intent (feature 57);
  // a dropped connection is a provably-undelivered batch.
  final transport = FakeTransport(
    onBatch: (intents) => apiThrows
        ? const IntentBatchNotDelivered()
        : FakeTransport.committedReply(intents),
  );

  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      isOnlineProvider.overrideWithValue(isOnline),
      syncQueueProvider.overrideWithValue(queue),
      authProvider.overrideWith(() => _FakeAuthNotifier(tenantId)),
      appDatabaseProvider.overrideWithValue(db),
      intentReleaseGateProvider.overrideWithValue(gateAll),
      intentCaptureLeaseProvider.overrideWithValue(AdmittingCaptureLease()),
      intentPayloadSealerProvider.overrideWithValue(FakeSealer()),
      intentTransportProvider.overrideWithValue(transport),
    ],
  );
  return (container: container, api: api, queue: queue, transport: transport, db: db);
}

/// Pumps a [Consumer] to hand back a live [WidgetRef] bound to [container],
/// then invokes [body] with the freshly-built default-constructor service.
Future<void> _withDefaultService(
  WidgetTester tester,
  ProviderContainer container,
  Future<void> Function(RoundSaveService service) body,
) async {
  RoundSaveService? service;
  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: Consumer(
        builder: (context, ref, _) {
          // Exercises RoundSaveService(WidgetRef) + static _apiPostFromRef.
          service ??= RoundSaveService(ref);
          return const SizedBox.shrink();
        },
      ),
    ),
  );
  await body(service!);
}

/// Intents retained on this device for the signed-in guard.
Future<List<OperationIntent>> _retainedIntents(ProviderContainer c) async {
  final snapshot = await c.read(intentStoreProvider).load(
        IntentPartition.require(
          principalId: 'test-user',
          tenantId: 'tenant-1',
          schoolId: 'school-1',
        ),
      );
  return snapshot.intents;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  // -------------------------------------------------------------------------
  // Default (WidgetRef) constructor — production Riverpod wiring
  // -------------------------------------------------------------------------
  group('RoundSaveService default (WidgetRef) constructor', () {
    testWidgets('online success sends one typed security_rounds.upsert intent',
        (tester) async {
      final ctx = await _container(isOnline: true, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.saveRound(
          checkpoint: 'Main Gate',
          status: 'clear',
          notes: 'All quiet',
        );

        expect(result.success, isTrue);
        expect(result.savedOffline, isFalse);
        expect(result.errorMessage, isNull);

        // No generic POST: one allowlisted intent, sent by intent_id.
        expect(ctx.api.posts, isEmpty);
        final wire = ctx.transport.sentBatches.single.single;
        expect(wire['operation_id'], 'security_rounds.upsert');
        final body = wire['payload'] as Map;
        expect(body['checkpoint'], 'Main Gate');
        expect(body['status'], 'clear');
        expect(body['notes'], 'All quiet');
        expect(ctx.queue.pendingCount, 0);
      });
    });

    testWidgets(
        'offline path retains one intent with an ISO8601 round_time and '
        'sends nothing', (tester) async {
      final ctx = await _container(isOnline: false, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final before = DateTime.now().toUtc();
        final result = await service.saveRound(
          checkpoint: 'Perimeter Fence',
          status: 'issue',
          notes: 'Broken latch',
        );
        final after = DateTime.now().toUtc();

        expect(result.success, isTrue);
        expect(result.savedOffline, isTrue);
        // Never hit the network.
        expect(ctx.api.posts, isEmpty);
        expect(ctx.transport.sentBatches, isEmpty);
        expect(ctx.queue.pendingCount, 0);

        final retained = await _retainedIntents(ctx.container);
        expect(retained, hasLength(1));
        final intent = retained.single;
        expect(intent.operation, IntentOperationId.securityRoundUpsert);
        expect(intent.state, IntentState.queued);
        expect(intent.payload['checkpoint'], 'Perimeter Fence');
        expect(intent.payload['status'], 'issue');
        expect(intent.payload['notes'], 'Broken latch');

        // The intent MUST carry the on-device patrol time as an ISO8601
        // string: the time the round was actually walked, not the sync time.
        final roundTime = intent.payload['round_time'];
        expect(roundTime, isA<String>());
        final parsed = DateTime.parse(roundTime as String);
        expect(parsed.isUtc, isTrue);
        expect(
          parsed.isBefore(before.subtract(const Duration(seconds: 1))),
          isFalse,
        );
        expect(
          parsed.isAfter(after.add(const Duration(seconds: 1))),
          isFalse,
        );
      });
    });

    testWidgets('an undelivered send keeps the retained intent queued',
        (tester) async {
      final ctx = await _container(isOnline: true, apiThrows: true);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.saveRound(
          checkpoint: 'Main Gate',
          status: 'clear',
        );

        expect(result.success, isTrue);
        expect(result.savedOffline, isTrue);
        // The send was attempted once and provably not delivered.
        expect(ctx.transport.sentBatches, hasLength(1));
        final retained = await _retainedIntents(ctx.container);
        expect(retained.single.state, IntentState.queued);
        expect(retained.single.payload['checkpoint'], 'Main Gate');
        expect(retained.single.payload['round_time'], isA<String>());
      });
    });

    testWidgets('null tenant id rejects the offline save before enqueue',
        (tester) async {
      final ctx = await _container(
        isOnline: false,
        apiThrows: false,
        tenantId: null,
      );
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result =
            await service.saveRound(checkpoint: 'Main Gate', status: 'clear');
        expect(result.success, isFalse);
        expect(result.errorMessage, contains('school'));
        expect(ctx.queue.pending, isEmpty);
      });
    });
  });

  // -------------------------------------------------------------------------
  // showRoundSaveSnackBar — the widget-context free function
  // -------------------------------------------------------------------------
  group('showRoundSaveSnackBar', () {
    Future<void> pumpAndShow(
      WidgetTester tester,
      RoundSaveResult result,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => ElevatedButton(
                onPressed: () => showRoundSaveSnackBar(context, result: result),
                child: const Text('show'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('show'));
      await tester.pump(); // let the SnackBar animate in
    }

    testWidgets('online success shows "Round saved"', (tester) async {
      await pumpAndShow(tester, const RoundSaveResult(success: true));

      expect(find.text('Round saved'), findsOneWidget);
    });

    testWidgets('savedOffline shows the offline sync message', (tester) async {
      await pumpAndShow(
        tester,
        const RoundSaveResult(success: true, savedOffline: true),
      );

      expect(
        find.text('Saved offline — will sync when connected'),
        findsOneWidget,
      );
    });

    testWidgets('failure shows the error message branch', (tester) async {
      await pumpAndShow(
        tester,
        const RoundSaveResult(success: false, errorMessage: 'Server exploded'),
      );

      expect(
        find.text('Failed to save round: Server exploded'),
        findsOneWidget,
      );
    });

    testWidgets('does nothing when the context is unmounted', (tester) async {
      late BuildContext captured;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) {
                captured = context;
                return const Text('first');
              },
            ),
          ),
        ),
      );

      // Replace the entire tree — `captured` is now unmounted.
      await tester.pumpWidget(
        const MaterialApp(home: Scaffold(body: Text('second'))),
      );

      showRoundSaveSnackBar(
        captured,
        result: const RoundSaveResult(success: true),
      );
      await tester.pump();

      // Guard hit: no SnackBar was ever scheduled.
      expect(find.byType(SnackBar), findsNothing);
    });
  });
}
