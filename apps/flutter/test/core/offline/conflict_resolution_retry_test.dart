// [BP-OFFLINE-CONFLICT-001] FR-020: a refused row of a pure-append kind may be
// tried again as the same request. The kinds are a closed list; every other
// kind keeps the keep-mine rule.

import 'dart:async';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/offline/offline_record_schema.dart';
import 'package:brightpath/core/offline/sync_attendance_commit.dart';
import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_conflict_ops.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/security/data/observation_operation.dart';
import 'package:brightpath/features/security/data/observation_replay.dart';
import 'package:brightpath/features/security/data/round_observation_api.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart'
    show RecordingApiClient, kTestEnabledLegacyReplays, makeQueue;

const _me = 'officer-1';
const _tenant = 'tenant-1';
const _round = '11111111-1111-4111-8111-111111111111';
const _observation = '22222222-2222-4222-8222-222222222222';

/// The observation route: create-only by observation id
/// (security-round-observations.service.ts), behind the request-key rule of
/// idempotency.interceptor.ts. A refused request keeps its key claimed unless
/// the refusal proves no effect ([releasesRefusedKeys]; today it does not).
class _ObservationServer extends RecordingApiClient {
  _ObservationServer({required this.releasesRefusedKeys});

  final bool releasesRefusedKeys;
  final _interceptor = AuthInterceptor(
    FakeSecureStorage()..seed('access_token', 'token'),
    Dio(),
  );

  bool assigned = false;
  final Map<String, Object?> stored = {};
  final List<String?> keys = [];
  final Set<String> _claimed = {};

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add('POST $path');
    // The header exactly as the real interceptor puts it on the wire.
    final options = RequestOptions(path: path);
    final handler = _Handler();
    _interceptor.onRequest(options, handler);
    await handler.sent.future;
    final key = options.headers['Idempotency-Key'] as String?;
    keys.add(key);
    if (_claimed.contains(key)) {
      throw _refusal(path, 409, 'IDEMPOTENCY_OUTCOME_INDETERMINATE');
    }
    if (!assigned) {
      if (!releasesRefusedKeys) _claimed.add(key!);
      throw _refusal(path, 403, 'SECURITY.ROUND.NOT_ASSIGNED');
    }
    final id = (data as Map)['id'] as String;
    final outcome =
        stored.containsKey(id) ? 'duplicate_reconciled' : 'recorded';
    stored.putIfAbsent(id, () => data);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
      data: <String, dynamic>{'outcome': outcome} as T,
    );
  }

  static DioException _refusal(String path, int status, String code) {
    final options = RequestOptions(path: path);
    return DioException(
      requestOptions: options,
      type: DioExceptionType.badResponse,
      response: Response<Object?>(
        requestOptions: options,
        statusCode: status,
        data: {'code': code, 'message': 'refused', 'details': null},
      ),
    );
  }
}

class _Handler extends RequestInterceptorHandler {
  final sent = Completer<void>();

  @override
  void next(RequestOptions requestOptions) {
    if (!sent.isCompleted) sent.complete();
  }
}

SyncOperation _op(
  String table,
  Map<String, dynamic> data, {
  SyncStatus status = SyncStatus.pending,
}) =>
    SyncOperation(
      id: 'op-1',
      type: SyncOperationType.create,
      table: table,
      entityId: _observation,
      data: data,
      tenantId: _tenant,
      userId: _me,
      status: status,
    );

SyncOperation _observationOp({
  SyncStatus status = SyncStatus.pending,
  Map<String, dynamic> extra = const {},
}) =>
    _op(
      SecurityObservationOperation.table,
      {
        'operation': SecurityObservationOperation.kind,
        'round_id': _round,
        'id': _observation,
        'checkpoint': 'Gate A',
        'captured_at': '2026-11-12T06:30:00.000Z',
        'location_present': false,
        'status': 'clear',
        ...extra,
      },
      status: status,
    );

SyncService _service(RecordingApiClient api, SyncQueueManager queue) =>
    SyncService(
      enabledLegacyOperations: kTestEnabledLegacyReplays,
      api: api,
      queue: queue,
      observationReplay: buildObservationReplay(
        RoundObservationApi(api),
      ),
    );

Future<bool> _tryAgain(SyncQueueManager queue, {String user = _me}) =>
    queue.tryAgainById('op-1', userId: user, tenantId: _tenant);

