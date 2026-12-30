// INV-VERIFY-024-TOPOLOGY: Verifies ApiClient and interceptor wiring keep the platform HTTP adapter and import no dio io adapter.
// Feature 80 FR-015 (BP-NATIVE-TRANSPORT-TRUST-001): the real ApiClient
// transport maps handshake, certificate and connection failures to typed
// unavailable / indeterminate outcomes, forwards the original error
// unchanged, and never turns a trust failure into a success.
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/security/transport_trust.dart';
import 'package:brightpath/core/security/transport_trust_interceptor.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

/// Test-only adapter: replaces the network, never the production adapter.
class _ScriptedAdapter implements HttpClientAdapter {
  _ScriptedAdapter(this.respond);

  final Future<ResponseBody> Function(RequestOptions options) respond;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) => respond(options);

  @override
  void close({bool force = false}) {}
}

Dio _dio(
  TransportTrustMonitor monitor,
  Future<ResponseBody> Function(RequestOptions) respond,
) => Dio(BaseOptions(baseUrl: 'https://api.example.test'))
  ..httpClientAdapter = _ScriptedAdapter(respond)
  ..interceptors.add(TransportTrustInterceptor(monitor));

Future<DioException> _fail(Dio dio) async {
  try {
    await dio.get<dynamic>('/api/v1/health');
  } on DioException catch (e) {
    return e;
  }
  fail('request unexpectedly succeeded');
}

void main() {
  group('FR-015 interceptor mapping', () {
    test('a certificate rejection is UNAVAILABLE / tlsUntrusted', () async {
      final monitor = TransportTrustMonitor();
      final err = await _fail(
        _dio(
          monitor,
          (o) async => throw DioException.badCertificate(requestOptions: o),
        ),
      );
      final r = transportTrustOf(err);
      expect(r.outcome, TransportOutcome.unavailable);
      expect(r.failureClass, TransportFailureClass.tlsUntrusted);
      expect(r.mayMarkSynced, isFalse);
      expect(r.mayServeCachedAsAuthoritative, isFalse);
      expect(err.requestOptions.extra[transportTrustExtraKey], same(r));
      expect(monitor.isUnavailable, isTrue);
      expect(monitor.isTlsUntrusted, isTrue);
    });

    test(
      'a raw handshake failure is a TLS failure, error kept intact',
      () async {
        final monitor = TransportTrustMonitor();
        const handshake = HandshakeException('CERTIFICATE_VERIFY_FAILED');
        final err = await _fail(_dio(monitor, (_) async => throw handshake));
        expect(err.error, same(handshake));
        expect(
          transportTrustOf(err).failureClass,
          TransportFailureClass.tlsUntrusted,
        );
        expect(monitor.isTlsUntrusted, isTrue);
      },
    );

    test(
      'no network is UNAVAILABLE / noNetwork, never offline success',
      () async {
        final monitor = TransportTrustMonitor();
        final err = await _fail(
          _dio(
            monitor,
            (o) async => throw DioException.connectionError(
              requestOptions: o,
              reason: 'offline',
            ),
          ),
        );
        expect(err.type, DioExceptionType.connectionError);
        final r = transportTrustOf(err);
        expect(r.outcome, TransportOutcome.unavailable);
        expect(r.failureClass, TransportFailureClass.noNetwork);
        expect(r.mayMarkSynced, isFalse);
      },
    );

    test(
      'a receive timeout is INDETERMINATE and not shown as unavailable',
      () async {
        final monitor = TransportTrustMonitor();
        final err = await _fail(
          _dio(
            monitor,
            (o) async => throw DioException.receiveTimeout(
              timeout: const Duration(seconds: 1),
              requestOptions: o,
            ),
          ),
        );
        final r = transportTrustOf(err);
        expect(r.outcome, TransportOutcome.indeterminate);
        expect(r.mayMarkSynced, isFalse);
        expect(monitor.value?.outcome, TransportOutcome.indeterminate);
        expect(monitor.isUnavailable, isFalse);
      },
    );

    test('an HTTP error status proves TLS succeeded (trusted)', () async {
      final monitor = TransportTrustMonitor()
        ..recordFailure(
          const TransportTrustResult(
            TransportOutcome.unavailable,
            TransportFailureClass.noNetwork,
          ),
        );
      final err = await _fail(
        _dio(monitor, (_) async => ResponseBody.fromString('{}', 401)),
      );
      expect(err.type, DioExceptionType.badResponse);
      expect(transportTrustOf(err).outcome, TransportOutcome.trusted);
      expect(monitor.value?.outcome, TransportOutcome.trusted);
    });

    test('a verified response clears the unavailable state', () async {
      final monitor = TransportTrustMonitor()
        ..recordFailure(
          const TransportTrustResult(
            TransportOutcome.unavailable,
            TransportFailureClass.tlsUntrusted,
          ),
        );
      final dio = _dio(
        monitor,
        (_) async => ResponseBody.fromString(
          '{}',
          200,
          headers: {
            Headers.contentTypeHeader: [Headers.jsonContentType],
          },
        ),
      );
      await dio.get<dynamic>('/api/v1/health');
      expect(monitor.isUnavailable, isFalse);
      expect(monitor.value?.outcome, TransportOutcome.trusted);
    });

    test(
      'transportTrustOf classifies errors that bypassed the interceptor',
      () {
        final r = transportTrustOf(
          DioException.badCertificate(
            requestOptions: RequestOptions(path: '/x'),
          ),
        );
        expect(r.failureClass, TransportFailureClass.tlsUntrusted);
      },
    );
  });

  test('ApiClient installs the interceptor first and shares its monitor', () {
    final monitor = TransportTrustMonitor();
    final client = ApiClient(trustMonitor: monitor);
    // Dio itself pre-installs ImplyContentTypeInterceptor; the transport trust
    // classifier must be the first interceptor BrightPath adds, ahead of auth.
    final installed = client.dio.interceptors
        .where((i) => i.runtimeType.toString() != 'ImplyContentTypeInterceptor')
        .toList();
    final first = installed.first;
    expect(first, isA<TransportTrustInterceptor>());
    expect((first as TransportTrustInterceptor).monitor, same(monitor));
    expect(client.trustMonitor, same(monitor));
    expect(activePinPolicy, PinPolicy.disabled);
  });

  test('ApiClient source keeps the unmodified platform adapter', () {
    final source = File('lib/core/api/api_client.dart').readAsStringSync();
    // The client wires the trust interceptor from its own module.
    expect(
      source,
      contains("import '../security/transport_trust_interceptor.dart';"),
    );
    final interceptor = File(
      'lib/core/security/transport_trust_interceptor.dart',
    ).readAsStringSync();
    for (final text in [source, interceptor]) {
      expect(text.contains('httpClientAdapter'), isFalse);
      expect(text.contains('package:dio/io.dart'), isFalse);
      expect(text.contains('onBadCertificate'), isFalse);
      expect(text.contains('HttpOverrides'), isFalse);
      expect(text.contains('SecurityContext'), isFalse);
      expect(
        text.contains(
          'badCertificate'
          'Callback',
        ),
        isFalse,
      );
    }
  });
}
