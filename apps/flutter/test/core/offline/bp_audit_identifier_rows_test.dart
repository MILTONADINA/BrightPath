// Credited client proofs for BP-AUDIT-ATOMICITY-001 and
// BP-IDENTIFIER-CONTRACT-001 (feature 26). One title per row. The device never
// owns audit commits: it must keep the intent and never invent or rotate
// identifiers when the server answers with a typed unavailable outcome.
import 'package:brightpath/core/api/error_envelope_contract.dart';
import 'package:brightpath/core/api/replay_policy_guard.dart';
import 'package:brightpath/core/offline/lost_response_identity.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:flutter_test/flutter_test.dart';

Map<String, Object?> _envelope(String code, String transition, {bool retryable = true}) => {
      'success': false,
      'data': null,
      'error': {
        'code': code,
        'message': 'safe',
        'message_key': 'error.x',
        'correlation_id': 'corr-12345678',
        'envelope_version': 1,
        'retryable': retryable,
        'client_transition': transition,
        'details': {'boundary': 'AUDIT_WRITE'},
      },
    };

ErrorOutcome _decode(int status, Map<String, Object?> body) =>
    decodeErrorResponse(status: status, contentType: 'application/json', body: body);

SyncOperation _op(String id) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'e-1',
      data: const {'status': 'present'},
      tenantId: 'tenant-a',
      userId: 'teacher-a',
    );

SyncReplayBinding _binding(String id, {String tenant = 'tenant-a', String principal = 'teacher-a'}) =>
    SyncReplayBinding(
      operationId: id,
      idempotencyKey: id,
      principal: principal,
      tenant: tenant,
      sessionGeneration: 'gen-A',
    );

