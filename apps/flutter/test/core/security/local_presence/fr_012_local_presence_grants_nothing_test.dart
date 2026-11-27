// Feature 82 FR-012 (BP-NATIVE-LOCAL-AUTH-001): biometric or device
// authentication proves only local presence for an approved purpose.
import 'package:brightpath/core/security/local_presence/local_presence_adapter.dart';
import 'package:brightpath/core/security/local_presence/local_presence_policy.dart';
import 'package:brightpath/core/security/local_presence/local_presence_result.dart';
import 'package:flutter_test/flutter_test.dart';

const _purpose = 'cached-timetable-unlock';

void _expectNoServerGrant(LocalPresenceDecision d) {
  expect(d.serverAuthority, isFalse);
  expect(d.serverMfa, isFalse);
  expect(d.elevation, isFalse);
  expect(d.providerAuth, isFalse);
  expect(d.liveAuthorization, isFalse);
  expect(d.telemetryPermission, isFalse);
}

class _ThrowingAdapter implements LocalPresenceAdapter {
  @override
  Future<LocalPresenceResult> confirmPresence(String purpose) =>
      Future<LocalPresenceResult>.error(StateError('platform error'));
}

class _WrongPurposeAdapter implements LocalPresenceAdapter {
  @override
  Future<LocalPresenceResult> confirmPresence(String purpose) async =>
      const LocalPresenceResult(
        outcome: LocalPresenceOutcome.success,
        purpose: 'some-other-purpose',
      );
}

void main() {
  group('FR-012 localPresenceGrantsNothing', () {
    test('no outcome ever returns server MFA, elevation or authorization', () {
      for (final outcome in LocalPresenceOutcome.values) {
        for (final approved in <Set<String>>[
          const <String>{},
          const <String>{_purpose},
        ]) {
          final d = localPresenceGrantsNothing(
            LocalPresenceResult(outcome: outcome, purpose: _purpose),
            approvedPurposes: approved,
          );
          _expectNoServerGrant(d);
        }
      }
    });

    test('every non-success outcome falls to provider-backed reauth', () {
      final nonSuccess = LocalPresenceOutcome.values.where(
        (o) => o != LocalPresenceOutcome.success,
      );
      expect(nonSuccess, hasLength(6));
      for (final outcome in nonSuccess) {
        final d = localPresenceGrantsNothing(
          LocalPresenceResult(outcome: outcome, purpose: _purpose),
          approvedPurposes: const <String>{_purpose},
        );
        expect(d.unlockLocalPurpose, isFalse, reason: outcome.name);
        expect(d.fallback, LocalPresenceFallback.providerBackedReauth);
      }
    });

    test('factorChanged makes the sealed material unusable', () {
      final d = localPresenceGrantsNothing(
        const LocalPresenceResult(
          outcome: LocalPresenceOutcome.factorChanged,
          purpose: _purpose,
        ),
        approvedPurposes: const <String>{_purpose},
      );
      expect(d.sealedMaterialUsable, isFalse);
      expect(d.unlockLocalPurpose, isFalse);
      _expectNoServerGrant(d);
    });

    test('a null result is a non-success, never success by default', () {
      final d = localPresenceGrantsNothing(null);
      expect(d.unlockLocalPurpose, isFalse);
      expect(d.fallback, LocalPresenceFallback.providerBackedReauth);
      _expectNoServerGrant(d);
    });

    test('the default allowlist is empty, so success unlocks nothing', () {
      expect(approvedLocalPresencePurposes, isEmpty);
      final d = localPresenceGrantsNothing(
        const LocalPresenceResult(
          outcome: LocalPresenceOutcome.success,
          purpose: _purpose,
        ),
      );
      expect(d.unlockLocalPurpose, isFalse);
      expect(d.fallback, LocalPresenceFallback.providerBackedReauth);
    });

    test('success unlocks only an approved local purpose', () {
      final d = localPresenceGrantsNothing(
        const LocalPresenceResult(
          outcome: LocalPresenceOutcome.success,
          purpose: _purpose,
        ),
        approvedPurposes: const <String>{_purpose},
      );
      expect(d.unlockLocalPurpose, isTrue);
      expect(d.sealedMaterialUsable, isTrue);
      expect(d.fallback, LocalPresenceFallback.none);
      _expectNoServerGrant(d);
    });
  });

  group('FR-012 adapters fail closed', () {
    test('the disabled adapter reports unavailable', () async {
      final r = await const DisabledLocalPresenceAdapter().confirmPresence(
        _purpose,
      );
      expect(r.outcome, LocalPresenceOutcome.unavailable);
      expect(r.purpose, _purpose);
    });

    test('a throwing adapter collapses to failed', () async {
      final r = await confirmPresenceFailClosed(_ThrowingAdapter(), _purpose);
      expect(r.outcome, LocalPresenceOutcome.failed);
    });

    test('an answer for another purpose collapses to failed', () async {
      final r = await confirmPresenceFailClosed(
        _WrongPurposeAdapter(),
        _purpose,
      );
      expect(r.outcome, LocalPresenceOutcome.failed);
      expect(r.purpose, _purpose);
    });
  });
}
