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

import 'package:brightpath/core/offline/native_offline_admission.dart';
import '../../helpers/offline_admission_fixtures.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/security/screens/round_save_service.dart';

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

  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      isOnlineProvider.overrideWithValue(isOnline),
      syncQueueProvider.overrideWithValue(queue),
      offlineQueueGateProvider.overrideWithValue(admitAllOfflineGate()),
      authProvider.overrideWith(() => _FakeAuthNotifier(tenantId)),
    ],
  );
  return (container: container, api: api, queue: queue);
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

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  // -------------------------------------------------------------------------
  // Default (WidgetRef) constructor — production Riverpod wiring
  // -------------------------------------------------------------------------
  group('RoundSaveService default (WidgetRef) constructor', () {
    testWidgets('online success POSTs to /security-ops/rounds', (tester) async {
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

        expect(ctx.api.posts, hasLength(1));
        expect(ctx.api.posts.single.path, '/security-ops/rounds');
        final body = ctx.api.posts.single.data as Map<String, dynamic>;
        expect(body['checkpoint'], 'Main Gate');
        expect(body['status'], 'clear');
        expect(body['notes'], 'All quiet');
        // Nothing queued offline on the happy path.
        expect(ctx.queue.pendingCount, 0);
      });
    });

    testWidgets(
        'offline path enqueues onto the real SyncQueueManager with an '
        'ISO8601 round_time', (tester) async {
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

        expect(ctx.queue.pendingCount, 1);
        final op = ctx.queue.pending.first;
        expect(op.table, 'security_rounds');
        expect(op.type, SyncOperationType.create);
        // tenantIdProvider closure read ref.read(authProvider).tenantId.
        expect(op.tenantId, 'tenant-1');
        expect(op.data['checkpoint'], 'Perimeter Fence');
        expect(op.data['status'], 'issue');
        expect(op.data['notes'], 'Broken latch');

        // The op MUST carry the on-device patrol time as an ISO8601 string —
        // replay after reconnect has to keep the time the round was actually
        // walked, not the sync time.
        final roundTime = op.data['round_time'];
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

    testWidgets('online failure falls back to the offline queue',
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
        // POST attempted (and threw) before falling back to the queue.
        expect(ctx.api.posts, hasLength(1));
        expect(ctx.queue.pendingCount, 1);
        final op = ctx.queue.pending.first;
        expect(op.data['checkpoint'], 'Main Gate');
        expect(op.data['round_time'], isA<String>());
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
