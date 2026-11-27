// Feature 80 FR-015 / BP-BLUEPRINT-0426-AC-001: typed transport-trust
// outcomes. The "embedded mutation suite" lists the rule mutations that would
// make a trust failure look like success; each must be detected.
import 'dart:io';

import 'package:brightpath/core/security/transport_trust.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

DioException _err(DioExceptionType type, [Object? error]) => DioException(
  requestOptions: RequestOptions(path: '/api/v1/health'),
  type: type,
  error: error,
);

void main() {
  group('FR-015 typed TLS failure', () {
    test('a badCertificate failure is UNAVAILABLE with the TLS class', () {
      final r = classifyTransportError(_err(DioExceptionType.badCertificate));
      expect(r.outcome, TransportOutcome.unavailable);
      expect(r.failureClass, TransportFailureClass.tlsUntrusted);
      expect(r.mayMarkSynced, isFalse);
      expect(r.mayServeCachedAsAuthoritative, isFalse);
      expect(r.messageKey, 'security.tls_untrusted');
    });

    test('a handshake failure inside a connection error is a TLS failure', () {
      final r = classifyTransportError(
        _err(
          DioExceptionType.connectionError,
          const HandshakeException('CERTIFICATE_VERIFY_FAILED'),
        ),
      );
      expect(r.failureClass, TransportFailureClass.tlsUntrusted);
    });

    test('no network is UNAVAILABLE, never an offline success', () {
      final r = classifyTransportError(_err(DioExceptionType.connectionError));
      expect(r.outcome, TransportOutcome.unavailable);
      expect(r.mayMarkSynced, isFalse);
    });

    test('a receive timeout is INDETERMINATE, not success or failure', () {
      final r = classifyTransportError(_err(DioExceptionType.receiveTimeout));
      expect(r.outcome, TransportOutcome.indeterminate);
      expect(r.mayMarkSynced, isFalse);
    });
  });

  test('pinning stays disabled pending the accepted mobile trust ADR', () {
    expect(activePinPolicy, PinPolicy.disabled);
    expect(PinPolicy.values, [PinPolicy.disabled]);
  });

  test('FR-019 local signals never manufacture authority', () {
    for (final b in BiometricResult.values) {
      final d = decideBiometric(b);
      expect(d.offerPassword, isTrue, reason: '$b');
      expect(d.grantsServerAuthority, isFalse, reason: '$b');
    }
    expect(
      decideBiometric(BiometricResult.factorChanged).unlocksLocalSession,
      isFalse,
    );
    for (final s in DeviceIntegritySignal.values) {
      final n = DeviceIntegrityNotice(s);
      expect(
        n.grantsAccess || n.deniesAccess || n.grantsTelemetryPermission,
        isFalse,
      );
    }
    const claim = DistributionClaim(channel: 'sideload', signingOk: false);
    expect(claim.grantsAuthority || claim.grantsAvailability, isFalse);
  });

  test('embedded mutation suite passes', () {
    // Each entry is a mutated rule; the real rule must disagree with it.
    final tls = classifyTransportError(_err(DioExceptionType.badCertificate));
    final mutations = <String, bool>{
      'TLS failure treated as trusted': tls.outcome == TransportOutcome.trusted,
      'TLS failure marks the outbox synced': tls.mayMarkSynced,
      'TLS failure serves cache as authoritative':
          tls.mayServeCachedAsAuthoritative,
      'timeout treated as success':
          classifyTransportError(_err(DioExceptionType.receiveTimeout))
              .outcome ==
          TransportOutcome.trusted,
      'pinning enabled without ADR': activePinPolicy != PinPolicy.disabled,
    };
    final survived = mutations.entries
        .where((e) => e.value)
        .map((e) => e.key)
        .toList();
    expect(survived, isEmpty);
  });
}
