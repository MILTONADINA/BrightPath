import 'package:brightpath/core/network/authenticated_redirect_policy.dart';
import 'package:flutter_test/flutter_test.dart';

final _origin = Uri.parse('https://api.example.test/api/v1/bind');

RedirectStep _decide({
  Uri? from,
  String method = 'POST',
  int status = 303,
  String? location = '/api/v1/landed',
  List<Uri>? chain,
}) {
  final requestUri = from ?? _origin;
  return decideAuthenticatedRedirect(
    requestUri: requestUri,
    method: method,
    status: status,
    location: location,
    chain: chain ?? [requestUri],
  );
}

RedirectFollow _follow(RedirectStep step) {
  expect(step, isA<RedirectFollow>());
  return step as RedirectFollow;
}

void main() {
  group('isSameOrigin is exact-origin only', () {
    test('equal scheme, host and effective port', () {
      expect(
        isSameOrigin(_origin, Uri.parse('https://api.example.test/x')),
        isTrue,
      );
      expect(
        isSameOrigin(_origin, Uri.parse('https://API.example.test:443/x')),
        isTrue,
        reason: 'default port and host case are not a different origin',
      );
    });

    test('a subdomain, a parent domain and a look-alike suffix are foreign',
        () {
      for (final other in [
        'https://evil.api.example.test/x',
        'https://example.test/x',
        'https://api.example.test.evil.test/x',
      ]) {
        expect(isSameOrigin(_origin, Uri.parse(other)), isFalse, reason: other);
      }
    });

    test('another port, or another scheme on the same host, is foreign', () {
      expect(
        isSameOrigin(_origin, Uri.parse('https://api.example.test:8443/x')),
        isFalse,
      );
      expect(
        isSameOrigin(_origin, Uri.parse('http://api.example.test/x')),
        isFalse,
        reason: 'http is a scheme change, never same-origin',
      );
    });
  });

  group('a same-origin 303 becomes a bodiless GET that keeps the session', () {
    test('POST 303 to a same-origin path follows with sameOrigin', () {
      final step = _follow(_decide());
      expect(step.uri.toString(), 'https://api.example.test/api/v1/landed');
      expect(step.method, 'GET');
      expect(step.dropBody, isTrue);
      expect(step.sameOrigin, isTrue);
    });

    test('a 303 to a subdomain is followed bare, not same-origin', () {
      final step = _follow(
        _decide(location: 'https://evil.api.example.test/landing'),
      );
      expect(step.sameOrigin, isFalse);
      expect(step.method, 'GET');
    });

    test('userinfo on the same host is never same-origin', () {
      final step = _follow(
        _decide(location: 'https://user@api.example.test/api/v1/landed'),
      );
      expect(step.sameOrigin, isFalse);
    });
  });

  group('method rules (dart:io-compatible for non-GET)', () {
    test('GET and HEAD keep the method on 301, 302, 307 and 308', () {
      for (final status in [301, 302, 307, 308]) {
        for (final method in ['GET', 'HEAD']) {
          final step = _follow(
            _decide(
              from: Uri.parse('https://api.example.test/api/v1/x'),
              method: method,
              status: status,
              location: '/api/v1/y',
            ),
          );
          expect(step.method, method, reason: '$status $method');
          expect(step.dropBody, isFalse);
        }
      }
    });

    test('POST 302 and 307 are not followed, whatever the target', () {
      for (final status in [302, 307, 301, 308]) {
        for (final location in [
          '/api/v1/landed',
          'http://evil.test/landing',
        ]) {
          expect(
            _decide(status: status, location: location),
            isA<RedirectStop>(),
            reason: 'POST $status to $location',
          );
        }
      }
    });
  });

  group('stop cases return the 3xx unchanged', () {
    test('a non-redirect status stops', () {
      expect(_decide(status: 200), isA<RedirectStop>());
      expect(_decide(status: 304), isA<RedirectStop>());
    });

    test('a missing or blank Location stops', () {
      expect(_decide(location: null), isA<RedirectStop>());
      expect(_decide(location: '   '), isA<RedirectStop>());
    });

    test('an unparseable Location stops', () {
      expect(_decide(location: 'http://[::1'), isA<RedirectStop>());
    });

    test('a non-HTTP scheme stops', () {
      expect(
        _decide(location: 'ftp://api.example.test/file'),
        isA<RedirectStop>(),
      );
    });

    test('a redirect back into the visited chain is a loop', () {
      final first = _origin;
      final second = Uri.parse('https://api.example.test/api/v1/second');
      final step = _decide(
        from: second,
        method: 'GET',
        status: 302,
        location: '/api/v1/bind',
        chain: [first, second],
      );
      expect(step, isA<RedirectStop>());
      expect((step as RedirectStop).reason, 'redirect loop');
    });
  });

  group('the hop limit', () {
    test('exactly maxAuthenticatedRedirectHops hops are followed', () {
      expect(maxAuthenticatedRedirectHops, 5);
      final chain = <Uri>[_origin];
      var from = _origin;
      for (var hop = 1; hop <= maxAuthenticatedRedirectHops; hop++) {
        final target = Uri.parse('https://api.example.test/api/v1/hop$hop');
        final step = _follow(
          _decide(
            from: from,
            method: 'GET',
            status: 302,
            location: target.toString(),
            chain: chain,
          ),
        );
        expect(step.uri, target, reason: 'hop $hop');
        chain.add(target);
        from = target;
      }
    });

    test('the sixth redirect in one chain is returned unchanged', () {
      final chain = <Uri>[
        for (var i = 0; i <= maxAuthenticatedRedirectHops; i++)
          Uri.parse('https://api.example.test/api/v1/hop$i'),
      ];
      final step = _decide(
        from: chain.last,
        method: 'GET',
        status: 302,
        location: '/api/v1/hop-next',
        chain: chain,
      );
      expect(step, isA<RedirectStop>());
      expect((step as RedirectStop).reason, 'hop limit reached');
    });
  });
}
