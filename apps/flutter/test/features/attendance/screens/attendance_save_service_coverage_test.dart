// test/features/attendance/screens/attendance_save_service_coverage_test.dart
//
// Coverage-focused WIDGET tests for attendance_save_service.dart that exercise
// the two paths the sibling `attendance_save_service_test.dart` does NOT cover:
//
//   1. The *default* `AttendanceSaveService(WidgetRef ref)` constructor — the
//      production wiring that reads apiClientProvider / isOnlineProvider.
//      (The sibling file only covers the `withDeps` test constructor.)
//
//   2. The free `showAttendanceSaveSnackBar` function — all three SnackBar
//      branches (online success, savedOffline, failure) plus the
//      `!context.mounted` early-return guard.
//
// Feature 01 FR-002: attendance commits one configured-session roster online;
// offline saves are refused and nothing reaches the sync queue. A real
// SyncQueueManager is still provided so the tests prove it stays empty.

import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_roster.dart';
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
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add((path: path, data: data));
    if (shouldThrow) {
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

const kS1 = '11111111-1111-4111-8111-111111111111';
const kS2 = '22222222-2222-4222-8222-222222222222';
const kS3 = '33333333-3333-4333-8333-333333333333';
const kSession = '44444444-4444-4444-8444-444444444444';
const _marks = {kS1: 'present', kS2: 'present', kS3: 'absent'};

const _roster = ConfiguredAttendanceRoster(
  session: ConfiguredAttendanceSession(
    id: kSession,
    rosterVersion: 2,
    policyVersionId: 'policy-1',
    status: 'open',
  ),
  entries: [
    ConfiguredRosterEntry(learnerId: kS1, status: 'UNMARKED'),
    ConfiguredRosterEntry(learnerId: kS2, status: 'UNMARKED'),
    ConfiguredRosterEntry(learnerId: kS3, status: 'UNMARKED'),
  ],
  enabledStatuses: ['present', 'absent', 'excused'],
);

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
          service ??= AttendanceSaveService(ref);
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
    testWidgets('online success POSTs one configured-session commit',
        (tester) async {
      final ctx = await _container(isOnline: true, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(
          roster: _roster,
          attendance: _marks,
          intentId: 'intent-1',
        );

        expect(result.success, isTrue);
        expect(result.savedOffline, isFalse);
        expect(result.errorMessage, isNull);
        expect(ctx.api.posts, hasLength(1));
        expect(
          ctx.api.posts.single.path,
          '/attendance/configured-sessions/$kSession/commits',
        );
        expect((ctx.api.posts.single.data as Map)['marks'], hasLength(3));
        // Nothing queued offline on the happy path.
        expect(ctx.queue.pendingCount, 0);
      });
    });

    testWidgets('offline save is refused and never touches the queue',
        (tester) async {
      final ctx = await _container(isOnline: false, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(
          roster: _roster,
          attendance: _marks,
          intentId: 'intent-1',
        );

        expect(result.success, isFalse);
        expect(result.savedOffline, isFalse);
        expect(result.errorMessage, attendanceOfflineSaveRefusedMessage);
        expect(ctx.api.posts, isEmpty);
        expect(ctx.queue.pendingCount, 0);
      });
    });

    testWidgets('an online connectivity failure keeps marks, queues nothing',
        (tester) async {
      final ctx = await _container(isOnline: true, apiThrows: true);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(
          roster: _roster,
          attendance: _marks,
          intentId: 'intent-1',
        );

        expect(result.success, isFalse);
        expect(result.savedOffline, isFalse);
        expect(result.errorMessage, attendanceConnectionLostMessage);
        // POST attempted (and threw); no offline fallback exists.
        expect(ctx.api.posts, hasLength(1));
        expect(ctx.queue.pendingCount, 0);
      });
    });

    testWidgets('an unloaded roster is refused before any request',
        (tester) async {
      final ctx = await _container(isOnline: true, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(
          roster: null,
          attendance: _marks,
          intentId: 'intent-1',
        );
        expect(result.success, isFalse);
        expect(result.errorMessage, attendanceRosterNotLoadedMessage);
        expect(ctx.api.posts, isEmpty);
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
