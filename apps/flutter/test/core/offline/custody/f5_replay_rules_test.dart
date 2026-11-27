// ADR-012 F5 — replay rules (NATIVE-NET-AC-002, feature 57 FR-011).
//
// The NATIVE-NET-AC-002 matrix, run through the real AuthInterceptor,
// NativeSessionAuthority, NativeSessionRefresh, DioIntentTransport,
// IntentDispatcher and Drift IntentStore. Only the provider/backend HTTP
// adapters, secure storage and the clock are fake. "Replay" means the same
// request is sent again automatically; an unsafe or indeterminate effect must
// never be resent — it is resolved by the authenticated status endpoint.

import 'package:brightpath/core/api/replay_policy_guard.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../intent/intent_test_support.dart';
import 'custody_stack.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'F5 NATIVE-NET-AC-002 refresh concurrency: two concurrent 401s cause one '
      'rotation and both safe reads re-fetch with the new token', () async {
    final stack = CustodyStack(provider: providerRotates);
    stack.backend.respond = (options) async =>
        options.headers['Authorization'] == 'Bearer access-2'
            ? jsonBody(200, {'ok': true})
            : jsonBody(401, {'code': 'AUTH.TOKEN.EXPIRED'});
    final results = await Future.wait([
      stack.dio.get<Object?>('/students'),
      stack.dio.get<Object?>('/classes'),
    ]);
    expect(results.map((r) => r.statusCode), everyElement(200));
    expect(stack.provider.requests, hasLength(1));
  });

  test(
      'F5 NATIVE-NET-AC-002 BP-OFFLINE-SEND-001 a non-AFTER_REFRESH effect (intent batch '
      'POST) is never re-sent after a successful refresh', () async {
    final stack = CustodyStack(provider: providerRotates);
    var calls = 0;
    stack.backend.respond = (options) async {
      calls++;
      return calls == 1
          ? jsonBody(401, {'code': 'AUTH.TOKEN.EXPIRED'})
          : batchReplying('COMMITTED')(options);
    };
    final intent = await stack.capture();
    await stack.dispatcher.drain();
    // Refresh succeeded, yet the POST was not replayed inside the interceptor.
    expect(stack.provider.requests, hasLength(1));
    expect(stack.batchSends, 1);
    final retained = (await stack.intents()).single;
    expect(retained.intentId, intent.intentId);
    expect(retained.state, IntentState.queued);
    expect(retained.attempts, 0);
    // The next drain sends the SAME intent under the new token.
    stack.now += 60000;
    await stack.dispatcher.drain();
    final sends = stack.backend.to('/sync/intents/batch').toList();
    expect(sends, hasLength(2));
    expect(sends.last.headers['Authorization'], 'Bearer access-2');
    expect((await stack.intents()).single.state, IntentState.committed);
  });

  test(
      'F5 NATIVE-NET-AC-002 an AFTER_REFRESH-tagged POST still fails closed '
      'today: no session generation can bind, so it is not replayed', () async {
    final stack = CustodyStack(provider: providerRotates);
    stack.backend.respond = (_) async => jsonBody(401, {'code': 'X'});
    DioException? failure;
    try {
      await stack.dio.post<Object?>(
        '/attendance',
        data: const {'a': 1},
        options: Options(
          extra: {
            replayPolicyExtraKey: ClientReplayPolicy.afterRefresh,
            replayBindingExtraKey: const ReplayBinding(
              principal: 'teacher-a',
              scope: 'tenant-1/school-1',
              bodyDigest: 'd',
              operation: 'attendance_records.upsert',
              intentId: 'i',
              idempotencyKey: 'intent:i',
              sessionGeneration: 'g1',
            ),
          },
        ),
      );
    } on DioException catch (error) {
      failure = error;
    }
    expect(failure?.response?.statusCode, 401);
    expect(stack.provider.requests, hasLength(1));
    expect(stack.backend.requests, hasLength(1));
  });

  test(
      'F5 NATIVE-NET-AC-002 cancellation: a cancelled batch is INDETERMINATE '
      'and resolved by status, never re-sent', () async {
    final stack = CustodyStack();
    stack.backend.respond = (options) async {
      if (options.uri.path.endsWith('/status')) {
        return jsonBody(200, {'status': 'COMMITTED'});
      }
      throw DioException(
        requestOptions: options,
        type: DioExceptionType.cancel,
      );
    };
    final intent = await stack.capture();
    await stack.dispatcher.drain();
    expect((await stack.intents()).single.state, IntentState.indeterminate);
    stack.now += 120000;
    await stack.dispatcher.drain();
    expect(stack.batchSends, 1);
    expect(
      stack.backend.to('/sync/intents/${intent.intentId}/status'),
      isNotEmpty,
    );
  });

  test(
      'F5 NATIVE-NET-AC-002 timeout: a receive timeout is INDETERMINATE and '
      'never re-sent while its status is unreadable', () async {
    final stack = CustodyStack();
    stack.backend.respond = (options) async => throw DioException(
          requestOptions: options,
          type: DioExceptionType.receiveTimeout,
        );
    await stack.capture();
    for (var i = 0; i < 5; i++) {
      await stack.dispatcher.drain();
      stack.now += 120000;
    }
    expect(stack.batchSends, 1);
    expect((await stack.intents()).single.state, IntentState.indeterminate);
  });

  test(
      'F5 NATIVE-NET-AC-002 partial response: an item missing from the reply '
      'is INDETERMINATE, not re-sent; the answered item commits', () async {
    final stack = CustodyStack();
    final first = await stack.capture(recordId: recordA);
    final second = await stack.capture(recordId: recordB);
    stack.backend.respond = (options) async {
      if (options.uri.path.endsWith('/status')) {
        return jsonBody(503, {'code': 'UNAVAILABLE'});
      }
      return jsonBody(200, [
        {'intent_id': first.intentId, 'status': 'COMMITTED'},
      ]);
    };
    await stack.dispatcher.drain();
    stack.now += 120000;
    await stack.dispatcher.drain();
    final byId = {for (final i in await stack.intents()) i.intentId: i};
    expect(byId[first.intentId]!.state, IntentState.committed);
    expect(byId[second.intentId]!.state, IntentState.indeterminate);
    expect(stack.batchSends, 1);
  });

  test(
      'F5 NATIVE-NET-AC-002 malformed error envelope: a non-list 200 or an '
      'HTML 502 is INDETERMINATE and never re-sent', () async {
    for (final reply in [
      jsonBody(200, {'unexpected': 'shape'}),
      ResponseBody.fromString('<html>bad gateway</html>', 502),
    ]) {
      final stack = CustodyStack();
      stack.backend.respond = (options) async {
        if (options.uri.path.endsWith('/status')) {
          return jsonBody(503, {'code': 'UNAVAILABLE'});
        }
        return reply;
      };
      await stack.capture();
      await stack.dispatcher.drain();
      stack.now += 120000;
      await stack.dispatcher.drain();
      expect(stack.batchSends, 1);
      expect((await stack.intents()).single.state, IntentState.indeterminate);
    }
  });

  test(
      'F5 NATIVE-NET-AC-002 generation change: a sync-scope replay after a '
      'same-principal re-login (new session generation) is refused, while a '
      'refresh that keeps the generation still replays', () {
    // The sync replay binding compares operation id, idempotency key,
    // principal, tenant and session generation. A re-login of the same
    // principal and tenant mints a new generation, so a 401 re-fetch is
    // refused (ADR-012 section 5: same-generation only).
    const beforeRelogin = SyncReplayBinding(
      operationId: 'op-1',
      idempotencyKey: 'op-1',
      principal: 'teacher-a',
      tenant: 'tenant-1',
      sessionGeneration: 'g1',
    );
    const afterRelogin = SyncReplayBinding(
      operationId: 'op-1',
      idempotencyKey: 'op-1',
      principal: 'teacher-a',
      tenant: 'tenant-1',
      sessionGeneration: 'g2',
    );
    expect(
      decideClientReplay(
        trigger: ClientReplayTrigger.http401,
        method: 'POST',
        syncOriginal: beforeRelogin,
        syncCurrent: afterRelogin,
      ),
      ReplayVerdict.reconcileBeforeRetry,
    );
    expect(
      decideClientReplay(
        trigger: ClientReplayTrigger.http401,
        method: 'POST',
        syncOriginal: beforeRelogin,
        syncCurrent: beforeRelogin,
      ),
      ReplayVerdict.replay,
    );
    // The generated-policy path still fails closed: no generated operation
    // wrapper exists yet, so no current ReplayBinding is ever supplied.
    expect(
      decideClientReplay(
        trigger: ClientReplayTrigger.http401,
        method: 'POST',
        policy: ClientReplayPolicy.afterRefresh,
        original: const ReplayBinding(sessionGeneration: 'g1'),
      ),
      ReplayVerdict.reconcileBeforeRetry,
    );
  });
}
