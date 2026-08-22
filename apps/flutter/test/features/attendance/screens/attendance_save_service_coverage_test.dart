// test/features/attendance/screens/attendance_save_service_coverage_test.dart
//
// Coverage-focused WIDGET tests for attendance_save_service.dart that exercise
// the two paths the sibling `attendance_save_service_test.dart` does NOT cover:
//
//   1. The *default* `AttendanceSaveService(WidgetRef ref)` constructor and the
//      static `_apiPostFromRef` helper — the production wiring that reads
//      apiClientProvider / isOnlineProvider / syncQueueProvider / authProvider.
//      (The sibling file only covers the `withDeps` test constructor.)
//
//   2. The free `showAttendanceSaveSnackBar` function — all three SnackBar
//      branches (online success, savedOffline, failure) plus the
//      `!context.mounted` early-return guard.
//
// All providers that would otherwise touch the network, secure storage, or
// Supabase are overridden with in-memory fakes:
//   - apiClientProvider  → _RecordingApiClient(super(storage: FakeSecureStorage))
//   - isOnlineProvider   → overridden with a fixed value
//   - syncQueueProvider  → a real SyncQueueManager backed by FakeSecureStorage
//   - authProvider       → a fake AuthNotifier returning a fixed AuthState
//                          (so build() never calls Supabase.instance)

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
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';

import '../../../core/offline/sync_service_test_helpers.dart';
import '../../../helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

/// Fake ApiClient that records every POST and optionally throws.
/// Subclasses ApiClient with FakeSecureStorage so no platform channel or real
/// network is ever touched.
class _RecordingApiClient extends ApiClient {
  final List<({String path, dynamic data})> posts = [];
  bool shouldThrow = false;

  _RecordingApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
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
      statusCode: 200,
    );
  }
}

/// Fake AuthNotifier returning a fixed AuthState so build() never reaches
/// Supabase.instance. The default AttendanceSaveService constructor reads
/// `ref.read(authProvider).tenantId`.
class _FakeAuthNotifier extends AuthNotifier {
  final String? _tenantId;
  _FakeAuthNotifier(this._tenantId);

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: const ['teacher'],
        tenantId: _tenantId,
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
        user: User(
          id: 'test-user',
          appMetadata: const {},
          userMetadata: const {},
          aud: 'authenticated',
          createdAt: '2026-01-01T00:00:00Z',
        ),
      );
}

// Real UUIDs — save() only queues UUID student ids (poison-op guard).
const kS1 = '11111111-1111-4111-8111-111111111111';
const kS2 = '22222222-2222-4222-8222-222222222222';
const kS3 = '33333333-3333-4333-8333-333333333333';
const kClass = '44444444-4444-4444-8444-444444444444';
const kCalendarDay = '2026-08-14';

const _students = [
  AttendanceStudent(id: kS1, name: 'Ada', admissionNumber: 'A1'),
  AttendanceStudent(id: kS2, name: 'Grace', admissionNumber: 'A2'),
  AttendanceStudent(id: kS3, name: 'Margaret', admissionNumber: 'A3'),
];

