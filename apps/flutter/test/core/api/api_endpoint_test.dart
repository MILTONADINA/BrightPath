import 'package:brightpath/core/api/api_endpoint.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('requireTrustedHttpsEndpoint accepts platform-verifiable HTTPS', () {
    const accepted = <String>[
      'https://api.example.com',
      'https://api.example.com/',
      'https://api.example.com/api/v1',
      'https://api.example.com/api/v1/',
      'https://api.example.com:443/api/v1',
      'https://api.example.com:8443/api/v1',
      'https://localhost/api/v1',
      'https://localhost:3443/api/v1',
      'https://127.0.0.1/api/v1',
      'https://127.0.0.1:3443/api/v1',
      'https://[::1]/api/v1',
      'https://[2001:db8::1]:8443/api/v1',
      'https://xn--bcher-kva.example/api/v1',
      'https://api.example.com/v1/school-a',
      'https://api.example.com/v1/%E2%9C%93',
    ];

    for (final endpoint in accepted) {
      test(endpoint, () {
        expect(requireTrustedHttpsEndpoint(endpoint), endpoint);
      });
    }
  });

  group('requireTrustedHttpsEndpoint rejects a weaker/ambiguous boundary', () {
    const rejected = <String>[
      '',
      ' ',
      'https://api.example.com ',
      ' https://api.example.com',
      'https://api.example.com\n',
      'https://api.example.com\t',
      'http://api.example.com/api/v1',
      'http://localhost:3000/api/v1',
      'ftp://api.example.com/api/v1',
      'ws://api.example.com/api/v1',
      'wss://api.example.com/api/v1',
      'file:///api/v1',
      'data:text/plain,hello',
      'javascript:alert(1)',
      '/api/v1',
      'api/v1',
      '//api.example.com/api/v1',
      'api.example.com/api/v1',
      'https:/api.example.com/api/v1',
      'https:///api/v1',
      'https://',
      'https://?tenant=a',
      'https://#fragment',
      'https://user@api.example.com/api/v1',
      'https://user:pass@api.example.com/api/v1',
      'https://api.example.com/api/v1?tenant=a',
      'https://api.example.com/api/v1#fragment',
      'https://api.example.com?tenant=a#fragment',
      'https://user@api.example.com?tenant=a',
      'https://user:pass@api.example.com#fragment',
      'mailto:security@example.com',
      'tel:+254700000000',
      'urn:brightpath:api',
      'about:blank',
      ':443/api/v1',
      '://api.example.com',
      'https://\napi.example.com',
      'https://api.example.com/\r/api/v1',
      'https://api.example.com/\u0000/api/v1',
      '\thttps://api.example.com/api/v1',
      'https://api.example.com/api/v1\r',
    ];

    for (final endpoint in rejected) {
      test(endpoint.replaceAll(RegExp(r'\s'), '<space>'), () {
        expect(
          () => requireTrustedHttpsEndpoint(endpoint),
          throwsA(isA<StateError>()),
        );
      });
    }
  });

  test('configuredApiBaseUrl falls back to the HTTPS production endpoint', () {
    expect(configuredApiBaseUrl(), productionApiBaseUrl);
    expect(Uri.parse(configuredApiBaseUrl()).scheme, 'https');
  });

  test('the validator accepts a platform-trusted HTTPS staging endpoint', () {
    const endpoint = 'https://staging.example.com:8443/api/v1';
    expect(requireTrustedHttpsEndpoint(endpoint), endpoint);
  });

  test('the validator rejects the former cleartext development endpoint', () {
    expect(
      () => requireTrustedHttpsEndpoint('http://10.0.2.2:3000/api/v1'),
      throwsA(isA<StateError>()),
    );
  });
}