void main() {
  group('BP-AUDIT-ATOMICITY-001 client', () {
    test(
      'BP-AUDIT-ATOMICITY-001 FR-001: a typed audit-unavailable answer is retryable, shows no success and never authorises deleting the queued intent',
      () {
        final out = _decode(503, _envelope('AUDIT.FACT.UNAVAILABLE', 'retry_later'));
        expect(out.kind, ErrorOutcomeKind.registered);
        expect(out.transition, ClientTransition.retryLater);
        expect(out.retryable, isTrue);
        expect(out.authorizesIntentDeletion, isFalse);
        expect(out.code, 'AUDIT.FACT.UNAVAILABLE');
      },
    );

    test(
      'BP-AUDIT-ATOMICITY-001 FR-002: an audit-unavailable refusal carries no payload into the persisted summary',
      () {
        final out = _decode(503, _envelope('AUDIT.FACT.UNAVAILABLE', 'retry_later'));
        expect(out.safeSummary, 'error:registered:AUDIT.FACT.UNAVAILABLE ref:corr-12345678');
        expect(out.safeSummary, isNot(contains('Bearer')));
        expect(out.details.keys, {'boundary'});
      },
    );

    test(
      'BP-AUDIT-ATOMICITY-001 FR-003: after an irreversible effect may have started the client reads the intent status and never mints a new key',
      () {
        const identity = IntentIdentity(intentId: 'op-pay-1', idempotencyKey: 'op-pay-1');
        final stopped = _decode(503, _envelope('PROVIDER.EFFECTS.STOPPED', 'provider_wait_and_check_status'));
        final plan = retryPlanAfterLostResponse(identity, stopped, providerBacked: true);
        expect(plan.mode, LostResponseRetryMode.readStatus);
        expect(plan.mintsNewRequestKey, isFalse);
        expect(plan.statusPath(), '/sync/native-offline/intents/op-pay-1');
        expect(() => assertNoNewRequestKey(identity, 'fresh-key'), throwsStateError);
      },
    );

    test(
      'BP-AUDIT-ATOMICITY-001 FR-004: a replay after a dead worker is allowed only for the same bound operation, principal and tenant',
      () {
        expect(
          decideClientReplay(
            trigger: ClientReplayTrigger.http401,
            method: 'POST',
            syncOriginal: _binding('op-1'),
            syncCurrent: _binding('op-1'),
          ),
          ReplayVerdict.replay,
        );
        expect(
          decideClientReplay(
            trigger: ClientReplayTrigger.http401,
            method: 'POST',
            syncOriginal: _binding('op-1'),
            syncCurrent: _binding('op-2'),
          ),
          ReplayVerdict.reconcileBeforeRetry,
        );
      },
    );

    test(
      'BP-AUDIT-ATOMICITY-001 US-26.2: an unavailable audit outcome keeps one intent identity and a timeout reconciles before any resend',
      () {
        final op = _op('op-att-1');
        final identity = identityForQueuedOperation(op);
        expect(identity.intentId, 'op-att-1');
        expect(identity.idempotencyKey, 'op-att-1');
        expect(
          decideClientReplay(trigger: ClientReplayTrigger.timeout, method: 'POST'),
          ReplayVerdict.reconcileBeforeRetry,
        );
        final out = _decode(503, _envelope('AUDIT.FACT.UNAVAILABLE', 'retry_later'));
        expect(retryPlanAfterLostResponse(identity, out, providerBacked: false).identity.sameIdentityAs(identity), isTrue);
      },
    );
  });

  group('BP-IDENTIFIER-CONTRACT-001 client', () {
    test(
      'BP-IDENTIFIER-CONTRACT-001 FR-016: a queued operation uses one durable id as intent and request key and the server alone adds effect ids',
      () {
        final identity = identityForQueuedOperation(_op('op-9'));
        expect(identity.intentId, identity.idempotencyKey);
        expect(identity.effectIds, isEmpty);
        final merged = identity.withServerStatus(effectIds: ['eff-1'], reconciliationId: 'rec-1');
        expect(merged.intentId, 'op-9');
        expect(merged.effectIds, ['eff-1']);
        expect(
          () => merged.withServerStatus(effectIds: const [], reconciliationId: 'rec-2'),
          throwsStateError,
        );
      },
    );

    test(
      'BP-IDENTIFIER-CONTRACT-001 FR-017: a status read repeating the same effect set adds no new effect and keeps the identity',
      () {
        final first = const IntentIdentity(intentId: 'op-1', idempotencyKey: 'op-1')
            .withServerStatus(effectIds: ['eff-1', 'eff-2'], reconciliationId: 'rec-1');
        final again = first.withServerStatus(effectIds: ['eff-1'], reconciliationId: 'rec-1');
        expect(again.effectIds.toSet(), {'eff-1', 'eff-2'});
        expect(again.sameIdentityAs(first), isTrue);
      },
    );

    test(
      'BP-IDENTIFIER-CONTRACT-001 FR-018: a safe read may be re-fetched without intent or key while a mutation with a swapped identifier is refused',
      () {
        expect(
          decideClientReplay(trigger: ClientReplayTrigger.http401, method: 'GET'),
          ReplayVerdict.replay,
        );
        const bound = ReplayBinding(
          principal: 'p', scope: 's', bodyDigest: 'd', operation: 'o', intentId: 'i1', idempotencyKey: 'k1', sessionGeneration: 'g',
        );
        const swapped = ReplayBinding(
          principal: 'p', scope: 's', bodyDigest: 'd', operation: 'o', intentId: 'i2', idempotencyKey: 'k1', sessionGeneration: 'g',
        );
        expect(
          decideClientReplay(
            trigger: ClientReplayTrigger.http401,
            method: 'POST',
            policy: ClientReplayPolicy.afterRefresh,
            original: bound,
            current: swapped,
          ),
          ReplayVerdict.reconcileBeforeRetry,
        );
      },
    );

    test(
      'BP-IDENTIFIER-CONTRACT-001 US-26.3: a changed digest, tenant or missing field fails closed instead of replaying',
      () {
        const a = ReplayBinding(
          principal: 'p', scope: 's', bodyDigest: 'd1', operation: 'o', intentId: 'i', idempotencyKey: 'k', sessionGeneration: 'g',
        );
        expect(a.sameAs(a), isTrue);
        const changed = ReplayBinding(
          principal: 'p', scope: 's', bodyDigest: 'd2', operation: 'o', intentId: 'i', idempotencyKey: 'k', sessionGeneration: 'g',
        );
        expect(a.sameAs(changed), isFalse);
        expect(const ReplayBinding(principal: 'p').sameAs(const ReplayBinding(principal: 'p')), isFalse);
        expect(_binding('op-1').sameAs(_binding('op-1', tenant: 'tenant-b')), isFalse);
      },
    );
  });
}