/// Builds a [ProviderContainer] backed entirely by in-memory fakes.
/// Returns the container plus the fake collaborators so tests can assert.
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
  Future<void> Function(AttendanceSaveService service) body,
) async {
  AttendanceSaveService? service;
  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: Consumer(
        builder: (context, ref, _) {
          // Exercises AttendanceSaveService(WidgetRef) + static _apiPostFromRef.
          service ??= AttendanceSaveService(
            ref,
            loadedCalendarDay: kCalendarDay,
          );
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
  group('AttendanceSaveService default (WidgetRef) constructor', () {
    testWidgets(
        'online success POSTs present + absent to /attendance/records/bulk',
        (tester) async {
      final ctx = await _container(isOnline: true, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(
          classId: kClass,
          students: _students,
          attendance: const {kS1: true, kS2: true, kS3: false},
        );

        expect(result.success, isTrue);
        expect(result.savedOffline, isFalse);
        expect(result.errorMessage, isNull);
        // Both present and absent payloads posted through the Ref-wired closure.
        expect(ctx.api.posts, hasLength(2));
        expect(ctx.api.posts.first.path, '/attendance/records/bulk');
        expect(ctx.api.posts.last.path, '/attendance/records/bulk');
        // Nothing queued offline on the happy path.
        expect(ctx.queue.pendingCount, 0);
      });
    });

    testWidgets('offline path enqueues onto the real SyncQueueManager',
        (tester) async {
      final ctx = await _container(isOnline: false, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(
          classId: kClass,
          students: _students,
          attendance: const {kS1: true, kS2: false, kS3: false},
        );

        expect(result.success, isTrue);
        expect(result.savedOffline, isTrue);
        // Never hit the network.
        expect(ctx.api.posts, isEmpty);
        // ONE op for the class/date pushed onto the queue provider, carrying
        // all 3 students' marks in entries.
        expect(ctx.queue.pendingCount, 1);
        final op = ctx.queue.pending.first;
        expect(op.table, 'attendance_records');
        expect(op.type, SyncOperationType.create);
        expect((op.data['entries'] as List), hasLength(3));
        // tenantIdProvider closure read ref.read(authProvider).tenantId.
        expect(op.tenantId, 'tenant-1');
      });
    });

    testWidgets('online failure falls back to the offline queue',
        (tester) async {
      final ctx = await _container(isOnline: true, apiThrows: true);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(
          classId: kClass,
          students: _students,
          attendance: const {kS1: true, kS2: false, kS3: false},
        );

        expect(result.success, isTrue);
        expect(result.savedOffline, isTrue);
        // POST attempted (and threw) before falling back to the queue.
        expect(ctx.api.posts, isNotEmpty);
        // One op for the class/date on fallback, carrying all 3 marks.
        expect(ctx.queue.pendingCount, 1);
        expect((ctx.queue.pending.first.data['entries'] as List), hasLength(3));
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
        final result = await service.save(
          classId: kClass,
          students: _students,
          attendance: const {kS1: true, kS2: false, kS3: false},
        );
        expect(result.success, isFalse);
        expect(result.errorMessage, contains('school'));
        expect(ctx.queue.pending, isEmpty);
      });
    });
  });

  // -------------------------------------------------------------------------
  // showAttendanceSaveSnackBar — the widget-context free function
  // -------------------------------------------------------------------------
  group('showAttendanceSaveSnackBar', () {
    // Pumps a button that, when tapped, calls showAttendanceSaveSnackBar with
    // the given [result]. Returns once the SnackBar has been shown.
    Future<void> pumpAndShow(
      WidgetTester tester,
      AttendanceSaveResult result, {
      int presentCount = 2,
      int absentCount = 1,
    }) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => ElevatedButton(
                onPressed: () => showAttendanceSaveSnackBar(
                  context,
                  result: result,
                  presentCount: presentCount,
                  absentCount: absentCount,
                ),
                child: const Text('show'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('show'));
      await tester.pump(); // let the SnackBar animate in
    }

    testWidgets(
        'online success is truthful and does not offer unsupported Undo',
        (tester) async {
      await pumpAndShow(
        tester,
        const AttendanceSaveResult(success: true),
        presentCount: 28,
        absentCount: 2,
      );

      expect(
        find.text('Attendance saved — 28 present, 2 absent'),
        findsOneWidget,
      );
      expect(find.text('Undo'), findsNothing);
      expect(find.byType(SnackBarAction), findsNothing);
    });

    testWidgets('savedOffline shows the offline sync message', (tester) async {
      await pumpAndShow(
        tester,
        const AttendanceSaveResult(success: true, savedOffline: true),
      );

      expect(
        find.text('Saved offline — will sync when connected'),
        findsOneWidget,
      );
      // No Undo action on the offline SnackBar.
      expect(find.text('Undo'), findsNothing);
    });

    testWidgets('failure hides raw details and shows recovery guidance',
        (tester) async {
      await pumpAndShow(
        tester,
        const AttendanceSaveResult(
          success: false,
          errorMessage: 'Server exploded',
        ),
      );

      expect(
        find.text(
          'Could not save attendance. Check your connection and try again.',
        ),
        findsOneWidget,
      );
      expect(find.textContaining('Server exploded'), findsNothing);
    });

    testWidgets('does nothing when the context is unmounted', (tester) async {
      // Capture a context from a widget, then replace the tree so the context
      // is no longer mounted. The early `if (!context.mounted) return;` guard
      // must short-circuit and show no SnackBar.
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

      showAttendanceSaveSnackBar(
        captured,
        result: const AttendanceSaveResult(success: true),
        presentCount: 1,
        absentCount: 0,
      );
      await tester.pump();

      // Guard hit: no SnackBar was ever scheduled.
      expect(find.byType(SnackBar), findsNothing);
    });
  });
}
