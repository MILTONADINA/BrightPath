// FR-012 (BP-SECURITY-ROUND-001): offline round observations replay as the
// allowlisted typed operation `security_round_observation.record` with a
// stable client id / intent_id. Duplicates reconcile as success; the typed
// refusals ROUND_NOT_ASSIGNED and SYNC.ROUND_TIME_AHEAD are terminal; network
// failures keep the record; nothing is ever sent as arbitrary HTTP.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_owner_scope.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/security/data/observation_operation.dart';
import 'package:brightpath/features/security/data/observation_replay.dart';
import 'package:brightpath/features/security/data/round_observation_api.dart';
import 'package:brightpath/features/security/screens/observation_save_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

const _roundId = '11111111-1111-4111-8111-111111111111';
final _owner = SyncOwnerScope.require(tenantId: 'tenant-1', userId: 'user-1');

SyncOperation _op({String id = '22222222-2222-4222-8222-222222222222'}) =>
    SecurityObservationOperation.build(
      owner: _owner,
      roundId: _roundId,
      observationId: id,
      checkpoint: 'Gate A',
      capturedAt: DateTime.utc(2026, 11, 12, 6, 30),
      locationPresent: false,
      status: 'clear',
    );

DioException _refusal(int status, String code) {
  final options = RequestOptions(path: '/x');
  return DioException(
    requestOptions: options,
    type: DioExceptionType.badResponse,
    response: Response(
      requestOptions: options,
      statusCode: status,
      data: {'code': code, 'message': 'refused', 'details': null},
    ),
  );
}

class _FakeApi extends ApiClient {
  _FakeApi() : super(storage: FakeSecureStorage());

  final posts = <({String path, dynamic data})>[];
  Object? failWith;
  Map<String, dynamic> body = {'outcome': 'recorded'};

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add((path: path, data: data));
    if (failWith != null) throw failWith!;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
      data: body as T,
    );
  }
}

void main() {
  group('FR-012 typed operation record', () {
    test('carries the stable intent id and only allowlisted fields', () {
      final op = _op();
      expect(op.table, SecurityObservationOperation.table);
      expect(op.entityId, op.data['id']);
      expect(op.data['operation'], 'security_round_observation.record');
      final decoded = SecurityObservationOperation.decode(op);
      expect(decoded.roundId, _roundId);
      expect(decoded.body.keys.toSet(), SecurityObservationOperation.bodyKeys);
      expect(decoded.body.containsKey('round_id'), isFalse);
    });

    test('a foreign or tampered record is refused, never forwarded', () {
      final tampered = _op().copyWith(
        data: {..._op().data, 'officer_id': 'someone-else'},
      );
      expect(
        () => SecurityObservationOperation.decode(tampered),
        throwsFormatException,
      );
      final foreign = _op().copyWith(table: 'security_rounds');
      expect(
        () => SecurityObservationOperation.decode(foreign),
        throwsFormatException,
      );
    });
  });

  group('FR-012 replay', () {
    test('posts to the typed observation endpoint with the same id', () async {
      final api = _FakeApi();
      await buildObservationReplay(RoundObservationApi(api))(_op());
      expect(
        api.posts.single.path,
        '/security-ops/rounds/$_roundId/observations',
      );
      expect(api.posts.single.data['id'], _op().entityId);
      expect(api.posts.single.path.startsWith('/sync/record'), isFalse);
    });

    test(
      'a duplicate reconciles as success (body outcome and error code)',
      () async {
        final api = _FakeApi()..body = {'outcome': 'duplicate_reconciled'};
        await buildObservationReplay(RoundObservationApi(api))(_op());
        api.failWith = _refusal(409, 'OBSERVATION_DUPLICATE_RECONCILED');
        await buildObservationReplay(RoundObservationApi(api))(_op());
      },
    );

    test(
      'ROUND_NOT_ASSIGNED and SYNC.ROUND_TIME_AHEAD are typed failures',
      () async {
        for (final (status, code, outcome) in [
          (
            403,
            'SECURITY.ROUND.NOT_ASSIGNED',
            ObservationSyncOutcome.roundNotAssigned,
          ),
          (403, 'ROUND_NOT_ASSIGNED', ObservationSyncOutcome.roundNotAssigned),
          (400, 'SYNC.ROUND_TIME_AHEAD', ObservationSyncOutcome.timeAhead),
        ]) {
          final api = _FakeApi()..failWith = _refusal(status, code);
          await expectLater(
            buildObservationReplay(RoundObservationApi(api))(_op()),
            throwsA(
              isA<ObservationReplayRejected>().having(
                (e) => e.outcome,
                'outcome',
                outcome,
              ),
            ),
          );
        }
      },
    );

    test(
      'a connectivity failure is rethrown so the record stays queued',
      () async {
        final api = _FakeApi()
          ..failWith = DioException(
            requestOptions: RequestOptions(path: '/x'),
            type: DioExceptionType.connectionError,
          );
        await expectLater(
          buildObservationReplay(RoundObservationApi(api))(_op()),
          throwsA(isA<DioException>()),
        );
      },
    );
  });

  group('FR-012 save service', () {
    late List<SyncOperation> queued;
    late List<String> completed;

    ObservationSaveService service({required bool online, Object? fail}) {
      queued = [];
      completed = [];
      return ObservationSaveService.withDeps(
        // These cases cover the kept record: an observation is not in the
        // native catalogue, so production sends it unkept (feature 27 FR-005).
        keeps: (_) => true,
        send: (op) async {
          if (fail != null) throw fail;
          return ObservationSyncOutcome.recorded;
        },
        isOnline: () => online,
        enqueue: (op) async => queued.add(op),
        complete: (id) async => completed.add(id),
        tenantId: () => 'tenant-1',
        userId: () => 'user-1',
      );
    }

    test(
      'offline: enqueues the typed record and reports saved offline',
      () async {
        final result = await service(online: false).record(
          roundId: _roundId,
          checkpoint: 'Gate A',
          status: 'clear',
          locationPresent: false,
          requiredCheckpoints: const ['Gate A'],
        );
        expect(result.savedOffline, isTrue);
        expect(queued.single.table, SecurityObservationOperation.table);
        expect(completed, isEmpty);
      },
    );

    test('online typed refusal removes the record and says why', () async {
      final result = await service(
        online: true,
        fail: _refusal(403, 'SECURITY.ROUND.NOT_ASSIGNED'),
      ).record(
        roundId: _roundId,
        checkpoint: 'Gate A',
        status: 'clear',
        locationPresent: false,
      );
      expect(result.success, isFalse);
      expect(result.outcome, ObservationSyncOutcome.roundNotAssigned);
      expect(completed.single, queued.single.id);
    });

    test(
      'a checkpoint outside the round is refused before any write',
      () async {
        final result = await service(online: true).record(
          roundId: _roundId,
          checkpoint: 'Library',
          status: 'clear',
          locationPresent: false,
          requiredCheckpoints: const ['Gate A'],
        );
        expect(result.success, isFalse);
        expect(queued, isEmpty);
      },
    );
  });
}
