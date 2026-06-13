import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_save_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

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
}) {
  return ClinicVisitSaveService.withDeps(
    apiPost: api.call,
    isOnline: () => isOnline,
    enqueueSync: queue.enqueue,
    tenantIdProvider: () => tenantId,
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
  // save() — online success
  // ---------------------------------------------------------------------------
  group('ClinicVisitSaveService.save — online success path', () {
    test('POSTs to /clinic-visits with snake_case body', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        studentId: 'stu-1',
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
      expect(body['student_id'], 'stu-1');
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
        studentId: 'stu-1',
        complaint: 'Fever',
        diagnosis: '',
        treatment: '',
      );

      final body = api.calls.single.body;
      expect(body['student_id'], 'stu-1');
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
        studentId: 'stu-1',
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
      expect(op.type, SyncOperationType.create);
      // data must match SyncPushClinicVisitDto exactly (snake_case).
      expect(op.data['id'], isNotNull);
      expect(op.entityId, op.data['id']);
      expect(op.data['student_id'], 'stu-1');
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

    test('uses empty string when tenant id is null', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(
        api: api,
        queue: queue,
        isOnline: false,
        tenantId: null,
      );

      await service.save(studentId: 'stu-1', complaint: 'Cough');

      expect(queue.calls.single.tenantId, '');
    });
  });

  // ---------------------------------------------------------------------------
  // save() — online failure → offline fallback
  // ---------------------------------------------------------------------------
  group('ClinicVisitSaveService.save — online failure → offline fallback', () {
    test('falls back to queue when the API call rejects', () async {
      final api = _ApiPostRecorder()..throwOnCall = StateError('5xx');
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result =
          await service.save(studentId: 'stu-1', complaint: 'Headache');

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, hasLength(1));
      expect(queue.calls, hasLength(1));
      expect(queue.calls.single.table, 'clinic_visits');
      expect(queue.calls.single.data['complaint'], 'Headache');
    });

    test('R8-15: re-queued op reuses the SAME id as the failed online POST',
        () async {
      // A server-COMMITTED but response-LOST write must dedupe on replay: the
      // online body id and the offline op id MUST be identical, otherwise the
      // /sync/record replay inserts a SECOND clinic visit for one real visit.
      final api = _ApiPostRecorder()..throwOnCall = StateError('connreset');
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.save(studentId: 'stu-1', complaint: 'Headache');

      final postedId = api.calls.single.body['id'];
      final queuedId = queue.calls.single.data['id'];
      expect(postedId, isNotNull);
      expect(queuedId, isNotNull);
      expect(queuedId, postedId,
          reason: 'a committed-but-lost POST must replay under the same id');
      expect(queue.calls.single.entityId, postedId);
    });

    test('returns failure when both API and queue fail', () async {
      final api = _ApiPostRecorder()..throwOnCall = StateError('5xx');
      final queue = _RecordingQueue()..throwOnEnqueue = Exception('disk full');
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result =
          await service.save(studentId: 'stu-1', complaint: 'Headache');

      expect(result.success, isFalse);
      // A non-StateError enqueue failure surfaces the original online error.
      expect(result.errorMessage, contains('5xx'));
    });

    test('surfaces the queue-full guidance instead of the online error',
        () async {
      // FLT-7: the queue-full StateError carries the only actionable
      // guidance — it must win over the swallowed online '5xx'.
      final api = _ApiPostRecorder()..throwOnCall = StateError('5xx');
      final queue = _RecordingQueue()..throwOnEnqueue = _queueFullError;
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result =
          await service.save(studentId: 'stu-1', complaint: 'Headache');

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        contains('Reconnect to sync before saving more'),
      );
      expect(result.errorMessage, isNot(contains('5xx')));
    });
  });
}
