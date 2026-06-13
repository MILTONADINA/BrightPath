import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/security/screens/round_save_service.dart';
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

RoundSaveService _buildService({
  required _ApiPostRecorder api,
  required _RecordingQueue queue,
  required bool isOnline,
  String? tenantId = 'tenant-1',
}) {
  return RoundSaveService.withDeps(
    apiPost: api.call,
    isOnline: () => isOnline,
    enqueueSync: queue.enqueue,
    tenantIdProvider: () => tenantId,
  );
}

void main() {
  // ---------------------------------------------------------------------------
  // RoundSaveResult — pure model tests
  // ---------------------------------------------------------------------------
  group('RoundSaveResult', () {
    test('success defaults to not offline', () {
      const result = RoundSaveResult(success: true);
      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, isNull);
    });

    test('savedOffline can be true', () {
      const result = RoundSaveResult(success: true, savedOffline: true);
      expect(result.savedOffline, isTrue);
    });

    test('failure carries an errorMessage', () {
      const result = RoundSaveResult(
        success: false,
        errorMessage: 'Network error',
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, 'Network error');
    });
  });

  // ---------------------------------------------------------------------------
  // saveRound() — online success
  // ---------------------------------------------------------------------------
  group('RoundSaveService.saveRound — online success path', () {
    test('POSTs to /security-ops/rounds with the body', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.saveRound(
        checkpoint: 'Main Gate',
        status: 'clear',
        notes: 'All quiet',
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, isNull);

      expect(api.calls, hasLength(1));
      expect(api.calls.single.path, '/security-ops/rounds');
      final body = api.calls.single.body;
      // R8-16: the online POST carries a client id (CreateSecurityRoundDto.id)
      // so a lost-response retry dedupes instead of duplicating the round.
      expect(body['id'], isNotNull);
      expect(body['id'], isNotEmpty);
      expect(body['checkpoint'], 'Main Gate');
      expect(body['status'], 'clear');
      expect(body['notes'], 'All quiet');
      // tenant_id + officer_id are server-derived — never sent.
      expect(body.containsKey('tenant_id'), isFalse);
      expect(body.containsKey('officer_id'), isFalse);
      expect(queue.calls, isEmpty);
    });

    test('omits empty notes from the body', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.saveRound(
        checkpoint: 'Reception',
        status: 'clear',
        notes: '',
      );

      final body = api.calls.single.body;
      expect(body['checkpoint'], 'Reception');
      expect(body.containsKey('notes'), isFalse);
    });
  });

  // ---------------------------------------------------------------------------
  // saveRound() — offline path
  // ---------------------------------------------------------------------------
  group('RoundSaveService.saveRound — offline path', () {
    test('queues ONE security_rounds op with the right keys', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: false);

      final result = await service.saveRound(
        checkpoint: 'Perimeter Fence',
        status: 'issue',
        notes: 'Broken latch',
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, isEmpty);
      expect(queue.calls, hasLength(1));

      final op = queue.calls.single;
      expect(op.table, 'security_rounds');
      expect(op.tenantId, 'tenant-1');
      expect(op.type, SyncOperationType.create);
      // data must match SyncPushSecurityRoundDto exactly (snake_case).
      expect(op.data['id'], isNotNull);
      expect(op.entityId, op.data['id']);
      expect(op.data['checkpoint'], 'Perimeter Fence');
      expect(op.data['status'], 'issue');
      expect(op.data['notes'], 'Broken latch');
      // tenant_id + officer_id are server-derived — never in the op data.
      expect(op.data.containsKey('tenant_id'), isFalse);
      expect(op.data.containsKey('officer_id'), isFalse);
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

      await service.saveRound(checkpoint: 'Main Gate', status: 'clear');

      expect(queue.calls.single.tenantId, '');
    });
  });

  // ---------------------------------------------------------------------------
  // saveRound() — online failure → offline fallback
  // ---------------------------------------------------------------------------
  group('RoundSaveService.saveRound — online failure → offline fallback', () {
    test('falls back to queue when the API call rejects', () async {
      final api = _ApiPostRecorder()..throwOnCall = StateError('5xx');
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.saveRound(
        checkpoint: 'Main Gate',
        status: 'clear',
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, hasLength(1));
      expect(queue.calls, hasLength(1));
      expect(queue.calls.single.table, 'security_rounds');
      expect(queue.calls.single.data['checkpoint'], 'Main Gate');
    });

    test('R8-16: re-queued op reuses the SAME id as the failed online POST',
        () async {
      // The offline-replay path is idempotent on the client UUID, but only if
      // the online POST and the re-queued op share that id. A committed-but-lost
      // online write must replay under the SAME id, never a fresh _uuid.v4().
      final api = _ApiPostRecorder()..throwOnCall = StateError('timeout');
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.saveRound(checkpoint: 'Main Gate', status: 'clear');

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

      final result = await service.saveRound(
        checkpoint: 'Main Gate',
        status: 'clear',
      );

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

      final result = await service.saveRound(
        checkpoint: 'Main Gate',
        status: 'clear',
      );

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        contains('Reconnect to sync before saving more'),
      );
      expect(result.errorMessage, isNot(contains('5xx')));
    });
  });
}
