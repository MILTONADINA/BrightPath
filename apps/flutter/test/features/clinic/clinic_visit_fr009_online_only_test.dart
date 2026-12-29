// Feature 07 FR-009 (BP-RELEASE-AC-001), native half: every clinical operation
// is online-only, so a clinic visit has no offline record kind. It is never
// queued, never replayed from the device and, when it cannot be sent, the
// nurse is told so.
//
// Real: the native catalogue and record schemas, the queue gate, the Drift
// queue store, SyncQueueManager, the form screen and its save service. Fake:
// the NestJS boundary, connectivity, the student lookup and the session.

import 'dart:convert';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/error_envelope_contract.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/offline_record_schema.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/clinic/data/student_directory_sync.dart';
import 'package:brightpath/features/clinic/data/student_lookup_service.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_form_screen.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';
import '../../helpers/offline_admission_fixtures.dart';

const _studentId = '22222222-2222-4222-8222-222222222222';

const _offlineWords =
    'You are offline. This is not available offline and nothing was saved.';
const _noAnswerWords = 'No answer from the server, so this visit may or may '
    'not be saved. Check the visit list before saving it again.';

/// The NestJS boundary: records every POST, then answers or fails.
class _Api extends ApiClient {
  _Api() : super(storage: FakeSecureStorage());

  final posts = <({String path, Map<String, dynamic> body})>[];
  DioException Function(RequestOptions options)? failure;

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add((path: path, body: Map<String, dynamic>.from(data as Map)));
    final options = RequestOptions(path: path);
    final fail = failure;
    if (fail != null) throw fail(options);
    return Response<T>(requestOptions: options, statusCode: 201);
  }
}

DioException _lost(RequestOptions options) => DioException(
      requestOptions: options,
      type: DioExceptionType.connectionError,
    );

/// A typed error envelope, as the server's exception filter answers it.
DioException _answer(
  RequestOptions options, {
  required int status,
  required String code,
  required String transition,
}) =>
    DioException(
      requestOptions: options,
      type: DioExceptionType.badResponse,
      response: Response<dynamic>(
        requestOptions: options,
        statusCode: status,
        headers: Headers.fromMap({
          'content-type': ['application/json'],
        }),
        data: {
          'error': {
            'code': code,
            'envelope_version': 1,
            'client_transition': transition,
          },
        },
      ),
    );

DioException _denied(RequestOptions options) => _answer(
      options,
      status: 404,
      code: 'RELEASE.OPERATION.DISABLED',
      transition: 'unavailable',
    );

DioException _unknownOutcome(RequestOptions options) => _answer(
      options,
      status: 504,
      code: 'PROVIDER.OUTCOME.UNKNOWN',
      transition: 'check_result',
    );

Future<({_Api api, SyncQueueManager queue})> _pumpForm(
  WidgetTester tester, {
  required bool isOnline,
}) async {
  await tester.binding.setSurfaceSize(const Size(800, 1600));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  final api = _Api();
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  final router = GoRouter(
    initialLocation: '/clinic/visit/new',
    routes: [
      GoRoute(
        path: '/clinic/visit/new',
        builder: (_, __) => ClinicVisitFormScreen(key: UniqueKey()),
      ),
      GoRoute(
        path: '/clinic/visits',
        builder: (_, __) => const Scaffold(body: Text('visits-route')),
      ),
    ],
  );
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        isOnlineProvider.overrideWithValue(isOnline),
        clinicStudentDirectoryPrimeProvider.overrideWith((ref) async {}),
        studentLookupProvider.overrideWithValue(
          StudentLookupService.withDeps(
            searchApi: (query) async => {
              'success': true,
              'data': [
                {
                  'id': _studentId,
                  'first_name': 'Ada',
                  'last_name': 'Mwangi',
                  'admission_number': 'ADM-001',
                },
              ],
            },
            isOnline: () => true,
            tenantId: () => 'tenant-1',
            cacheSearch: (_, __) async => const [],
            cacheWrite: (_, __) async {},
          ),
        ),
        syncQueueProvider.overrideWithValue(queue),
        // Even a boundary that admitted every catalogued operation offline
        // must not let a clinic visit onto the device queue.
        offlineQueueGateProvider.overrideWithValue(admitAllOfflineGate()),
        authProvider.overrideWith(
          () => FakeAuthNotifier(fakeUserId: 'nurse-a'),
        ),
      ],
      child: MaterialApp.router(routerConfig: router),
    ),
  );
  await tester.pumpAndSettle();
  await tester.enterText(find.byType(TextFormField).at(0), 'Ada');
  await tester.pumpAndSettle();
  await tester.tap(find.text('Ada Mwangi (ADM-001)').last);
  await tester.pumpAndSettle();
  await tester.enterText(find.byType(TextFormField).at(1), 'Fever');
  return (api: api, queue: queue);
}

