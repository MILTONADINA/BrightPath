// test/features/clinic/clinic_visit_save_service_coverage_test.dart
//
// Coverage-focused WIDGET tests for clinic_visit_save_service.dart that
// exercise the paths the sibling `clinic_visit_save_service_test.dart` does
// NOT cover (mirrors attendance_save_service_coverage_test.dart):
//
//   1. The *default* `ClinicVisitSaveService(WidgetRef ref)` constructor and
//      the static `_apiPostFromRef` helper — the production wiring that reads
//      apiClientProvider / isOnlineProvider / syncQueueProvider / authProvider.
//      (The sibling file only covers the `withDeps` test constructor.)
//
//   2. The on-device visit_date/visit_time capture in the request body — keys
//      must exist and match the yyyy-MM-dd / HH:mm:ss shapes.
//
//   3. The free `showClinicVisitSaveSnackBar` function — every SnackBar
//      branch (success, failure with safe words, generic failure) plus the
//      `!context.mounted` early-return guard.
//
// A clinic visit is online-only (feature 07 FR-009): nothing is ever queued.

import 'package:brightpath/core/offline/native_offline_admission.dart';
import '../../helpers/offline_admission_fixtures.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_save_service.dart';

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_api_clients.dart';
import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';

/// A real students.id UUID — save() refuses non-UUID student ids.
const kStudentUuid = '11111111-1111-4111-8111-111111111111';

/// Builds a [ProviderContainer] backed entirely by in-memory fakes.
Future<
    ({
      ProviderContainer container,
      RecordingPostApiClient api,
      SyncQueueManager queue,
    })> _container({
  required bool isOnline,
  required bool apiThrows,
}) async {
  final api = RecordingPostApiClient()..shouldThrow = apiThrows;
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
      authProvider.overrideWith(
        () => FakeAuthNotifier(fakeUserId: 'test-user'),
      ),
    ],
  );
  return (container: container, api: api, queue: queue);
}

/// Pumps a [Consumer] to hand back a live [WidgetRef] bound to [container],
/// then invokes [body] with the freshly-built default-constructor service.
Future<void> _withDefaultService(
  WidgetTester tester,
  ProviderContainer container,
  Future<void> Function(ClinicVisitSaveService service) body,
) async {
  ClinicVisitSaveService? service;
  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: Consumer(
        builder: (context, ref, _) {
          // Exercises ClinicVisitSaveService(WidgetRef) + static _apiPostFromRef.
          service ??= ClinicVisitSaveService(ref);
          return const SizedBox.shrink();
        },
      ),
    ),
  );
  await body(service!);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  // ---------------------------------------------------------------------------
  // Default (WidgetRef) constructor — production Riverpod wiring
  // ---------------------------------------------------------------------------
  group('ClinicVisitSaveService default (WidgetRef) constructor', () {
    testWidgets('online success POSTs to /clinic-visits', (tester) async {
      final ctx = await _container(isOnline: true, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(
          studentId: kStudentUuid,
          complaint: 'Headache',
          temperature: 37.2,
          status: 'observation',
        );

        expect(result.success, isTrue);
        expect(result.errorMessage, isNull);
        expect(ctx.api.posts, hasLength(1));
        expect(ctx.api.posts.single.path, '/clinic-visits');
        final body = ctx.api.posts.single.data as Map<String, dynamic>;
        expect(body['student_id'], kStudentUuid);
        expect(body['complaint'], 'Headache');
        expect(body['intent_id'], matches(RegExp(r'^[0-9a-f-]{36}$')));
        // tenant_id + attended_by are server-derived — never sent.
        expect(body.containsKey('tenant_id'), isFalse);
        expect(body.containsKey('attended_by'), isFalse);
        // The request carries the capture time and a client-minted id.
        expect(body['visit_date'], matches(RegExp(r'^\d{4}-\d{2}-\d{2}$')));
        expect(body['visit_time'], matches(RegExp(r'^\d{2}:\d{2}:\d{2}$')));
        expect(body['id'], matches(RegExp(r'^[0-9a-f-]{36}$')));
        expect(ctx.queue.pendingCount, 0);
      });
    });

    testWidgets('offline is refused: nothing is sent or queued',
        (tester) async {
      final ctx = await _container(isOnline: false, apiThrows: false);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(
          studentId: kStudentUuid,
          complaint: 'Fever',
        );

        expect(result.success, isFalse);
        expect(result.notice, contains('nothing was saved'));
        expect(ctx.api.posts, isEmpty);
        expect(ctx.queue.all, isEmpty);
      });
    });

    testWidgets('a failed POST is reported and nothing is queued',
        (tester) async {
      final ctx = await _container(isOnline: true, apiThrows: true);
      addTearDown(ctx.container.dispose);

      await _withDefaultService(tester, ctx.container, (service) async {
        final result = await service.save(
          studentId: kStudentUuid,
          complaint: 'Headache',
        );

        expect(result.success, isFalse);
        expect(ctx.api.posts, isNotEmpty);
        expect(ctx.queue.all, isEmpty);
      });
    });
  });

  // ---------------------------------------------------------------------------
  // showClinicVisitSaveSnackBar — the widget-context free function
  // ---------------------------------------------------------------------------
  group('showClinicVisitSaveSnackBar', () {
    Future<void> pumpAndShow(
      WidgetTester tester,
      ClinicVisitSaveResult result,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => ElevatedButton(
                onPressed: () =>
                    showClinicVisitSaveSnackBar(context, result: result),
                child: const Text('show'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('show'));
      await tester.pump(); // let the SnackBar animate in
    }

    testWidgets('online success shows the saved message', (tester) async {
      await pumpAndShow(tester, const ClinicVisitSaveResult(success: true));

      expect(find.text('Clinic visit saved'), findsOneWidget);
    });

    testWidgets('a failure with safe words shows them', (tester) async {
      await pumpAndShow(
        tester,
        const ClinicVisitSaveResult(success: false, notice: 'Safe words'),
      );

      expect(find.text('Safe words'), findsOneWidget);
    });

    testWidgets('failure hides raw details and shows safe recovery guidance',
        (tester) async {
      await pumpAndShow(
        tester,
        const ClinicVisitSaveResult(
          success: false,
          errorMessage: 'Server exploded',
        ),
      );

      expect(
        find.textContaining('Check the details and try again'),
        findsOneWidget,
      );
      expect(find.textContaining('Server exploded'), findsNothing);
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

      showClinicVisitSaveSnackBar(
        captured,
        result: const ClinicVisitSaveResult(success: true),
      );
      await tester.pump();

      // Guard hit: no SnackBar was ever scheduled.
      expect(find.byType(SnackBar), findsNothing);
    });
  });
}