/// An observation the server refused because the round was not assigned.
Future<SyncQueueManager> _refused(_ObservationServer server) async {
  final queue = await makeQueue([_observationOp()]);
  await _service(server, queue).processQueue();
  expect(queue.all.single.status, SyncStatus.conflicted);
  return queue;
}

void main() {
  test('the list of pure-append kinds is closed', () {
    expect(offlinePureAppendTables, {'security_round_observations'});
    expect(() => offlinePureAppendTables.add('grades'), throwsUnsupportedError);
  });

  test('an exempt kind is tried again with the same key and recorded once',
      () async {
    final server = _ObservationServer(releasesRefusedKeys: true);
    final queue = await _refused(server);
    final sentData = Map<String, dynamic>.of(queue.all.single.data);
    server.assigned = true;

    expect(await _tryAgain(queue), isTrue);
    expect(queue.pending.single.data, sentData);
    expect(await _tryAgain(queue), isFalse);
    await _service(server, queue).processQueue(force: true);
    await _service(server, queue).processQueue(force: true);

    expect(server.keys, ['op-1', 'op-1']);
    expect(server.stored.keys, [_observation]);
    expect(queue.all, isEmpty);
  });

  test(
      "today's server keeps a refused key claimed: the row is held as not "
      'confirmed, kept, and never re-sent by itself', () async {
    final server = _ObservationServer(releasesRefusedKeys: false);
    final queue = await _refused(server);
    final sentData = Map<String, dynamic>.of(queue.all.single.data);
    server.assigned = true;

    expect(await _tryAgain(queue), isTrue);
    await _service(server, queue).processQueue(force: true);
    await queue.requeueFailed(userId: _me, tenantId: _tenant);
    await _service(server, queue).processQueue(force: true);

    expect(server.keys, ['op-1', 'op-1']);
    expect(server.stored, isEmpty);
    final row = queue.all.single;
    expect(row.data, sentData);
    final item = attentionList(queue.all, maxRetries: 5).single;
    expect(item.reason, AttentionReason.indeterminate);
    expect(item.nextAction, AttentionNextAction.waitForReconciliation);
  });

  test('keep mine is never offered for a pure-append kind', () async {
    final queue = await makeQueue([
      _observationOp(status: SyncStatus.conflicted),
    ]);
    await queue.markConflicted(
      'op-1',
      'refused',
      server: const ServerVersion(updatedAt: '2026-11-12T07:00:00.000Z'),
    );

    expect(
      await queue.requeueConflictById('op-1', userId: _me, tenantId: _tenant),
      isFalse,
    );
    expect(queue.all.single.data.containsKey('_base_updated_at'), isFalse);
  });

  final others = <String, SyncOperation>{
    'a grade': _op(
      'grades',
      {'id': _observation, 'operation': SecurityObservationOperation.kind},
      status: SyncStatus.conflicted,
    ),
    'a register': _op(
      'attendance_records',
      {'id': _observation},
      status: SyncStatus.conflicted,
    ),
    'a configured commit': attendanceConfiguredCommitOperation(
      sessionId: _round,
      intentId: _observation,
      baseRosterVersion: 1,
      policyVersionId: _round,
      marks: {'learner-1': 'present'},
      tenantId: _tenant,
      userId: _me,
    )..status = SyncStatus.conflicted,
  };
  for (final entry in others.entries) {
    test('${entry.key} with no server version stays held', () async {
      final server = _ObservationServer(releasesRefusedKeys: true);
      final queue = await makeQueue([entry.value]);
      final id = queue.all.single.id;

      expect(
        await queue.tryAgainById(id, userId: _me, tenantId: _tenant),
        isFalse,
      );
      expect(
        await queue.requeueConflictById(id, userId: _me, tenantId: _tenant),
        isFalse,
      );
      await _service(server, queue).processQueue(force: true);

      expect(server.calls, isEmpty);
      expect(queue.all.single.status, SyncStatus.conflicted);
    });
  }

  test('only the owner can try again, and only a plain row', () async {
    final foreign = await makeQueue([
      _observationOp(status: SyncStatus.conflicted),
    ]);
    expect(await _tryAgain(foreign, user: 'officer-2'), isFalse);

    for (final marker in [
      '_base_updated_at',
      '_version',
      '_client_intent',
      '_tombstone_token',
    ]) {
      final queue = await makeQueue([
        _observationOp(status: SyncStatus.conflicted, extra: {marker: 'x'}),
      ]);
      expect(await _tryAgain(queue), isFalse, reason: marker);
      expect(queue.all.single.status, SyncStatus.conflicted);
    }
  });
}
