import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/security/screens/round_save_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

/// A pure connectivity drop (no server response) — the ONLY error class that
/// legitimately falls back to the offline queue.
DioException _connectionError() => DioException(
      requestOptions: RequestOptions(path: '/security-ops/rounds'),
      type: DioExceptionType.connectionError,
      message: 'no network',
    );

/// A server HTTP rejection (e.g. the validation pipe's 400, or a 409 stale
/// write) — must SURFACE as a real failure, never become a silent "saved
/// offline" poison op that 400s forever and loses the patrol record.
DioException _badResponse(int status) => DioException(
      requestOptions: RequestOptions(path: '/security-ops/rounds'),
      type: DioExceptionType.badResponse,
      response: Response(
        statusCode: status,
        requestOptions: RequestOptions(path: '/security-ops/rounds'),
      ),
      message: 'checkpoint should not be empty',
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

  Future<void> complete(String operationId) async {
    calls.removeWhere((operation) => operation.id == operationId);
  }

  Future<void> commit(String operationId) async {
    final index = calls.indexWhere((operation) => operation.id == operationId);
    if (index >= 0) {
      calls[index] = calls[index].copyWith(status: SyncStatus.committed);
    }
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
  String? userId = 'guard-a',
}) {
  return RoundSaveService.withDeps(
    apiPost: api.call,
    isOnline: () => isOnline,
    enqueueSync: queue.enqueue,
    tenantIdProvider: () => tenantId,
    userIdProvider: () => userId,
    completeSync: queue.complete,
    commitSync: queue.commit,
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
      expect(body.containsKey('round_time'), isFalse);
      // tenant_id + officer_id are server-derived — never sent.
      expect(body.containsKey('tenant_id'), isFalse);
      expect(body.containsKey('officer_id'), isFalse);
      expect(queue.calls, hasLength(1));
      expect(queue.calls.single.status, SyncStatus.committed);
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
      expect(op.userId, 'guard-a');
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
          await service.saveRound(checkpoint: 'Main Gate', status: 'clear');

      expect(result.success, isFalse);
      expect(queue.calls, isEmpty);
    });
  });

  // ---------------------------------------------------------------------------
  // saveRound() — connectivity drop → offline fallback (ONLY a true net error)
  // ---------------------------------------------------------------------------
  group('RoundSaveService.saveRound — connectivity drop → offline fallback',
      () {
    test('[R101 time regression] preserves the pre-request patrol occurrence',
        () async {
      var clock = DateTime.parse('2026-08-14T20:59:58.000Z');
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.saveRound(
        checkpoint: 'Boundary checkpoint',
        status: 'issue',
        now: () {
          final sampled = clock;
          clock = DateTime.parse('2026-08-15T00:00:12.000Z');
          return sampled;
        },
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, hasLength(1));
      expect(api.calls.single.body.containsKey('round_time'), isFalse);
      expect(queue.calls, hasLength(1));
      expect(queue.calls.single.data['round_time'], '2026-08-14T20:59:58.000Z');
      expect(queue.calls.single.data['checkpoint'], 'Boundary checkpoint');
    });

    test('[R101 dispose regression] fallback never re-reads disposed identity',
        () async {
      var disposed = false;
      var tenantReads = 0;
      var userReads = 0;
      final queue = _RecordingQueue();
      final service = RoundSaveService.withDeps(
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
          return 'guard-before-dispose';
        },
      );

      final result = await service.saveRound(
        checkpoint: 'Tagged checkpoint',
        status: 'issue',
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(tenantReads, 1);
      expect(userReads, 1);
      expect(queue.calls, hasLength(1));
      expect(queue.calls.single.tenantId, 'tenant-before-dispose');
      expect(queue.calls.single.userId, 'guard-before-dispose');
      expect(queue.calls.single.data['checkpoint'], 'Tagged checkpoint');
    });

    test('falls back to queue when the API call is a connectivity error',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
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
      // online write (a connectivity timeout) must replay under the SAME id,
      // never a fresh _uuid.v4().
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.saveRound(checkpoint: 'Main Gate', status: 'clear');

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

    test('returns the durable-write failure before attempting the network',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue()..throwOnEnqueue = Exception('disk full');
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.saveRound(
        checkpoint: 'Main Gate',
        status: 'clear',
      );

      expect(result.success, isFalse);
      expect(result.errorMessage, contains('disk full'));
      expect(api.calls, isEmpty);
    });

    test('surfaces the queue-full guidance instead of the connectivity error',
        () async {
      // FLT-7: the queue-full StateError carries the only actionable
      // guidance — it must win over the swallowed connectivity error.
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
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
      expect(result.errorMessage, isNot(contains('no network')));
    });
  });

  // ---------------------------------------------------------------------------
  // saveRound() — server rejection (4xx/5xx) → surface a REAL error, never
  // queue. R9-22: the old code unconditionally fell back to offline on ANY
  // error, so a backend 400 (validation pipe rejecting the body) or a 409
  // stale-write showed "Saved offline" while the round was REJECTED — a poison
  // op that 400s forever and silently loses the patrol record. A server HTTP
  // response must surface as a real failure, never become a queued op.
  // ---------------------------------------------------------------------------
  group('RoundSaveService.saveRound — server rejection surfaces, never queues',
      () {
    test('a 400 badResponse surfaces a failure and does NOT enqueue', () async {
      final api = _ApiPostRecorder()..throwOnCall = _badResponse(400);
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.saveRound(
        checkpoint: 'Main Gate',
        status: 'clear',
      );

      expect(
        result.success,
        isFalse,
        reason: 'a rejected round must not report success',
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

    test('a 409 stale-write badResponse surfaces and does NOT enqueue',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = _badResponse(409);
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.saveRound(
        checkpoint: 'Main Gate',
        status: 'clear',
      );

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(queue.calls, isEmpty);
    });

    test('a non-Dio error also surfaces and does NOT enqueue', () async {
      final api = _ApiPostRecorder()..throwOnCall = StateError('boom');
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.saveRound(
        checkpoint: 'Main Gate',
        status: 'clear',
      );

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(queue.calls, isEmpty);
    });
  });
}
