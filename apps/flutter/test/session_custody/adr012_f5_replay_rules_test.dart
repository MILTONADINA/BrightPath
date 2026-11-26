// ADR-012 F5 — replay rules (NATIVE-NET-AC-002).
//
// Falsifier: "Fail on any replay outside the conditions." Section 5 requires a
// replay only when every condition of NATIVE_APP_ARCHITECTURE.md holds,
// including "the same session generation".
//
// Proved here against lib/: the replay guard (decideClientReplay) approves a
// replay only under an unchanged, fully known binding, and the real
// AuthInterceptor never re-sends a non-AFTER_REFRESH effect after a refresh.
//
// NOT_PROVEN: the session-generation condition. SyncReplayBinding carries no
// generation and AuthInterceptor._mayRefetch never reads the current one, so a
// same-principal re-login cannot be told apart from the original session.

import 'package:brightpath/core/api/replay_policy_guard.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/custody/custody_stack.dart';

const _binding = ReplayBinding(
  principal: 'teacher-a',
  scope: 'tenant-1/school-1',
  bodyDigest: 'digest-1',
  operation: 'attendance_records.upsert',
  intentId: 'intent-1',
  idempotencyKey: 'intent:intent-1',
  sessionGeneration: 'gen-A',
);

ReplayBinding _with({String? principal, String? scope, String? generation}) =>
    ReplayBinding(
      principal: principal ?? _binding.principal,
      scope: scope ?? _binding.scope,
      bodyDigest: _binding.bodyDigest,
      operation: _binding.operation,
      intentId: _binding.intentId,
      idempotencyKey: _binding.idempotencyKey,
      sessionGeneration: generation ?? _binding.sessionGeneration,
    );

ReplayVerdict _policy401(ReplayBinding? current, {ClientReplayPolicy? policy}) =>
    decideClientReplay(
      trigger: ClientReplayTrigger.http401,
      method: 'POST',
      policy: policy ?? ClientReplayPolicy.afterRefresh,
      original: _binding,
      current: current,
    );

const _sync = SyncReplayBinding(
  operationId: 'op-1',
  idempotencyKey: 'op-1',
  principal: 'teacher-a',
  tenant: 'tenant-1',
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'ADR-012 F5: decideClientReplay approves an effect replay only while the '
      'whole binding is known and unchanged; any change or gap refuses it', () {
    // Positive: an AFTER_REFRESH policy with an identical binding replays.
    expect(_policy401(_binding), ReplayVerdict.replay);

    // Negative: a changed principal, scope or session generation, a missing
    // current binding, a non-AFTER_REFRESH policy or a timeout trigger refuse.
    const refused = ReplayVerdict.reconcileBeforeRetry;
    expect(_policy401(_with(principal: 'teacher-b')), refused);
    expect(_policy401(_with(scope: 'tenant-2/school-1')), refused);
    expect(_policy401(_with(generation: 'gen-B')), refused);
    expect(_policy401(null), refused);
    expect(_policy401(_binding, policy: ClientReplayPolicy.never), refused);
    expect(
      _policy401(_binding, policy: ClientReplayPolicy.reconcileBeforeRetry),
      refused,
    );
    expect(
      decideClientReplay(
        trigger: ClientReplayTrigger.timeout,
        method: 'POST',
        policy: ClientReplayPolicy.afterRefresh,
        original: _binding,
        current: _binding,
      ),
      refused,
    );
    expect(
      decideClientReplay(trigger: ClientReplayTrigger.http401, method: 'POST'),
      refused,
    );
    // A binding with an unknown field never matches, even against itself.
    const unknown = ReplayBinding(principal: 'teacher-a');
    expect(unknown.sameAs(unknown), isFalse);

    // Sync scope: a changed principal, tenant or idempotency key refuses.
    for (final changed in const [
      SyncReplayBinding(
        operationId: 'op-1',
        idempotencyKey: 'op-1',
        principal: 'teacher-b',
        tenant: 'tenant-1',
      ),
      SyncReplayBinding(
        operationId: 'op-1',
        idempotencyKey: 'op-1',
        principal: 'teacher-a',
        tenant: 'tenant-2',
      ),
      SyncReplayBinding(
        operationId: 'op-1',
        idempotencyKey: 'other',
        principal: 'teacher-a',
        tenant: 'tenant-1',
      ),
    ]) {
      expect(
        decideClientReplay(
          trigger: ClientReplayTrigger.http401,
          method: 'POST',
          syncOriginal: _sync,
          syncCurrent: changed,
        ),
        refused,
      );
    }
  });

  test(
      'ADR-012 F5: the real AuthInterceptor never re-sends a non-AFTER_REFRESH '
      'intent batch after a successful refresh, while a safe GET is re-fetched',
      () async {
    final stack = CustodyStack(provider: providerRotates);
    var batchCalls = 0;
    stack.backend.respond = (options) async {
      if (options.uri.path == '/students') {
        return options.headers['Authorization'] == 'Bearer access-2'
            ? jsonBody(200, {'ok': true})
            : jsonBody(401, {'code': 'AUTH.TOKEN.EXPIRED'});
      }
      batchCalls++;
      return batchCalls == 1
          ? jsonBody(401, {'code': 'AUTH.TOKEN.EXPIRED'})
          : batchReplying('COMMITTED')(options);
    };
    final intent = await stack.capture();
    await stack.dispatcher.drain();

    // Negative: the refresh succeeded, yet the effect was sent exactly once.
    expect(stack.provider.requests, hasLength(1));
    expect(stack.batchSends, 1);
    final retained = (await stack.intents()).single;
    expect(retained.intentId, intent.intentId);
    expect(retained.state, IntentState.queued);

    // Positive control: a safe read under the new token is re-fetched.
    final read = await stack.dio.get<Object?>('/students');
    expect(read.statusCode, 200);
    expect(stack.backend.to('/students'), hasLength(1));
  });

  test(
    'NOT_PROVEN ADR-012 F5: SyncReplayBinding has no session-generation field '
    'and AuthInterceptor._mayRefetch never reads the current generation, so a '
    'sync-scope replay after a same-principal re-login cannot be refused',
    () {
      // The bindings before and after a same-principal re-login are
      // indistinguishable today; ADR-012 section 5 requires this replay to be
      // refused. This assertion fails until a generation reaches the binding.
      expect(
        decideClientReplay(
          trigger: ClientReplayTrigger.http401,
          method: 'POST',
          syncOriginal: _sync,
          syncCurrent: _sync,
        ),
        ReplayVerdict.reconcileBeforeRetry,
      );
    },
    skip: 'ADR-012 F5 generation condition is absent from lib/: '
        'SyncReplayBinding (lib/core/api/replay_policy_guard.dart) has no '
        'generation field',
  );
}
