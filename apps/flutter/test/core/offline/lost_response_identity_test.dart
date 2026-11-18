import 'package:brightpath/core/api/error_envelope_contract.dart';
import 'package:brightpath/core/offline/lost_response_identity.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('FR-009 US-25.4 lost response identity', () {
    test(
      'journey: BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost',
      () {
        const identity = IntentIdentity(
          intentId: '44444444-4444-4444-8444-444444444444',
          idempotencyKey: '44444444-4444-4444-8444-444444444444',
        );
        const lost = ErrorOutcome(
          kind: ErrorOutcomeKind.lostResponse,
          transition: ClientTransition.checkResult,
        );
        final plan = retryPlanAfterLostResponse(identity, lost, providerBacked: true);
        expect(plan.mode, LostResponseRetryMode.readStatus);
        expect(plan.mintsNewRequestKey, isFalse);
        expect(plan.identity.sameIdentityAs(identity), isTrue);
        expect(plan.statusPath(), '/sync/native-offline/intents/${identity.intentId}');

        final resolved = identity.withServerStatus(
          effectIds: ['effect-1'],
          reconciliationId: 'recon-1',
        );
        expect(resolved.intentId, identity.intentId);
        expect(resolved.idempotencyKey, identity.idempotencyKey);
        final again = resolved.withServerStatus(
          effectIds: ['effect-1'],
          reconciliationId: 'recon-1',
        );
        expect(again.sameIdentityAs(resolved), isTrue);
        expect(
          () => resolved.withServerStatus(effectIds: const [], reconciliationId: 'other'),
          throwsStateError,
        );
        expect(
          IntentIdentity.fromJson(resolved.toJson()).sameIdentityAs(resolved),
          isTrue,
        );
        expect(() => assertNoNewRequestKey(identity, 'fresh-key'), throwsStateError);
        assertNoNewRequestKey(identity, identity.idempotencyKey);
      },
    );
  });
}
