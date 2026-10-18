// Pure SPKI decision tests retained for a possible future transport-trust ADR.
// Nothing in the runtime transport imports this evaluator, and these tests do
// not constitute approval to activate pinning.
import 'package:brightpath/core/security/pin_evaluator.dart';
import 'package:flutter_test/flutter_test.dart';

import 'pin_fixtures.dart';

const String _apiHost = 'api.example.com';
const PinConfig _enabled = PinConfig(
  enabled: true,
  host: _apiHost,
  pins: <String>{certASpkiPin},
);

void main() {
  group('inert future SPKI evaluator', () {
    test('rejects an unknown key for the selected host', () {
      expect(
        pinRejectionReason(FakeX509Certificate(certCPem), _apiHost, _enabled),
        allOf(isNotNull, contains('pinning failure')),
      );
    });

    test('accepts the configured key for the selected host', () {
      expect(
        pinRejectionReason(FakeX509Certificate(certAPem), _apiHost, _enabled),
        isNull,
      );
    });

    test('accepts certificate renewal that retains the configured SPKI', () {
      expect(
        pinRejectionReason(FakeX509Certificate(certBPem), _apiHost, _enabled),
        isNull,
      );
    });

    test('does not apply one host policy to another host', () {
      expect(
        pinRejectionReason(
          FakeX509Certificate(certCPem),
          'auth.example.com',
          _enabled,
        ),
        isNull,
      );
    });

    test('fails closed when an enabled policy has no peer certificate', () {
      expect(
        pinRejectionReason(null, _apiHost, _enabled),
        contains('no peer certificate'),
      );
    });

    test('fails closed when an enabled policy cannot parse the certificate',
        () {
      expect(
        pinRejectionReason(
          FakeX509Certificate(toPem(<int>[0x04, 0x02, 0x01, 0x02])),
          _apiHost,
          _enabled,
        ),
        contains('unparseable certificate'),
      );
    });

    test('disabled evaluation is inert for an unknown key', () {
      const disabled = PinConfig(
        enabled: false,
        host: _apiHost,
        pins: <String>{certASpkiPin},
      );
      expect(
        pinRejectionReason(
          FakeX509Certificate(certCPem),
          _apiHost,
          disabled,
        ),
        isNull,
      );
    });

    test('disabled evaluation is inert for a missing certificate', () {
      const disabled = PinConfig(
        enabled: false,
        host: _apiHost,
        pins: <String>{certASpkiPin},
      );
      expect(pinRejectionReason(null, _apiHost, disabled), isNull);
    });

    test('rejection identifies the observed and expected SPKI hashes', () {
      final reason = pinRejectionReason(
        FakeX509Certificate(certCPem),
        _apiHost,
        _enabled,
      );
      expect(reason, contains(certCSpkiPin));
      expect(reason, contains(certASpkiPin));
    });

    test('an empty enabled set rejects every parseable peer key', () {
      const noPins = PinConfig(
        enabled: true,
        host: _apiHost,
        pins: <String>{},
      );
      expect(
        pinRejectionReason(FakeX509Certificate(certAPem), _apiHost, noPins),
        contains('pinning failure'),
      );
    });
  });
}
