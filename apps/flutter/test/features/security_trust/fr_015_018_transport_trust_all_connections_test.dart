// Feature 80 rows FR-015..FR-018 (BP-NATIVE-TRANSPORT-TRUST-001): the
// remaining production connections.
//
// fr_015_018_native_transport_trust_row_proof_test.dart proves the ApiClient
// Dio and the file-capability byte transfer. FR-015 says EVERY backend and
// provider connection, so this file drives the other shipped Dio instances
// against a REAL loopback TLS server presenting a freshly generated
// self-signed (normally invalid) certificate:
// * lib/core/auth/native_session_binding.dart (isolated revoke Dio,
//   capabilityOnlyTransport, used by GeneratedNativeSessionPort);
// * lib/core/services/file_upload_http.dart:14 (presigned Storage PUT Dio);
// and proves the shared offline policy (lib/core/offline/offline_error.dart)
// never treats a TLS rejection as "no network", so no read fallback can serve
// cached data as authoritative after a trust failure.
//
// The server answers every request with a body that WOULD be a success
// (REVOKED/REVOKED), so a client that skipped chain validation would observe
// an acknowledgement and fail these tests.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/generated_native_session_port.dart';
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_binding.dart';
import 'package:brightpath/core/offline/offline_error.dart';
import 'package:brightpath/core/offline/pull/sync_api_error.dart';
import 'package:brightpath/core/security/transport_trust.dart';
import 'package:brightpath/core/security/transport_trust_interceptor.dart';
import 'package:brightpath/core/services/file_upload_http.dart';
import 'package:brightpath/core/services/file_upload_models.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

const _req = 'BP-NATIVE-TRANSPORT-TRUST-001';

late HttpServer _server;
late Directory _tmp;
var _requestsServed = 0;

Future<void> _startUntrustedTlsServer() async {
  _tmp = await Directory.systemTemp.createTemp('bp_tls_all_conn_');
  final key = '${_tmp.path}/key.pem';
  final cert = '${_tmp.path}/cert.pem';
  final gen = await Process.run('openssl', [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes', //
    '-keyout', key, '-out', cert, '-days', '1', //
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost',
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
        ..write(
          jsonEncode({
            'success': true,
            'data': {'status': 'REVOKED', 'providerRevocation': 'REVOKED'},
          }),
        )
        ..close();
    },
    onError: (Object _) {},
  );
}

String _base() => 'https://localhost:${_server.port}';

