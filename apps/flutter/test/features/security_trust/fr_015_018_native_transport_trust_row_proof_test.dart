// INV-VERIFY-024-TOPOLOGY: Verifies ApiClient wiring keeps the platform HTTP adapter and installs no custom httpClientAdapter.
// Feature 80 rows FR-015, FR-016, FR-017 and FR-018
// (BP-NATIVE-TRANSPORT-TRUST-001) row proofs.
//
// Implementation under test:
// * lib/core/api/api_client.dart:34-49 builds Dio with its unmodified platform
//   adapter (no custom HttpClient, SecurityContext or certificate callback) and
//   installs TransportTrustInterceptor first.
// * lib/core/security/transport_trust_interceptor.dart:85-95 classifies every
//   failure; lib/core/security/transport_trust.dart:57-70 maps platform TLS
//   rejections (HandshakeException / TlsException / CertificateException or
//   DioExceptionType.badCertificate) to UNAVAILABLE / tlsUntrusted, which can
//   never mark the outbox synced or serve cache as authoritative (:43-47).
// * lib/core/security/transport_trust.dart:15-18 is the only pin policy:
//   PinPolicy.disabled (O-80-4: no accepted mobile transport-trust ADR yet).
//
// The connection proofs open a REAL loopback TLS server presenting a freshly
// generated self-signed (normally invalid) certificate, and connect through the
// production Dio instances. Only the server is test-owned; the client adapter,
// trust store and classification are the shipped code.
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/security/transport_trust.dart';
import 'package:brightpath/core/security/transport_trust_interceptor.dart';
import 'package:brightpath/features/files/data/file_reservation_dio_transport.dart';
import 'package:brightpath/features/files/data/file_upload_capability.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

const _req = 'BP-NATIVE-TRANSPORT-TRUST-001';

/// Every Dart source file that ships in the app.
List<File> _libSources() => Directory('lib')
    .listSync(recursive: true)
    .whereType<File>()
    .where((f) => f.path.endsWith('.dart'))
    .toList()
  ..sort((a, b) => a.path.compareTo(b.path));

/// Tokens that would replace, widen or bypass platform chain/hostname
/// validation. Split literals keep this file itself out of source guards.
final _bypassTokens = <String>[
  'badCertificate' 'Callback',
  'onBadCertificate',
  'validateCertificate',
  'HttpOverrides',
  'SecurityContext',
  'createHttpClient',
  'onHttpClientCreate',
  'setTrustedCertificates',
  'IOHttpClientAdapter',
];

late HttpServer _server;
late Directory _tmp;
var _requestsServed = 0;

Future<void> _startUntrustedTlsServer() async {
  _tmp = await Directory.systemTemp.createTemp('bp_tls_row_proof_');
  final key = '${_tmp.path}/key.pem';
  final cert = '${_tmp.path}/cert.pem';
  final gen = await Process.run('openssl', [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-keyout',
    key,
    '-out',
    cert,
    '-days',
    '1',
    '-subj',
    '/CN=localhost',
    '-addext',
    'subjectAltName=DNS:localhost',
  ]);
  expect(gen.exitCode, 0, reason: '${gen.stderr}');
  final ctx = SecurityContext()
    ..useCertificateChain(cert)
    ..usePrivateKey(key);
  _server = await HttpServer.bindSecure(InternetAddress.loopbackIPv4, 0, ctx);
  _server.listen(
    (request) {
      _requestsServed++;
      request.response
        ..statusCode = 200
        ..headers.contentType = ContentType.json
        ..write('{"ok":true}')
        ..close();
    },
    onError: (Object _) {},
  );
}

Uri _url(String path) => Uri.parse('https://localhost:${_server.port}$path');

Future<DioException> _expectFailure(Future<Object?> Function() call) async {
  try {
    await call();
  } on DioException catch (e) {
    return e;
  }
  fail('an invalid certificate chain was accepted');
}

