// Feature 80 FR-015 / US-80.5 (BP-NATIVE-TRANSPORT-TRUST-001): wires the
// typed transport-trust outcomes into the real Dio transport.
//
// The interceptor never changes how a connection is verified. Dio keeps its
// unmodified platform adapter, so certificate chain, hostname and validity
// decisions stay with the device trust store. This file only observes what
// the platform decided and records it as a typed outcome:
//
// * a TLS rejection or missing network is UNAVAILABLE (nothing reached the
//   server; the caller keeps its pending intent);
// * a failure whose server-side effect is unknown is INDETERMINATE and must
//   be reconciled, never assumed to have succeeded or failed;
// * any outcome other than TRUSTED is never an offline success and never a
//   licence to serve cached data as authoritative.
//
// The original DioException is forwarded unchanged (same type, same error),
// so existing retry, auth-refresh and outbox code keeps its behaviour; the
// typed result rides on RequestOptions.extra and on [TransportTrustMonitor].
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import 'transport_trust.dart';

/// RequestOptions.extra key that carries the typed [TransportTrustResult].
const String transportTrustExtraKey = 'brightpath.transport_trust';

/// The typed outcome of a failed request, from the interceptor or, when the
/// error never passed through it, by classifying the error directly.
TransportTrustResult transportTrustOf(DioException error) {
  final recorded = error.requestOptions.extra[transportTrustExtraKey];
  if (recorded is TransportTrustResult) return recorded;
  return classifyTransportError(error);
}

/// Latest app-wide transport-trust state for presentation only.
///
/// `null` means no request has completed yet. The value is local UI state:
/// it is never sent to the server and never grants or denies authority.
class TransportTrustMonitor extends ValueNotifier<TransportTrustResult?> {
  TransportTrustMonitor() : super(null);

  static const TransportTrustResult _trusted = TransportTrustResult(
    TransportOutcome.trusted,
  );

  /// A verified response arrived (any HTTP status, TLS succeeded).
  void recordTrusted() {
    if (value?.outcome != TransportOutcome.trusted) value = _trusted;
  }

  void recordFailure(TransportTrustResult result) {
    if (value?.outcome == result.outcome &&
        value?.failureClass == result.failureClass) {
      return;
    }
    value = result;
  }

  /// True while the latest attempt could not reach a verified server.
  bool get isUnavailable => value?.outcome == TransportOutcome.unavailable;

  /// True while the latest attempt failed TLS verification specifically.
  bool get isTlsUntrusted =>
      value?.failureClass == TransportFailureClass.tlsUntrusted;
}

/// Maps Dio handshake, certificate and connection failures to typed
/// transport-trust outcomes without altering the request or the error.
class TransportTrustInterceptor extends Interceptor {
  TransportTrustInterceptor([TransportTrustMonitor? monitor])
    : monitor = monitor ?? TransportTrustMonitor();

  final TransportTrustMonitor monitor;

  @override
  void onResponse(
    Response<dynamic> response,
    ResponseInterceptorHandler handler,
  ) {
    monitor.recordTrusted();
    handler.next(response);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    final result = classifyTransportError(err);
    err.requestOptions.extra[transportTrustExtraKey] = result;
    if (result.outcome == TransportOutcome.trusted) {
      // An HTTP error status still proves the platform verified the server.
      monitor.recordTrusted();
    } else {
      monitor.recordFailure(result);
    }
    handler.next(err);
  }
}
