// Feature 82 FR-013 (BP-NATIVE-LOCAL-AUTH-001): the fallback names its
// assurance, boundary, rate limit, safeguarding and accessibility; root,
// jailbreak and emulator signals are fallible inputs, never automatic denial
// and never an analytics event.
import 'package:brightpath/core/security/local_presence/fallback_recovery_contract.dart';
import 'package:brightpath/core/security/local_presence/native_signal_authority.dart';
import 'package:flutter_test/flutter_test.dart';

void _expectGrantsNothing(NativeSignalConsequence c) {
  expect(c.serverAuthority, isFalse);
  expect(c.telemetryPermission, isFalse);
  expect(c.availability, isFalse);
  expect(c.automaticDenial, isFalse);
  expect(c.analyticsEvent, isFalse);
  expect(c.replayLocalDataAsAuthority, isFalse);
}

void main() {
  group('FR-013 fallbackContractGaps', () {
    test('an empty contract lists every field and is not usable', () {
      const empty = FallbackRecoveryContract();
      expect(fallbackContractGaps(empty), FallbackContractField.values);
      expect(fallbackContractUsable(empty), isFalse);
    });

    test('a blank string counts as a gap', () {
      const blank = FallbackRecoveryContract(
        path: 'P',
        assurance: '  ',
        onlineOfflineBoundary: FallbackOnlineBoundary.onlineOnly,
        rateLimit: 'R',
        safeguarding: 'S',
        accessibility: 'A',
      );
      expect(fallbackContractGaps(blank), [FallbackContractField.assurance]);
      expect(fallbackContractUsable(blank), isFalse);
    });

    test('a complete contract has no gaps', () {
      const full = FallbackRecoveryContract(
        path: 'P',
        assurance: 'AAL',
        onlineOfflineBoundary: FallbackOnlineBoundary.offlineReadCachedOnly,
        rateLimit: 'R',
        safeguarding: 'S',
        accessibility: 'A',
      );
      expect(fallbackContractGaps(full), isEmpty);
      expect(fallbackContractUsable(full), isTrue);
    });

    test('the provider-backed contract stays unusable until owners decide', () {
      final gaps = fallbackContractGaps(providerBackedReauthContract);
      expect(
        gaps,
        containsAll(<FallbackContractField>[
          FallbackContractField.assurance,
          FallbackContractField.rateLimit,
          FallbackContractField.safeguarding,
        ]),
      );
      expect(fallbackContractUsable(providerBackedReauthContract), isFalse);
    });
  });

  group('FR-013 native risk signals', () {
    test('root, jailbreak and emulator neither deny nor grant nor emit', () {
      const signals = NativeSignals(
        rooted: true,
        jailbroken: true,
        emulator: true,
        certificateChainValid: true,
      );
      final c = nativeSignalAuthority(signals);
      _expectGrantsNothing(c);
      expect(c.riskInputs, NativeRiskInput.values.toSet());
      expect(
        nativeAttempt(c, telemetry: false),
        NativeAttemptResult.providerBackedAlternative,
      );
      expect(
        nativeAttempt(c, telemetry: true),
        NativeAttemptResult.operationUnavailable,
      );
    });

    test('a clean device grants exactly as much as a rooted one', () {
      final clean = nativeSignalAuthority(
        const NativeSignals(
          rooted: false,
          jailbroken: false,
          emulator: false,
          certificateChainValid: true,
        ),
      );
      _expectGrantsNothing(clean);
      expect(clean.riskInputs, isEmpty);
      expect(clean.transportUsable, isTrue);
    });

    test('risk inputs are not modifiable by the caller', () {
      final c = nativeSignalAuthority(const NativeSignals(rooted: true));
      expect(
        () => c.riskInputs.add(NativeRiskInput.emulator),
        throwsUnsupportedError,
      );
    });
  });
}
