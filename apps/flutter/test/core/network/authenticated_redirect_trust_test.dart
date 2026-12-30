// ADR-012 4.6 with feature 80 FR-015: a redirect followed to another origin goes
// out bare (no credential), but its transport outcome must still reach the shared
// trust monitor. A certificate failure on the foreign hop is a trust failure the
// app shows; following the redirect ourselves must not hide it.
import 'dart:typed_data';

import 'package:brightpath/core/network/authenticated_redirect_follow.dart';
import 'package:brightpath/core/security/transport_trust.dart';
import 'package:brightpath/core/security/transport_trust_interceptor.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

class _ScriptedAdapter implements HttpClientAdapter {
  _ScriptedAdapter(this.respond);

  final Future<ResponseBody> Function(RequestOptions options) respond;
  final List<RequestOptions> seen = [];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    seen.add(options);
    return respond(options);
  }

  @override
  void close({bool force = false}) {}
}

/// The transport as the follower sees it: the trust interceptor and an adapter.
/// No AuthInterceptor: the follower is called directly with the 3xx response.
({Dio dio, _ScriptedAdapter adapter}) _transport(
  TransportTrustMonitor monitor,
  Future<ResponseBody> Function(RequestOptions) respond,
) {
  final adapter = _ScriptedAdapter(respond);
  final dio = Dio(
    BaseOptions(baseUrl: 'https://api.example.test', followRedirects: false),
  )
    ..httpClientAdapter = adapter
    ..interceptors.add(TransportTrustInterceptor(monitor));
  return (dio: dio, adapter: adapter);
}

Response<dynamic> _redirect(Dio dio, String location) => Response<dynamic>(
      requestOptions: RequestOptions(
        path: '/api/v1/auth/native/session/bind',
        baseUrl: dio.options.baseUrl,
        method: 'GET',
        headers: {'Authorization': 'Bearer ${'t'.padRight(12, 'x')}'},
      ),
      statusCode: 303,
      headers: Headers.fromMap({
        'location': [location],
      }),
    );

void main() {
  test(
      'a certificate failure on a foreign redirect hop is recorded by the shared '
      'trust monitor', () async {
    final monitor = TransportTrustMonitor();
    final transport = _transport(
      monitor,
      (o) async => throw DioException.badCertificate(requestOptions: o),
    );

    await expectLater(
      followAuthenticatedRedirect(
        transport.dio,
        _redirect(transport.dio, 'https://other.example.test/landing'),
      ),
      throwsA(isA<DioException>()),
    );

    expect(monitor.isTlsUntrusted, isTrue);
    expect(monitor.value?.outcome, TransportOutcome.unavailable);
    // Still bare: the foreign hop carried no credential.
    expect(transport.adapter.seen, hasLength(1));
    expect(transport.adapter.seen.single.uri.host, 'other.example.test');
    expect(
      transport.adapter.seen.single.headers.keys
          .map((k) => k.toLowerCase())
          .contains('authorization'),
      isFalse,
    );
  });

  test('a foreign redirect hop that answers is recorded as trusted', () async {
    final monitor = TransportTrustMonitor();
    final transport = _transport(
      monitor,
      (o) async => ResponseBody.fromString('ok', 200),
    );

    final followed = await followAuthenticatedRedirect(
      transport.dio,
      _redirect(transport.dio, 'https://other.example.test/landing'),
    );

    expect(followed?.statusCode, 200);
    expect(monitor.value?.outcome, TransportOutcome.trusted);
  });
}
