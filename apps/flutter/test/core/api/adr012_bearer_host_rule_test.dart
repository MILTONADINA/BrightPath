// ADR-012 amendment A1 (DRAFT), proposed falsifier F16: the bearer-host rule
// of ADR-012 section 4.6. The provider access token is attached only to a
// request whose scheme, host and port equal the configured NestJS base URL.
//
// Behaviour, not source text: every case drives a real request through Dio
// with the real AuthInterceptor and a NativeSessionAuthority holding a live
// in-memory session, and inspects the headers that reached the transport.
// Each negative case is paired with the same-origin positive control, so a
// test that never attaches anything cannot pass.
//
// This proves the client-side attach rule only. It is not custody evidence
// and says nothing about TLS, a network attacker or the device (ADR-012
// "Falsifiers and acceptance tests").
import 'dart:async';
import 'dart:io';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../auth/native_custody_test_support.dart';

const _base = 'https://api.example.test/api/v1';

/// Absolute targets that are NOT the configured NestJS origin.
const _foreign = <String, String>{
  'storage capability host': 'https://files.example.test/put',
  'provider Auth host': 'https://ref.supabase.co/auth/v1/user',
  'look-alike suffix host': 'https://api.example.test.evil.test/api/v1/me',
  'subdomain of the API host': 'https://evil.api.example.test/api/v1/me',
  'parent domain': 'https://example.test/api/v1/me',
  'scheme downgrade to http': 'http://api.example.test/api/v1/me',
  'different port': 'https://api.example.test:8443/api/v1/me',
  'userinfo trick': 'https://api.example.test@evil.test/api/v1/me',
};

void main() {
  late InspectableSecureStorage storage;
  late FakeProviderSdk sdk;

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    storage = InspectableSecureStorage();
    sdk = FakeProviderSdk(
      SecureSupabaseLocalStorage(
        persistSessionKey: custodyKey,
        secureStorage: storage,
      ),
    );
  });

  Dio client(HttpClientAdapter adapter, {String baseUrl = _base}) {
    final dio = Dio(BaseOptions(baseUrl: baseUrl))..httpClientAdapter = adapter;
    dio.interceptors.add(
      AuthInterceptor(
        storage,
        dio,
        authority: foregroundAuthority(storage, sdk),
      ),
    );
    return dio;
  }

  bool carries(RequestOptions r, String token) =>
      r.headers.values.any((v) => '$v'.contains(token));

  group('ADR-012 A1 F16 bearer-host rule', () {
    for (final entry in _foreign.entries) {
      test('no credential to ${entry.key}; same-origin control still gets it',
          () async {
        final session = await sdk.signIn();
        final capture = _Capture();
        final dio = client(capture);

        await dio.get<dynamic>('/me');
        await dio.get<dynamic>('$_base/me');
        await dio.get<dynamic>(entry.value);

        expect(capture.seen, hasLength(3));
        final [relative, sameOrigin, foreign] = capture.seen;
        expect(relative.headers['Authorization'],
            'Bearer ${session.accessToken}',);
        expect(sameOrigin.headers['Authorization'],
            'Bearer ${session.accessToken}',);
        expect(foreign.uri.toString(), entry.value);
        expect(foreign.headers.containsKey('Authorization'), isFalse);
        expect(carries(foreign, session.accessToken), isFalse);
      });
    }

    test('a 401 from a foreign host triggers no refresh and no bearer retry',
        () async {
      final session = await sdk.signIn();
      final capture = _Capture(status: (o) => o.uri.host == 'files.example.test'
          ? 401
          : 200,);
      final dio = client(capture);

      await expectLater(
        dio.get<dynamic>('https://files.example.test/put'),
        throwsA(isA<DioException>()),
      );

      expect(capture.seen, hasLength(1), reason: 'no retry was sent');
      expect(carries(capture.seen.single, session.accessToken), isFalse);
      expect(sdk.issuedAccess, [session.accessToken],
          reason: 'no provider refresh ran for a foreign 401',);
    });

    test(
        'a NestJS redirect to another origin does not carry the bearer over the real dart:io client',
        () async {
      final session = await sdk.signIn();
      final other = await _Recorder.start();
      final api = await _Recorder.start(
        redirect: (path) => switch (path) {
          '/api/v1/out' => 'http://127.0.0.1:${other.port}/landing',
          '/api/v1/in' => '/api/v1/landed',
          _ => null,
        },
      );
      addTearDown(other.close);
      addTearDown(api.close);
      final dio = client(
        // The platform (dart:io) adapter Dio uses in production.
        HttpClientAdapter(),
        baseUrl: 'http://127.0.0.1:${api.port}/api/v1',
      );

      await dio.get<dynamic>('/in');
      await dio.get<dynamic>('/out');

      final bearer = 'Bearer ${session.accessToken}';
      expect(api.seen['/api/v1/in'], bearer);
      expect(api.seen['/api/v1/landed'], bearer,
          reason: 'control: a same-origin redirect keeps the header',);
      expect(api.seen['/api/v1/out'], bearer);
      expect(other.seen.containsKey('/landing'), isTrue);
      expect(other.seen['/landing'], isNull);
    });
  });
}

class _Capture implements HttpClientAdapter {
  _Capture({this.status});
  final int Function(RequestOptions)? status;
  final List<RequestOptions> seen = [];

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    seen.add(options);
    return ResponseBody.fromString(
      '{}',
      status?.call(options) ?? 200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

/// Loopback HTTP server recording the Authorization header per path.
class _Recorder {
  _Recorder._(this._server);
  final HttpServer _server;
  final Map<String, String?> seen = {};

  int get port => _server.port;

  static Future<_Recorder> start({String? Function(String path)? redirect}) async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    final recorder = _Recorder._(server);
    server.listen((request) async {
      recorder.seen[request.uri.path] =
          request.headers.value(HttpHeaders.authorizationHeader);
      final to = redirect?.call(request.uri.path);
      if (to != null) {
        request.response
          ..statusCode = HttpStatus.found
          ..headers.set(HttpHeaders.locationHeader, to);
      } else {
        request.response
          ..headers.contentType = ContentType.json
          ..write('{}');
      }
      await request.response.close();
    });
    return recorder;
  }

  Future<void> close() => _server.close(force: true);
}