void main() {
  setUpAll(_startUntrustedTlsServer);
  tearDownAll(() async {
    await _server.close(force: true);
    await _tmp.delete(recursive: true);
  });
  setUp(() => _requestsServed = 0);

  test(
    '$_req FR-015 the production ApiClient Dio keeps platform chain and '
    'hostname validation: a normally invalid certificate is refused and '
    'yields a typed UNAVAILABLE tlsUntrusted outcome, never a response, an '
    'offline success or a cached authoritative answer',
    () async {
      final monitor = TransportTrustMonitor();
      final client = ApiClient(trustMonitor: monitor);
      final err = await _expectFailure(
        () => client.dio.getUri<Object?>(_url('/api/v1/health')),
      );
      final r = transportTrustOf(err);
      expect(r.outcome, TransportOutcome.unavailable);
      expect(r.failureClass, TransportFailureClass.tlsUntrusted);
      expect(r.mayMarkSynced, isFalse);
      expect(r.mayServeCachedAsAuthoritative, isFalse);
      expect(r.messageKey, 'security.tls_untrusted');
      expect(err.response, isNull);
      expect(monitor.isUnavailable, isTrue);
      expect(monitor.isTlsUntrusted, isTrue);
      expect(_requestsServed, 0, reason: 'no request may cross a bad chain');
    },
  );

  test(
    '$_req FR-015 the production storage-capability Dio (provider '
    'connection) also refuses a normally invalid certificate',
    () async {
      final transfer = DirectFileByteTransfer();
      Object? thrown;
      try {
        await transfer.put(
          FileUploadCapability(
            uri: _url('/storage/v1/object/x'),
            expiresAt: DateTime.now().add(const Duration(minutes: 5)),
          ),
          Uint8List.fromList([1, 2, 3]),
          'application/octet-stream',
        );
      } catch (e) {
        thrown = e;
      }
      expect(thrown, isA<FileTransferFailed>());
      expect((thrown! as FileTransferFailed).statusCode, isNull);
      expect(_requestsServed, 0);
    },
  );

  test(
    '$_req FR-015 FR-017 no shipped source replaces, widens or bypasses '
    'platform certificate or hostname validation for any connection',
    () {
      final offenders = <String>[];
      for (final f in _libSources()) {
        final text = f.readAsStringSync();
        for (final t in _bypassTokens) {
          if (text.contains(t)) offenders.add('${f.path}: $t');
        }
      }
      expect(offenders, isEmpty);
      final pubspec = File('pubspec.yaml').readAsStringSync();
      for (final pkg in ['certificate_pinning', 'ssl_pinning', 'http_proxy']) {
        expect(pubspec.contains(pkg), isFalse, reason: pkg);
      }
    },
  );

  test(
    '$_req FR-016 pinning stays disabled pending the accepted mobile '
    'transport-trust ADR: the only policy is disabled, no shipped transport '
    'imports the inert pin evaluator and no fingerprint literal ships',
    () {
      expect(activePinPolicy, PinPolicy.disabled);
      expect(PinPolicy.values, [PinPolicy.disabled]);
      // O-80-4 decided: no transport-trust ADR before a native profile.
      final adrs = Directory('../../docs/architecture/ADR')
          .listSync()
          .map((e) => e.path.toLowerCase())
          .where((p) => p.contains('pin') || p.contains('transport-trust'));
      expect(adrs, isEmpty, reason: 'an ADR now exists: re-review FR-016');
      final pinFiles = {'pin_evaluator.dart', 'certificate_pinner_hash.dart'};
      final spkiLiteral = RegExp(r'''['"](sha256/)?[A-Za-z0-9+/]{43}=['"]''');
      final offenders = <String>[];
      for (final f in _libSources()) {
        final name = f.uri.pathSegments.last;
        final text = f.readAsStringSync();
        if (!pinFiles.contains(name) && !name.startsWith('spki_')) {
          for (final p in pinFiles) {
            if (text.contains(p)) offenders.add('${f.path} imports $p');
          }
        }
        if (spkiLiteral.hasMatch(text)) offenders.add('${f.path}: pin literal');
      }
      expect(offenders, isEmpty);
    },
  );

  test(
    '$_req FR-017 an invalid chain is never accepted by a callback: the '
    'refusal is the platform verdict before any request is sent, and no '
    'invalid-chain callback exists to be counted as pinning',
    () async {
      final client = ApiClient(trustMonitor: TransportTrustMonitor());
      final err = await _expectFailure(
        () => client.dio.getUri<Object?>(_url('/api/v1/health')),
      );
      final platformVerdict = err.type == DioExceptionType.badCertificate ||
          err.error is HandshakeException ||
          err.error is TlsException;
      expect(platformVerdict, isTrue, reason: '${err.type} ${err.error}');
      expect(_requestsServed, 0);
      final api = File('lib/core/api/api_client.dart').readAsStringSync();
      expect(api.contains('httpClientAdapter'), isFalse);
    },
  );

  test(
    '$_req FR-018 NOT_PROVEN (requires signed Android and iOS target '
    'artifacts on devices for the hostname/chain/expiry/rotation/compromise, '
    'store-outage, biometric, root/jailbreak, signing, rollback and recovery '
    'matrix; integration_test runs only on a device with a native profile, '
    'which is not enabled)',
    () {
      // What IS true in this build: local signals grant nothing.
      for (final b in BiometricResult.values) {
        final d = decideBiometric(b);
        expect(d.grantsServerAuthority, isFalse, reason: '$b');
        expect(d.offerPassword, isTrue, reason: '$b');
      }
      for (final s in DeviceIntegritySignal.values) {
        final n = DeviceIntegrityNotice(s);
        expect(n.grantsAccess || n.deniesAccess, isFalse, reason: '$s');
      }
      const claim = DistributionClaim(channel: 'sideload', signingOk: false);
      expect(claim.grantsAuthority || claim.grantsAvailability, isFalse);
    },
  );
}
