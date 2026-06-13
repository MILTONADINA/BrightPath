// test/features/grades/providers/grade_save_service_coverage_test.dart
//
// Coverage-focused tests for GradeSaveService that exercise the *default*
// `GradeSaveService(WidgetRef ref)` constructor and the static
// `_apiPostFromRef` helper — the production wiring path through Riverpod
// providers. The sibling `grade_save_service_test.dart` already covers the
// `withDeps` constructor, `buildPayload`, `GradeSaveResult`, and the `save()`
// branches; this file fills the gap on the Ref-wired closures.
//
// All providers that would otherwise touch the network, secure storage, or
// Supabase are overridden:
//   - apiClientProvider  → a fake ApiClient (super(storage: FakeSecureStorage))
//   - isOnlineProvider   → overridden with a fixed value
//   - syncQueueProvider  → a real SyncQueueManager backed by FakeSecureStorage
//   - authProvider       → a fake AuthNotifier that returns a fixed AuthState
//                          (so build() never calls Supabase.instance)

import 'package:dio/dio.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/providers/grade_save_service.dart';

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
/// Supabase.instance. The default GradeSaveService constructor reads
/// `ref.read(authProvider).tenantId`.
class _FakeAuthNotifier extends AuthNotifier {
  final String? _tenantId;
  _FakeAuthNotifier(this._tenantId);

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: const ['teacher'],
        tenantId: _tenantId,
      );
}

/// Builds a [ProviderContainer] backed entirely by in-memory fakes.
/// Returns the container plus the fake collaborators so tests can assert.
Future<
    ({
      ProviderContainer container,
      _RecordingApiClient api,
      SyncQueueManager queue
    })> _container({
  required bool isOnline,
  required bool apiThrows,
  String? tenantId = 'tenant-1',
}) async {
  final api = _RecordingApiClient()..shouldThrow = apiThrows;
  final queue = SyncQueueManager(storage: FakeSecureStorage());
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
  Future<void> Function(GradeSaveService service) body,
) async {
  GradeSaveService? service;
  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: Consumer(
        builder: (context, ref, _) {
          // Exercises the default GradeSaveService(WidgetRef) constructor
          // and the static _apiPostFromRef helper.
          service ??= GradeSaveService(ref);
          return const SizedBox.shrink();
        },
      ),
    ),
  );
  await body(service!);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('GradeSaveService default (WidgetRef) constructor', () {
    testWidgets('online success POSTs to /grades/bulk-upsert via ApiClient',
        (tester) async {
      final ctx = await _container(isOnline: true, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(const {
          'assessment_id': 'a1',
          'class_id': 'c1',
          'tenant_id': 't1',
          'subject_id': 'subj-1',
          'term_id': 'term-1',
          'grades': [
            {'student_id': 's1', 'marks_obtained': 70, 'max_marks': 100},
          ],
        });

        expect(result.success, isTrue);
        expect(result.savedOffline, isFalse);
        expect(result.errorMessage, isNull);
        expect(ctx.api.posts, hasLength(1));
        expect(ctx.api.posts.single.path, '/grades/bulk-upsert');
        // The backend validates a flat CreateGradeDto[] array, not a map.
        expect(ctx.api.posts.single.data, isA<List<dynamic>>());
        // Nothing should have been queued offline.
        expect(ctx.queue.pendingCount, 0);
      });
    });

    testWidgets('offline path enqueues per-grade onto the SyncQueueManager',
        (tester) async {
      final ctx = await _container(isOnline: false, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(_gradePayload());

        expect(result.success, isTrue);
        expect(result.savedOffline, isTrue);
        // Never hit the network.
        expect(ctx.api.posts, isEmpty);
        // One op per grade (2 entries) pushed onto the queue provider.
        expect(ctx.queue.pendingCount, 2);
        final op = ctx.queue.pending.first;
        expect(op.table, 'grades');
        expect(op.type, SyncOperationType.create);
        // tenantIdProvider closure read ref.read(authProvider).tenantId.
        expect(op.tenantId, 'tenant-1');
        // data matches SyncPushGradeDto (no bulk keys).
        expect(op.data['student_id'], 's1');
        expect(op.data['assessment_id'], 'a1');
        expect(op.data.containsKey('grades'), isFalse);
      });
    });

    testWidgets('online failure falls back to the offline queue',
        (tester) async {
      final ctx = await _container(isOnline: true, apiThrows: true);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(_gradePayload());

        expect(result.success, isTrue);
        expect(result.savedOffline, isTrue);
        // POST was attempted exactly once before falling back.
        expect(ctx.api.posts, hasLength(1));
        // One op per grade (2 entries) on fallback.
        expect(ctx.queue.pendingCount, 2);
      });
    });

    testWidgets('null tenant id from authProvider queues an empty tenant',
        (tester) async {
      final ctx = await _container(
        isOnline: false,
        apiThrows: false,
        tenantId: null,
      );
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        await service.save(_gradePayload());
        expect(ctx.queue.pending.first.tenantId, '');
      });
    });

    testWidgets('empty grades list enqueues nothing', (tester) async {
      final ctx = await _container(isOnline: false, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(const {'assessment_id': 'a1'});
        expect(result.success, isTrue);
        expect(result.savedOffline, isTrue);
        expect(ctx.queue.pendingCount, 0);
      });
    });
  });
}

/// A realistic save payload with two filled grades plus the FK ids the
/// single-record offline grade DTO requires.
Map<String, dynamic> _gradePayload() => GradeSaveService.buildPayload(
      assessmentId: 'a1',
      classId: 'c1',
      tenantId: 't1',
      subjectId: 'subj-1',
      classSectionId: 'sec-1',
      termId: 'term-1',
      filledEntries: [
        GradeEntryModel(
          studentId: 's1',
          studentName: 'Ada',
          maxMarks: 100,
          marksObtained: 80,
        ),
        GradeEntryModel(
          studentId: 's2',
          studentName: 'Grace',
          maxMarks: 100,
          marksObtained: 90,
        ),
      ],
    );
