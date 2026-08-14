import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_save_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

/// A real students.id UUID — save() now refuses non-UUID student ids (they
/// would 400 on every sync replay and be silently evicted: a poison op).
const kStudentUuid = '11111111-1111-4111-8111-111111111111';

/// A pure connectivity drop (no server response) — the ONLY error class that
/// legitimately falls back to the offline queue.
DioException _connectionError() => DioException(
      requestOptions: RequestOptions(path: '/clinic-visits'),
      type: DioExceptionType.connectionError,
      message: 'no network',
    );

/// A server HTTP rejection (e.g. the validation pipe's 400) — must SURFACE as a
/// real failure, never become a silent "saved offline" poison op.
DioException _badResponse(int status) => DioException(
      requestOptions: RequestOptions(path: '/clinic-visits'),
      type: DioExceptionType.badResponse,
      response: Response(
        statusCode: status,
        requestOptions: RequestOptions(path: '/clinic-visits'),
      ),
      message: 'property id should not exist',
    );

/// Captures every enqueue call and lets the test inject failure behaviour.
/// A plain object — no inheritance, no platform channels.
class _RecordingQueue {
  final List<SyncOperation> calls = [];
  Object? throwOnEnqueue;

  Future<void> enqueue(SyncOperation operation) async {
    final t = throwOnEnqueue;
    if (t != null) throw t;
    calls.add(operation);
  }
}

/// The actionable guidance the real SyncQueueManager throws at the 500 cap.
final _queueFullError = StateError(
  'Sync queue is full (500 unresolved operations); cannot accept new offline '
  'write without dropping pending data. Reconnect to sync before saving more.',
);

class _ApiPostRecorder {
  final List<({String path, Map<String, dynamic> body})> calls = [];
  Object? throwOnCall;

  Future<void> call(String path, Map<String, dynamic> body) async {
    calls.add((path: path, body: body));
    final t = throwOnCall;
    if (t != null) {
      throwOnCall = null;
      throw t;
    }
  }
}

ClinicVisitSaveService _buildService({
  required _ApiPostRecorder api,
  required _RecordingQueue queue,
  required bool isOnline,
  String? tenantId = 'tenant-1',
  String? userId = 'nurse-a',
}) {
  return ClinicVisitSaveService.withDeps(
    apiPost: api.call,
    isOnline: () => isOnline,
    enqueueSync: queue.enqueue,
    tenantIdProvider: () => tenantId,
    userIdProvider: () => userId,
  );
}

