// FR-008 (BP-OFFLINE-INTENT-001): an offline clinic visit, a create lost to a
// connectivity drop, and a correction are retained as ONE generated,
// allowlisted `clinic_visits.upsert` intent. No generic SyncOperation table
// envelope is ever queued, and a refused payload never yields success or
// "saved offline".

import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_release_gate.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_save_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/offline/intent/intent_test_support.dart';

const _visitId = '77777777-7777-4777-8777-777777777777';
final _at = DateTime(2026, 11, 12, 10, 15, 30);

class _Posts {
  final List<(String, Map<String, dynamic>)> calls = [];
  Object? failWith;

  Future<void> call(String path, Map<String, dynamic> body) async {
    calls.add((path, body));
    if (failWith != null) throw failWith!;
  }
}

IntentSaveContext _context(Harness h, {required bool online}) =>
    IntentSaveContext(
      partition: () => h.active,
      author: h.author,
      sendNow: h.dispatcher.sendNow,
      isOnline: () => online,
    );

ClinicVisitSaveService _service(
  Harness h,
  _Posts posts, {
  bool online = false,
}) =>
    ClinicVisitSaveService.withDeps(
      apiPost: posts.call,
      intents: _context(h, online: online),
      now: () => _at,
      newVisitId: () => _visitId,
    );

Future<ClinicVisitSaveResult> _save(
  ClinicVisitSaveService service, {
  String? notes,
}) =>
    service.save(
      studentId: studentA,
      complaint: 'Headache',
      diagnosis: 'Tension',
      temperature: 37.5,
      returnToClass: true,
      status: 'completed',
      notes: notes,
    );

Future<int> _syncOperationCount(Harness h) async =>
    (await h.db.select(h.db.syncOperations).get()).length;

DioException _connectionDrop() => DioException(
      requestOptions: RequestOptions(path: '/clinic-visits'),
      type: DioExceptionType.connectionError,
    );

void main() {
  test('offline visit writes one intent with the catalogue id', () async {
    final h = Harness();
    final posts = _Posts();
    final result = await _save(_service(h, posts));

    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    expect(posts.calls, isEmpty);
    final intent = (await h.store.load(partitionA)).intents.single;
    expect(intent.operation, IntentOperationId.clinicVisitUpsert);
    expect(intent.operation.wireId, 'clinic_visits.upsert');
    expect(intent.recordId, _visitId);
    expect(intent.baseVersion, isNull);
    expect(intent.payload['student_id'], studentA);
    expect(intent.payload['visit_date'], '2026-11-12');
    expect(intent.payload['visit_time'], '10:15:30');
    expect(
      IntentOperationId.clinicVisitUpsert.payloadKeys
          .containsAll(intent.payload.keys),
      isTrue,
    );
    for (final key in ['id', 'tenant_id', 'user_id', '_base_updated_at']) {
      expect(intent.payload.containsKey(key), isFalse, reason: key);
    }
    expect(await _syncOperationCount(h), 0);
  });

  test('online create posts once and retains no intent', () async {
    final h = Harness();
    final posts = _Posts();
    final result = await _save(_service(h, posts, online: true));

    expect(result.success, isTrue);
    expect(result.savedOffline, isFalse);
    expect(posts.calls.single.$1, '/clinic-visits');
    expect(posts.calls.single.$2['id'], _visitId);
    expect(await h.rowCount(), 0);
    expect(await _syncOperationCount(h), 0);
  });

  test('a connectivity drop retains the SAME visit id as a typed intent',
      () async {
    final h = Harness();
    final posts = _Posts()..failWith = _connectionDrop();
    final result = await _save(_service(h, posts, online: true));

    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    final intent = (await h.store.load(partitionA)).intents.single;
    expect(intent.operation.wireId, 'clinic_visits.upsert');
    expect(intent.recordId, posts.calls.single.$2['id']);
    expect(await _syncOperationCount(h), 0);
  });

  test('a server rejection is a failure and retains nothing', () async {
    final h = Harness();
    final posts = _Posts()
      ..failWith = DioException(
        requestOptions: RequestOptions(path: '/clinic-visits'),
        response: Response(
          requestOptions: RequestOptions(path: '/clinic-visits'),
          statusCode: 400,
        ),
        type: DioExceptionType.badResponse,
      );
    final result = await _save(_service(h, posts, online: true));

    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(await h.rowCount(), 0);
    expect(await _syncOperationCount(h), 0);
  });

  test('a disabled release profile refuses offline before any saved UI',
      () async {
    final h = Harness(gate: const IntentReleaseGate.disabled());
    final result = await _save(_service(h, _Posts()));

    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(result.errorMessage, contains('Nothing was saved'));
    expect(await h.rowCount(), 0);
    expect(await _syncOperationCount(h), 0);
  });

  test('a credential in the notes is refused and nothing is stored', () async {
    final h = Harness();
    final result = await _save(
      _service(h, _Posts()),
      notes: 'Bearer abcdefghijklmnop',
    );

    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(await h.rowCount(), 0);
  });

  test('a correction binds base_version, never _base_updated_at', () async {
    final h = Harness();
    final result = await _service(h, _Posts()).saveCorrection(
      visitId: _visitId,
      baseUpdatedAt: '2026-11-12T08:00:00.000Z',
      draft: ClinicVisitDraft(
        studentId: studentA,
        complaint: 'Headache',
        occurrence: ClinicVisitOccurrence.from(_at),
        treatment: 'Rest',
      ),
    );

    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    final intent = (await h.store.load(partitionA)).intents.single;
    expect(intent.operation.wireId, 'clinic_visits.upsert');
    expect(intent.baseVersion, '2026-11-12T08:00:00.000Z');
    expect(intent.payload.containsKey('_base_updated_at'), isFalse);
    expect(await _syncOperationCount(h), 0);
  });

  test('a non-UUID student is refused before anything is stored', () async {
    final h = Harness();
    final result = await _service(h, _Posts()).save(
      studentId: 'not-a-uuid',
      complaint: 'Headache',
    );

    expect(result.success, isFalse);
    expect(await h.rowCount(), 0);
  });
}