void main() {
  setUpAll(_startUntrustedTlsServer);
  tearDownAll(() async {
    await _server.close(force: true);
    await _tmp.delete(recursive: true);
  });
  setUp(() => _requestsServed = 0);

  test(
    '$_req FR-015 the isolated native-logout revoke connection refuses a '
    'normally invalid certificate: the outcome is INDETERMINATE (pending '
    'tombstone), never an acknowledged revocation, and nothing is sent',
    () async {
      // The real isolated capability transport over the real dart:io adapter.
      final port = GeneratedNativeSessionPort(
        authenticated: Dio(),
        authority: NativeSessionAuthority(appSecureStorage),
        isOnline: () => true,
        capabilityTransport: () => capabilityOnlyTransport(baseUrl: _base()),
      );
      final binding = jsonEncode({
        'sessionId': '00000000-0000-4000-8000-000000000001',
        'capability': 'cap',
      });
      final ack = await port.revokeWithCapability(binding);
      expect(ack, RevocationAck.indeterminate);
      expect(_requestsServed, 0, reason: 'no request may cross a bad chain');
    },
  );

  test(
    '$_req FR-015 the presigned Storage PUT connection (provider) refuses a '
    'normally invalid certificate and reports a typed UNAVAILABLE '
    'tlsUntrusted failure, never an uploaded file',
    () async {
      final file = File('${_tmp.path}/bytes.bin')..writeAsBytesSync([1, 2, 3]);
      final http =
          FileUploadHttp(ApiClient(trustMonitor: TransportTrustMonitor()));
      Object? thrown;
      try {
        await http.putToStorage(
          presignedUrl: '${_base()}/storage/v1/object/upload/sign/x',
          file: file,
          mimeType: 'application/octet-stream',
          preserveDioException: true,
        );
      } catch (e) {
        thrown = e;
      }
      expect(thrown, isA<DioException>());
      final err = thrown! as DioException;
      expect(err.response, isNull);
      final r = transportTrustOf(err);
      expect(r.outcome, TransportOutcome.unavailable);
      expect(r.failureClass, TransportFailureClass.tlsUntrusted);
      expect(r.mayMarkSynced, isFalse);
      expect(_requestsServed, 0);
      expect(thrown, isNot(isA<FileUploadException>()));
    },
  );

  test(
    '$_req FR-015 a real platform TLS rejection is not "offline": the shared '
    'offline policy refuses to serve cache for it, and the sync envelope '
    'carries no server status that could lock or authorise anything',
    () async {
      final client = ApiClient(trustMonitor: TransportTrustMonitor());
      DioException? err;
      try {
        await client.dio.get<Object?>('${_base()}/api/v1/sync/offline-pack');
      } on DioException catch (e) {
        err = e;
      }
      expect(err, isNotNull, reason: 'an invalid chain was accepted');
      expect(
        isOfflineDioException(err!),
        isFalse,
        reason: 'cached data must never answer a trust failure',
      );
      expect(isOfflineDioError(err), isFalse);
      final sync = SyncApiError.fromDio(err);
      expect(sync.status, isNull);
      expect(sync.code, isNull);
      expect(sync.locks, isFalse);
      expect(sync.demandsFullResync, isFalse);
      expect(transportTrustOf(err).mayServeCachedAsAuthoritative, isFalse);
      expect(_requestsServed, 0);
    },
  );

  test(
    '$_req FR-016 FR-017 with no accepted pin ADR, no connection in this '
    'build carries an application certificate callback or pin: every client '
    'above refused the bad chain through the platform verdict alone',
    () async {
      expect(activePinPolicy, PinPolicy.disabled);
      final client = ApiClient(trustMonitor: TransportTrustMonitor());
      DioException? err;
      try {
        await client.dio.get<Object?>('${_base()}/api/v1/health');
      } on DioException catch (e) {
        err = e;
      }
      expect(err, isNotNull);
      final platformVerdict = err!.type == DioExceptionType.badCertificate ||
          err.error is HandshakeException ||
          err.error is TlsException;
      expect(platformVerdict, isTrue, reason: '${err.type} ${err.error}');
    },
  );

  test(
    'NOT_PROVEN: $_req FR-018 signed Android/iOS target-artifact device lab '
    'and the accepted mobile transport-trust/rotation ADR; the device cases '
    'are fail-closed: without lab endpoints they SKIP, never pass',
    () {
      // This host build has no device-lab endpoints, so the device matrix
      // cannot have produced a pass here.
      const labDefines = [
        String.fromEnvironment('BP_TLS_INVALID_CHAIN_URL'),
        String.fromEnvironment('BP_TLS_WRONG_HOST_URL'),
        String.fromEnvironment('BP_TLS_EXPIRED_URL'),
        String.fromEnvironment('BP_LAB_ROOT_SIGNAL'),
        String.fromEnvironment('BP_LAB_DISTRIBUTION_CHANNEL'),
      ];
      expect(labDefines.every((d) => d.isEmpty), isTrue);
      for (final path in [
        'integration_test/native_transport_trust_test.dart',
        'integration_test/native_target_artifact_matrix_test.dart',
      ]) {
        final src = File(path).readAsStringSync();
        expect(src.contains('skip: '), isTrue, reason: path);
        expect(src.contains('IntegrationTestWidgetsFlutterBinding'), isTrue);
      }
      // Rotated/compromised trust material has nothing to rotate while the
      // only pin policy is disabled (FR-016).
      expect(PinPolicy.values, [PinPolicy.disabled]);
    },
  );
}
