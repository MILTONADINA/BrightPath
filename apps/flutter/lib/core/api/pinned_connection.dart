import 'dart:io';
import 'package:flutter/foundation.dart';
import '../security/certificate_pinner.dart';

/// Opens the TLS socket for a connection. Injectable so the pin enforcement
/// below can be exercised without real network I/O.
typedef SecureConnector = Future<SecureSocket> Function(
  String host,
  int port,
  bool Function(X509Certificate certificate) onBadCertificate,
);

/// Evaluates the certificate a completed handshake used. Returns `null` to
/// allow, or a rejection reason.
typedef PeerPinCheck = String? Function(
    X509Certificate? certificate, String host,);

/// Decides what to do with a certificate the system trust store REJECTED
/// (expired, wrong host, unknown CA, MITM).
///
/// Debug/profile: allowed, so local dev servers and proxy tools work.
/// Release: never allowed. Pinning is an *addition* to chain validation, not a
/// replacement for it, so a pin match must not resurrect a chain the platform
/// already refused.
bool allowUnauthenticatedCertificate(String host,
    {bool releaseMode = kReleaseMode,}) {
  if (!releaseMode) {
    debugPrint(
        '[ApiClient] Dev build: allowing unauthenticated certificate for $host',);
    return true;
  }
  debugPrint(
      '[ApiClient] REJECTED $host — certificate rejected by the system trust store',);
  return false;
}

/// Default connector: a real TLS handshake.
Future<SecureSocket> connectSecureSocket(
  String host,
  int port,
  bool Function(X509Certificate certificate) onBadCertificate,
) =>
    SecureSocket.connect(host, port, onBadCertificate: onBadCertificate);

/// Builds an [HttpClient.connectionFactory] connection for [uri] and enforces
/// certificate pinning on the certificate the handshake ACTUALLY completed
/// with.
///
/// The bad-certificate callbacks alone cannot do this: dart:io only invokes
/// them for certificates that failed system-trust authentication, so a
/// CA-trusted certificate (including one issued by a CA an attacker installed
/// on the device) never reaches them. Checking `peerCertificate` after the
/// handshake is what makes an enabled pin actually bind.
///
/// The pin is evaluated against [uri]'s host — the host the caller asked for —
/// so a proxy or interceptor terminating TLS in front of the API is rejected.
Future<ConnectionTask<Socket>> openPinnedConnection(
  Uri uri,
  String? proxyHost,
  int? proxyPort, {
  SecureConnector connect = connectSecureSocket,
  PeerPinCheck peerCheck = CertificatePinner.peerRejectionReason,
  bool releaseMode = kReleaseMode,
}) async {
  final socket = await connect(
    proxyHost ?? uri.host,
    proxyPort ?? uri.port,
    (_) => allowUnauthenticatedCertificate(uri.host, releaseMode: releaseMode),
  );

  // Enforce the pin against the certificate the handshake ACTUALLY used. The
  // bad-certificate callback above cannot do this: dart:io invokes it only for
  // certificates the system trust store already rejected, so a CA-trusted but
  // unpinned certificate — including one from a CA an attacker provisioned on
  // the device — never reached it while pinning was "enabled".
  //
  // Evaluated against uri.host, not the proxy host, so a TLS-terminating proxy
  // in front of the API is rejected rather than pinned to its own certificate.
  final rejection = peerCheck(socket.peerCertificate, uri.host);
  if (rejection != null) {
    // Destroy before throwing: an un-destroyed socket leaks the connection and
    // leaves the peer believing the session is live.
    socket.destroy();
    throw HandshakeException('Certificate pinning failure: $rejection');
  }

  return ConnectionTask.fromSocket<Socket>(
    Future<Socket>.value(socket),
    socket.destroy,
  );
}