Future<void> _save(WidgetTester tester) async {
  await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'feature 07 BP-RELEASE-AC-001 FR-009: clinic_visits is in no native '
      'offline allowlist: no operation id, no record schema, and the queue '
      'gate refuses it even when every catalogued operation is admitted', () {
    for (final type in SyncOperationType.values) {
      expect(
        catalogueOperationIdFor(table: 'clinic_visits', type: type),
        isNull,
      );
    }
    expect(
      nativeCatalogueOperationIds().where((id) => id.startsWith('clinic.')),
      isEmpty,
    );
    expect(
      offlineRecordSchemas.keys.where((id) => id.startsWith('clinic.')),
      isEmpty,
    );
    expect(
      () => admitAllOfflineGate().admit(
        SyncOperation(
          id: 'intent-1',
          type: SyncOperationType.create,
          table: 'clinic_visits',
          entityId: 'visit-1',
          tenantId: 'tenant-1',
          userId: 'nurse-a',
          data: const {
            'id': 'visit-1',
            'student_id': _studentId,
            'complaint': 'Fever',
          },
        ),
      ),
      throwsA(isA<OfflineQueueRefused>()),
    );
  });

  test(
      'feature 07 BP-RELEASE-AC-001 FR-009: a clinic-visit row a device '
      'already stored is dropped at load, noted, and never sent', () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final storage = FakeSecureStorage();
    final at = DateTime.utc(2026, 12);
    await db.into(db.offlineOperationRecords).insert(
          OfflineOperationRecordsCompanion.insert(
            intentId: 'stored-clinic',
            ownerPrincipal: 'nurse-a',
            tenantId: 'tenant-1',
            organizationId: 'org-1',
            catalogueOperationId: 'clinic.visit.record',
            entityId: 'visit-1',
            state: 'queued',
            payloadFields: jsonEncode({
              'id': 'visit-1',
              'student_id': _studentId,
              'complaint': 'Fever',
            }),
            createdAt: at,
            updatedAt: at,
          ),
        );
    final store = SyncQueueDriftStore(
      database: db,
      legacyStorage: storage,
      mayReplay: (_) => true,
    );
    final queue = SyncQueueManager(
      persistence: store,
      lock: SyncQueueLock(database: db),
    );
    await queue.init();
    final api = RecordingApiClient();
    final sent = await runQueueFlush(
      api: api,
      queue: queue,
      currentUserId: () => 'nurse-a',
      currentTenantId: () => 'tenant-1',
    );

    expect(sent, 0);
    expect(api.calls, isEmpty);
    expect(queue.all, isEmpty);
    expect(await db.offlineOperationRecordsDao.allRecords(), isEmpty);
    expect(await store.readQuarantine(), contains('outside the allowlist'));
  });

  testWidgets(
      'feature 07 BP-RELEASE-AC-001 FR-009: offline, saving a clinic visit is '
      'refused in plain words and nothing is queued or sent', (tester) async {
    final ctx = await _pumpForm(tester, isOnline: false);

    await _save(tester);

    expect(ctx.api.posts, isEmpty);
    expect(ctx.queue.all, isEmpty);
    expect(find.text(_offlineWords), findsNWidgets(2));
    expect(find.text('visits-route'), findsNothing);
  });

  testWidgets(
      'feature 07 BP-RELEASE-AC-001 FR-009: a save that gets no answer is not '
      'queued, says it may or may not be saved, and saving the same entry '
      'again resends the same visit', (tester) async {
    final ctx = await _pumpForm(tester, isOnline: true);
    ctx.api.failure = _lost;

    await _save(tester);
    // The SnackBar and the notice under the form say the same thing: nothing
    // on screen may claim the visit was not saved.
    expect(find.text(_noAnswerWords), findsNWidgets(2));
    expect(find.textContaining('was not saved'), findsNothing);
    await _save(tester);

    expect(ctx.queue.all, isEmpty);
    expect(ctx.api.posts, hasLength(2));
    expect(ctx.api.posts[1].body, ctx.api.posts[0].body);

    await tester.enterText(find.byType(TextFormField).at(1), 'Fever and rash');
    await _save(tester);
    expect(ctx.api.posts[2].body['id'], isNot(ctx.api.posts[0].body['id']));
    expect(
      ctx.api.posts[2].body['intent_id'],
      isNot(ctx.api.posts[0].body['intent_id']),
    );
  });

  testWidgets(
      'feature 07 BP-RELEASE-AC-001 FR-009: online, the server denial of a '
      'disabled clinical operation is a refusal and nothing is queued',
      (tester) async {
    final ctx = await _pumpForm(tester, isOnline: true);
    ctx.api.failure = _denied;
    // The fixture is read as the typed denial, not as an unreadable reply.
    expect(
      decodeDioFailure(_denied(RequestOptions(path: '/clinic-visits'))).code,
      'RELEASE.OPERATION.DISABLED',
    );

    await _save(tester);

    expect(ctx.api.posts.single.path, '/clinic-visits');
    expect(ctx.queue.all, isEmpty);
    expect(find.text('visits-route'), findsNothing);
    expect(
      find.text('Could not save the clinic visit. Check the details and try '
          'again.'),
      findsOneWidget,
    );
    expect(find.textContaining('was not saved'), findsOneWidget);
  });

  testWidgets(
      'feature 07 BP-RELEASE-AC-001 FR-009: a server answer that leaves the '
      'outcome unknown is not queued, and saving the same entry again resends '
      'the same visit', (tester) async {
    final ctx = await _pumpForm(tester, isOnline: true);
    ctx.api.failure = _unknownOutcome;

    await _save(tester);
    await _save(tester);

    expect(ctx.queue.all, isEmpty);
    expect(ctx.api.posts, hasLength(2));
    expect(ctx.api.posts[1].body, ctx.api.posts[0].body);
    expect(find.textContaining('do not enter it again'), findsOneWidget);
  });
}
