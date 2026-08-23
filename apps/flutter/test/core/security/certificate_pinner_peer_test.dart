// Tests for the pin decision that actually binds: CertificatePinner's
// evaluation of the certificate a COMPLETED TLS handshake used.
//
// Before the fix, pinning ran only inside `badCertificateCallback` /
// `SecureSocket.onBadCertificate`. dart:io invokes those solely for
// certificates it could NOT authenticate against the system trust store, so a
// certificate issued by any CA the device trusts — including one an attacker
// or an enterprise MDM installed — never reached the pin check at all.
//
// kReleaseMode is always false under the test runner, which is why the real
// pin path was previously untestable. `CertificatePinner.debugConfigOverride`
// (consumed inside an assert, so absent from release builds) supplies the
// policy instead, letting these tests drive the production functions.
library;

import 'package:brightpath/core/security/certificate_pinner.dart';
import 'package:flutter_test/flutter_test.dart';

import 'pin_fixtures.dart';

const String _apiHost = 'brightpath-backend-delta.vercel.app';

/// Pinning ON, pinning certA's key (certB shares it).
PinConfig get _enabledConfig => const PinConfig(
      enabled: true,
      host: _apiHost,
      pins: <String>{certASpkiPin, 'kIdp6NNEd8wsugYyyIYFsi1ylMCED3hZbSR8ZFsa/A4='},
    );

void main() {
  tearDown(() => CertificatePinner.debugConfigOverride = null);

  group('peerRejectionReason — pinning enabled', () {
    setUp(() => CertificatePinner.debugConfigOverride = _enabledConfig);

    test(
        'REGRESSION: rejects a CA-trusted certificate whose key is not pinned',
        () {
      // certC chains to a CA the device trusts, so the bad-cert callbacks are
      // never invoked for it. Only the post-handshake check can catch it.
      final reason = CertificatePinner.peerRejectionReason(
        FakeX509Certificate(certCPem),
        _apiHost,
      );

      expect(reason, isNotNull);
      expect(reason, contains('pinning failure'));
      expect(reason, contains(certCSpkiPin),
          reason: 'the received pin must be logged for diagnosis',);
    });

    test('PRESERVATION: allows the pinned certificate', () {
      expect(
        CertificatePinner.peerRejectionReason(
            FakeX509Certificate(certAPem), _apiHost,),
        isNull,
      );
    });

    test('PRESERVATION: allows a renewal that reuses the pinned key', () {
      expect(
        CertificatePinner.peerRejectionReason(
            FakeX509Certificate(certBPem), _apiHost,),
        isNull,
      );
    });

    test('PRESERVATION: does not interfere with other hosts', () {
      // Supabase auth, Firebase and CDN traffic must keep working.
      for (final host in <String>['supabase.co', 'fcm.googleapis.com']) {
        expect(
          CertificatePinner.peerRejectionReason(
              FakeX509Certificate(certCPem), host,),
          isNull,
          reason: '$host is not the pinned host',
        );
      }
    });

    test('fails closed when no peer certificate is available', () {
      final reason = CertificatePinner.peerRejectionReason(null, _apiHost);
      expect(reason, isNotNull);
      expect(reason, contains('no peer certificate'));
    });

    test('fails closed on an unparseable certificate', () {
      final reason = CertificatePinner.peerRejectionReason(
        FakeX509Certificate(toPem(<int>[0x04, 0x02, 0x01, 0x02])),
        _apiHost,
      );
      expect(reason, isNotNull);
      expect(reason, contains('unparseable certificate'));
    });

    test('throws when every configured pin is still a placeholder', () {
      CertificatePinner.debugConfigOverride = PinConfig(
        enabled: true,
        host: _apiHost,
        pins: <String>{'A' * 43 + '=', 'B' * 43 + '='},
      );
      expect(
        () => CertificatePinner.peerRejectionReason(
            FakeX509Certificate(certAPem), _apiHost,),
        throwsStateError,
      );
    });
  });

  group('peerRejectionReason — pinning deferred (production default)', () {
    test('allows everything, leaving system trust validation authoritative',
        () {
      // No override: this is the shipped configuration (Vercel deferral).
      expect(CertificatePinner.isPinningEnabled, isFalse);
      expect(
        CertificatePinner.peerRejectionReason(
            FakeX509Certificate(certCPem), _apiHost,),
        isNull,
      );
      expect(CertificatePinner.peerRejectionReason(null, _apiHost), isNull);
    });
  });

  group('validate — delegates to the same decision', () {
    test('rejects an unpinned certificate when pinning is enabled', () {
      CertificatePinner.debugConfigOverride = _enabledConfig;
      expect(
        CertificatePinner.validate(FakeX509Certificate(certCPem), _apiHost),
        isFalse,
      );
    });

    test('accepts the pinned certificate when pinning is enabled', () {
      CertificatePinner.debugConfigOverride = _enabledConfig;
      expect(
        CertificatePinner.validate(FakeX509Certificate(certAPem), _apiHost),
        isTrue,
      );
    });

    test('is a pass-through while pinning is disabled', () {
      expect(
        CertificatePinner.validate(FakeX509Certificate(certCPem), _apiHost),
        isTrue,
      );
    });
  });

  group('config', () {
    test('ships disabled, pinned to the API host, with non-placeholder pins',
        () {
      final config = CertificatePinner.config;
      expect(config.enabled, isFalse);
      expect(config.host, _apiHost);
      expect(config.pins, isNotEmpty);
      expect(config.pins.length, 2);
    });
  });
}
