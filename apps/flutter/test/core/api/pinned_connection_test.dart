// Tests for the post-handshake pin enforcement used by ApiClient's
// HttpClient.connectionFactory.
//
// The defect these cover: the factory used to `return
// ConnectionTask.fromSocket(...)` with no look at `socket.peerCertificate`.
// Pinning therefore only ran from the bad-certificate callbacks, which dart:io
// invokes exclusively for certificates the system trust store REJECTED. A
// certificate signed by any CA the device trusts (enterprise MDM, compromised
// public CA) sailed straight through while pinning was "enabled".
//
// No sockets are opened: a fake SecureSocket supplies the peer certificate.
library;

import 'dart:async';
import 'dart:io';

import 'package:brightpath/core/api/pinned_connection.dart';
import 'package:brightpath/core/security/certificate_pinner.dart';
import 'package:flutter_test/flutter_test.dart';

import '../security/pin_fixtures.dart';

const String _apiHost = 'brightpath-backend-delta.vercel.app';
final Uri _apiUri = Uri.parse('https://$_apiHost/api/v1/students');

PinConfig get _enabledConfig => PinConfig(
      enabled: true,
      host: _apiHost,
      pins: <String>{certASpkiPin},
    );

/// Fake TLS socket: reports a controlled peer certificate and records
/// destruction. Any other member access throws, so an unexpected interaction
/// is loud rather than silent.
class _FakeSecureSocket implements SecureSocket {
  _FakeSecureSocket(this._certificate);

  final X509Certificate? _certificate;
  bool destroyed = false;

  @override
  X509Certificate? get peerCertificate => _certificate;

  @override
  void destroy() => destroyed = true;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Records what the connector was asked to dial.
class _RecordingConnector {
  _RecordingConnector(this.socket);

  final _FakeSecureSocket socket;
  String? host;
  int? port;
  bool Function(X509Certificate)? onBadCertificate;
  int calls = 0;

  Future<SecureSocket> call(
    String host,
    int port,
    bool Function(X509Certificate) onBadCertificate,
  ) async {
    calls++;
    this.host = host;
    this.port = port;
    this.onBadCertificate = onBadCertificate;
    return socket;
  }
}

void main() {
  tearDown(() => CertificatePinner.debugConfigOverride = null);

  group('openPinnedConnection — pinning enabled', () {
    setUp(() => CertificatePinner.debugConfigOverride = _enabledConfig);

    test(
        'REGRESSION: rejects and destroys a handshake that completed with a '
        'CA-trusted but unpinned certificate', () async {
      final socket = _FakeSecureSocket(FakeX509Certificate(certCPem));
      final connector = _RecordingConnector(socket);

      await expectLater(
        openPinnedConnection(_apiUri, null, null, connect: connector.call),
        throwsA(isA<HandshakeException>().having(
          (e) => e.message,
          'message',
          contains('pinning failure'),
        )),
      );

      expect(connector.calls, 1, reason: 'the handshake did happen');
      expect(socket.destroyed, isTrue,
          reason: 'the rejected socket must not be left open');
    });

    test('REGRESSION: rejects when the handshake exposed no certificate',
        () async {
      final socket = _FakeSecureSocket(null);

      await expectLater(
        openPinnedConnection(_apiUri, null, null,
            connect: _RecordingConnector(socket).call),
        throwsA(isA<HandshakeException>()),
      );
      expect(socket.destroyed, isTrue);
    });

    test('PRESERVATION: returns the socket for the pinned certificate',
        () async {
      final socket = _FakeSecureSocket(FakeX509Certificate(certAPem));
      final connector = _RecordingConnector(socket);

      final task = await openPinnedConnection(_apiUri, null, null,
          connect: connector.call);

      expect(identical(await task.socket, socket), isTrue);
      expect(socket.destroyed, isFalse);
      expect(connector.host, _apiHost);
      expect(connector.port, 443);
    });

    test('PRESERVATION: a renewal reusing the pinned key still connects',
        () async {
      final socket = _FakeSecureSocket(FakeX509Certificate(certBPem));

      final task = await openPinnedConnection(_apiUri, null, null,
          connect: _RecordingConnector(socket).call);

      expect(identical(await task.socket, socket), isTrue);
      expect(socket.destroyed, isFalse);
    });

    test('PRESERVATION: other hosts are not pinned', () async {
      final socket = _FakeSecureSocket(FakeX509Certificate(certCPem));

      final task = await openPinnedConnection(
        Uri.parse('https://xyz.supabase.co/auth/v1/token'),
        null,
        null,
        connect: _RecordingConnector(socket).call,
      );

      expect(identical(await task.socket, socket), isTrue);
      expect(socket.destroyed, isFalse);
    });

    test('the pin is evaluated against the requested host, not the proxy',
        () async {
      // A proxy terminating TLS in front of the API presents its own
      // certificate; the request is still for the pinned host, so it must fail.
      final socket = _FakeSecureSocket(FakeX509Certificate(certCPem));
      final connector = _RecordingConnector(socket);

      await expectLater(
        openPinnedConnection(_apiUri, 'proxy.internal', 8080,
            connect: connector.call),
        throwsA(isA<HandshakeException>()),
      );

      expect(connector.host, 'proxy.internal');
      expect(connector.port, 8080);
      expect(socket.destroyed, isTrue);
    });

    test('the cancel hook tears the socket down', () async {
      final socket = _FakeSecureSocket(FakeX509Certificate(certAPem));

      final task = await openPinnedConnection(_apiUri, null, null,
          connect: _RecordingConnector(socket).call);
      task.cancel();

      expect(socket.destroyed, isTrue);
    });
  });

  group('openPinnedConnection — pinning deferred (production default)', () {
    test('any chain-validated certificate connects', () async {
      final socket = _FakeSecureSocket(FakeX509Certificate(certCPem));

      final task = await openPinnedConnection(_apiUri, null, null,
          connect: _RecordingConnector(socket).call);

      expect(CertificatePinner.isPinningEnabled, isFalse);
      expect(identical(await task.socket, socket), isTrue);
      expect(socket.destroyed, isFalse);
    });
  });

  group('allowUnauthenticatedCertificate', () {
    test('PRESERVATION: dev/profile builds accept an unauthenticated cert',
        () {
      // Local dev servers and Charles/mitmproxy must keep working.
      expect(allowUnauthenticatedCertificate(_apiHost, releaseMode: false),
          isTrue);
    });

    test('release builds never accept one', () {
      // Pinning is an addition to chain validation, not a replacement: a
      // certificate the system trust store refused stays refused.
      expect(allowUnauthenticatedCertificate(_apiHost, releaseMode: true),
          isFalse);
    });

    test('the connector receives that same gate', () async {
      final socket = _FakeSecureSocket(FakeX509Certificate(certAPem));
      final connector = _RecordingConnector(socket);

      await openPinnedConnection(_apiUri, null, null,
          connect: connector.call, releaseMode: true);

      expect(connector.onBadCertificate, isNotNull);
      expect(connector.onBadCertificate!(FakeX509Certificate(certAPem)), isFalse,
          reason: 'release must reject a cert the trust store rejected');
    });
  });
}