void main() {
  // ---------------------------------------------------------------------------
  // ClinicVisitSaveResult — pure model tests
  // ---------------------------------------------------------------------------
  group('ClinicVisitSaveResult', () {
    test('success defaults to not offline', () {
      const result = ClinicVisitSaveResult(success: true);
      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, isNull);
    });

    test('savedOffline can be true', () {
      const result = ClinicVisitSaveResult(success: true, savedOffline: true);
      expect(result.savedOffline, isTrue);
    });

    test('failure carries an errorMessage', () {
      const result = ClinicVisitSaveResult(
        success: false,
        errorMessage: 'Network error',
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, 'Network error');
    });
  });

  // ---------------------------------------------------------------------------
  // save() — non-UUID student id is refused up front (poison-op guard)
  // ---------------------------------------------------------------------------
  group('ClinicVisitSaveService.save — UUID student-id guard', () {
    test('a non-UUID student id fails fast: no POST, nothing enqueued',
        () async {
      // The backend @IsUUID() rejects a free-text student id online with a
      // 400 AND on every offline sync replay — the op would be retried until
      // silent eviction, losing the medical record. save() must refuse it
      // before anything is sent or queued.
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: false);

      final result = await service.save(
        studentId: 'ADM-042', // admission number typed as free text
        complaint: 'Headache',
      );

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, contains('Select a student'));
      expect(api.calls, isEmpty);
      expect(
        queue.calls,
        isEmpty,
        reason: 'a non-UUID student_id must never become an offline op',
      );
    });

    test('a valid UUID student id passes the guard', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        studentId: kStudentUuid,
        complaint: 'Headache',
      );

      expect(result.success, isTrue);
      expect(api.calls, hasLength(1));
    });
  });

  // ---------------------------------------------------------------------------
  // save() — online success
  // ---------------------------------------------------------------------------
  group('ClinicVisitSaveService.save — online success path', () {
    test('POSTs to /clinic-visits with snake_case body', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        studentId: kStudentUuid,
        complaint: 'Headache',
        diagnosis: 'Migraine',
        treatment: 'Paracetamol',
        temperature: 37.2,
        notes: 'Rested 20 min',
        returnToClass: true,
        status: 'admitted',
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, isNull);

      expect(api.calls, hasLength(1));
      expect(api.calls.single.path, '/clinic-visits');
      final body = api.calls.single.body;
      // R8-15: the online POST carries a client id so a lost-response retry
      // dedupes on the backend instead of double-inserting a medical record.
      expect(body['id'], isNotNull);
      expect(body['id'], isNotEmpty);
      expect(body['student_id'], kStudentUuid);
      expect(body['complaint'], 'Headache');
      expect(body['diagnosis'], 'Migraine');
      expect(body['treatment'], 'Paracetamol');
      expect(body['temperature'], 37.2);
      expect(body['notes'], 'Rested 20 min');
      expect(body['return_to_class'], true);
      expect(body['status'], 'admitted');
      // tenant_id + attended_by are server-derived — never sent.
      expect(body.containsKey('tenant_id'), isFalse);
      expect(body.containsKey('attended_by'), isFalse);
      expect(queue.calls, isEmpty);
    });

    test('omits empty optional fields from the body', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.save(
        studentId: kStudentUuid,
        complaint: 'Fever',
        diagnosis: '',
        treatment: '',
      );

      final body = api.calls.single.body;
      expect(body['student_id'], kStudentUuid);
      expect(body['complaint'], 'Fever');
      expect(body.containsKey('diagnosis'), isFalse);
      expect(body.containsKey('treatment'), isFalse);
      expect(body.containsKey('temperature'), isFalse);
    });
  });

  // ---------------------------------------------------------------------------
  // save() — offline path
  // ---------------------------------------------------------------------------
  group('ClinicVisitSaveService.save — offline path', () {
    test('queues ONE clinic_visits op with the right keys', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: false);

      final result = await service.save(
        studentId: kStudentUuid,
        complaint: 'Headache',
        diagnosis: 'Migraine',
        treatment: 'Paracetamol',
        temperature: 37.2,
        returnToClass: false,
        status: 'observation',
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, isEmpty);
      expect(queue.calls, hasLength(1));

      final op = queue.calls.single;
      expect(op.table, 'clinic_visits');
      expect(op.tenantId, 'tenant-1');
      expect(op.userId, 'nurse-a');
      expect(op.type, SyncOperationType.create);
      // data must match SyncPushClinicVisitDto exactly (snake_case).
      expect(op.data['id'], isNotNull);
      expect(op.entityId, op.data['id']);
      expect(op.data['student_id'], kStudentUuid);
      expect(op.data['complaint'], 'Headache');
      expect(op.data['diagnosis'], 'Migraine');
      expect(op.data['treatment'], 'Paracetamol');
      expect(op.data['temperature'], 37.2);
      expect(op.data['return_to_class'], false);
      expect(op.data['status'], 'observation');
      // tenant_id + attended_by are server-derived — never in the op data.
      expect(op.data.containsKey('tenant_id'), isFalse);
      expect(op.data.containsKey('attended_by'), isFalse);
    });

    test('a missing owner fails closed without an unowned queue row', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(
        api: api,
        queue: queue,
        isOnline: false,
        tenantId: null,
      );

      final result =
          await service.save(studentId: kStudentUuid, complaint: 'Cough');

      expect(result.success, isFalse);
      expect(queue.calls, isEmpty);
    });
  });

  // ---------------------------------------------------------------------------
  // save() — connectivity drop → offline fallback (ONLY a true network error)
  // ---------------------------------------------------------------------------
  group('ClinicVisitSaveService.save — connectivity drop → offline fallback',
      () {
    test('[R101 time regression] preserves the pre-request clinic occurrence',
        () async {
      var clock = DateTime(2026, 8, 14, 23, 59, 58);
      final api = _ApiPostRecorder();
      api.throwOnCall = _connectionError();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        studentId: kStudentUuid,
        complaint: 'Boundary headache',
        now: () {
          final sampled = clock;
          clock = DateTime(2026, 8, 15, 0, 0, 12);
          return sampled;
        },
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, hasLength(1));
      expect(api.calls.single.body['visit_date'], '2026-08-14');
      expect(api.calls.single.body['visit_time'], '23:59:58');
      expect(queue.calls, hasLength(1));
      expect(queue.calls.single.data['visit_date'], '2026-08-14');
      expect(queue.calls.single.data['visit_time'], '23:59:58');
      expect(queue.calls.single.data['complaint'], 'Boundary headache');
    });

    test('[R101 dispose regression] fallback never re-reads disposed identity',
        () async {
      var disposed = false;
      var tenantReads = 0;
      var userReads = 0;
      final queue = _RecordingQueue();
      final service = ClinicVisitSaveService.withDeps(
        apiPost: (_, __) async {
          disposed = true;
          throw _connectionError();
        },
        isOnline: () => true,
        enqueueSync: queue.enqueue,
        tenantIdProvider: () {
          tenantReads++;
          if (disposed) throw StateError('disposed tenant read');
          return 'tenant-before-dispose';
        },
        userIdProvider: () {
          userReads++;
          if (disposed) throw StateError('disposed user read');
          return 'nurse-before-dispose';
        },
      );

      final result = await service.save(
        studentId: kStudentUuid,
        complaint: 'Tagged complaint',
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(tenantReads, 1);
      expect(userReads, 1);
      expect(queue.calls, hasLength(1));
      expect(queue.calls.single.tenantId, 'tenant-before-dispose');
      expect(queue.calls.single.userId, 'nurse-before-dispose');
      expect(queue.calls.single.data['complaint'], 'Tagged complaint');
    });

    test('falls back to queue when the API call is a connectivity error',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result =
          await service.save(studentId: kStudentUuid, complaint: 'Headache');

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, hasLength(1));
      expect(queue.calls, hasLength(1));
      expect(queue.calls.single.table, 'clinic_visits');
      expect(queue.calls.single.data['complaint'], 'Headache');
    });

    test('R8-15: re-queued op reuses the SAME id as the failed online POST',
        () async {
      // A server-COMMITTED but response-LOST write (a connectivity timeout)
      // must dedupe on replay: the online body id and the offline op id MUST be
      // identical, otherwise the /sync/record replay inserts a SECOND clinic
      // visit for one real visit.
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.save(studentId: kStudentUuid, complaint: 'Headache');

      final postedId = api.calls.single.body['id'];
      final queuedId = queue.calls.single.data['id'];
      expect(postedId, isNotNull);
      expect(queuedId, isNotNull);
      expect(
        queuedId,
        postedId,
        reason: 'a committed-but-lost POST must replay under the same id',
      );
      expect(queue.calls.single.entityId, postedId);
    });

    test('returns failure when both the connectivity drop and the queue fail',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue()..throwOnEnqueue = Exception('disk full');
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result =
          await service.save(studentId: kStudentUuid, complaint: 'Headache');

      expect(result.success, isFalse);
      // A non-StateError enqueue failure surfaces the original online error.
      expect(result.errorMessage, contains('no network'));
    });

    test('surfaces the queue-full guidance instead of the connectivity error',
        () async {
      // FLT-7: the queue-full StateError carries the only actionable
      // guidance — it must win over the swallowed connectivity error.
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue()..throwOnEnqueue = _queueFullError;
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result =
          await service.save(studentId: kStudentUuid, complaint: 'Headache');

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        contains('Reconnect to sync before saving more'),
      );
      expect(result.errorMessage, isNot(contains('no network')));
    });
  });

  // ---------------------------------------------------------------------------
  // save() — server rejection (4xx/5xx) → surface a REAL error, never queue.
  // R9-22: the old code unconditionally fell back to offline on ANY error, so a
  // backend 400 (e.g. the validation pipe rejecting the id, or temperature out
  // of @Min/@Max) showed "Saved offline" while the row was REJECTED — a poison
  // op that 400s forever and silently loses clinic data. A server HTTP response
  // must surface as a real failure so the nurse can correct the form.
  // ---------------------------------------------------------------------------
  group('ClinicVisitSaveService.save — server rejection surfaces, never queues',
      () {
    test('a 400 badResponse surfaces a failure and does NOT enqueue', () async {
      final api = _ApiPostRecorder()..throwOnCall = _badResponse(400);
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result =
          await service.save(studentId: kStudentUuid, complaint: 'Headache');

      expect(
        result.success,
        isFalse,
        reason: 'a rejected visit must not report success',
      );
      expect(
        result.savedOffline,
        isFalse,
        reason: 'a 400 is NOT "saved offline" — it was rejected',
      );
      expect(result.errorMessage, isNotNull);
      expect(
        queue.calls,
        isEmpty,
        reason: 'a 400 must never become a poison op in the sync queue',
      );
    });

    test('a 422 badResponse also surfaces and does NOT enqueue', () async {
      final api = _ApiPostRecorder()..throwOnCall = _badResponse(422);
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result =
          await service.save(studentId: kStudentUuid, complaint: 'x');

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(queue.calls, isEmpty);
    });

    test('a non-Dio error also surfaces and does NOT enqueue', () async {
      final api = _ApiPostRecorder()..throwOnCall = StateError('boom');
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result =
          await service.save(studentId: kStudentUuid, complaint: 'x');

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(queue.calls, isEmpty);
    });
  });
}
