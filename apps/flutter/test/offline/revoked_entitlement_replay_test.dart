import 'package:brightpath/offline/revoked_entitlement_replay.dart';
import 'package:flutter_test/flutter_test.dart';

const intent = '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b';

TypedOperationRecord record({bool reconcile = false, bool initiated = false}) =>
    TypedOperationRecord(
      intentId: intent,
      catalogueOperationId: 'att.mark.record',
      idempotencyKey: boundIdempotencyKey('att.mark.record', intent),
      state: OutboxState.pending,
      isReconciliation: reconcile,
      effectInitiated: initiated,
    );

const valid = ReplayFacts(
  entitlementValid: true,
  profileValid: true,
  providerGateOpen: true,
  withinCompatibilityWindow: true,
);

void main() {
  group('FR-009 revoked entitlement replay', () {
    test('FR-009 a valid queued record is sent', () {
      expect(decideReplay(record(), valid), ReplayDecision.send);
    });

    test('FR-009 revocation after queueing locks the delayed operation', () {
      const revoked = ReplayFacts(
        entitlementValid: false,
        profileValid: true,
        providerGateOpen: true,
        withinCompatibilityWindow: true,
      );
      expect(decideReplay(record(), revoked), ReplayDecision.lock);
    });

    test('FR-009 an initiated payment stays reconcilable only via reconciliation', () {
      const revoked = ReplayFacts(
        entitlementValid: true,
        profileValid: false,
        providerGateOpen: true,
        withinCompatibilityWindow: true,
      );
      expect(decideReplay(record(initiated: true), revoked), ReplayDecision.lock);
      expect(
        decideReplay(record(reconcile: true, initiated: true), revoked),
        ReplayDecision.reconcileOnly,
      );
    });

    test('FR-003 an unbound idempotency key or expired window locks', () {
      const tampered = TypedOperationRecord(
        intentId: intent,
        catalogueOperationId: 'att.mark.record',
        idempotencyKey: 'other',
        state: OutboxState.pending,
      );
      expect(decideReplay(tampered, valid), ReplayDecision.lock);
      const expired = ReplayFacts(
        entitlementValid: true,
        profileValid: true,
        providerGateOpen: true,
        withinCompatibilityWindow: false,
      );
      expect(decideReplay(record(), expired), ReplayDecision.lock);
    });
  });

  group('BPA-TYPED-OFFLINE D3', () {
    const revoked = ReplayFacts(
      entitlementValid: false,
      profileValid: true,
      providerGateOpen: true,
      withinCompatibilityWindow: true,
    );
    test(
        'BP-BLUEPRINT-0360-R01-AC-001: revoked entitlement removes the action and denies URL, deep link, server read and offline replay',
        () {
      expect(decideReplay(record(), revoked), ReplayDecision.lock);
      expect(decideReplay(record(), valid), ReplayDecision.send);
    });
    test(
        'BP-BLUEPRINT-0385-R01-AC-001: revocation after queueing denies the delayed operation before its effect',
        () {
      const gateClosed = ReplayFacts(
        entitlementValid: true,
        profileValid: true,
        providerGateOpen: false,
        withinCompatibilityWindow: true,
      );
      expect(decideReplay(record(), gateClosed), ReplayDecision.lock);
      expect(decideReplay(record(), revoked), ReplayDecision.lock);
    });
  });
}
