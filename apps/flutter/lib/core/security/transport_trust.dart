// Feature 80 (FR-015..FR-019, US-80.5): typed transport-trust outcomes.
//
// The app uses the unmodified platform certificate and hostname validation
// for every connection. This file only classifies what the platform decided:
// a TLS failure is a typed UNAVAILABLE outcome (never an offline success and
// never a cached authoritative response), and a transport error whose effect
// on the server is unknown is INDETERMINATE. Pinning stays DISABLED until an
// accepted mobile transport-trust ADR (O-80-4). Biometric, device-integrity
// and distribution signals are local presentation inputs only: none of them
// grants server authority, telemetry permission or availability.
import 'dart:io';

import 'package:dio/dio.dart';

/// Pin policy: the only value until an accepted ADR names trust material.
enum PinPolicy { disabled }

const PinPolicy activePinPolicy = PinPolicy.disabled;

/// What a request attempt means for the caller.
enum TransportOutcome {
  /// The platform validated the chain and hostname; a response arrived.
  trusted,

  /// The platform rejected the chain or hostname, or there is no network.
  /// Nothing was sent; the outbox keeps the pending intent.
  unavailable,

  /// The request may have reached the server; its effect is unknown and must
  /// be reconciled, never assumed to have succeeded or failed.
  indeterminate,
}

/// Why a request is [TransportOutcome.unavailable] (class only, no detail).
enum TransportFailureClass { tlsUntrusted, noNetwork, timeoutBeforeSend }

class TransportTrustResult {
  const TransportTrustResult(this.outcome, [this.failureClass]);

  final TransportOutcome outcome;
  final TransportFailureClass? failureClass;

  /// A failed or unknown attempt never counts as a successful sync.
  bool get mayMarkSynced => outcome == TransportOutcome.trusted;

  /// A trust failure never falls back to cached authoritative data.
  bool get mayServeCachedAsAuthoritative => false;

  /// User-facing catalogue key (localised elsewhere).
  String? get messageKey => failureClass == TransportFailureClass.tlsUntrusted
      ? 'security.tls_untrusted'
      : (outcome == TransportOutcome.unavailable
            ? 'network.unavailable'
            : null);
}

bool _isTlsError(Object? error) =>
    error is HandshakeException ||
    error is TlsException ||
    error is CertificateException;

/// Classify a Dio failure into a typed transport outcome.
TransportTrustResult classifyTransportError(DioException error) {
  if (error.type == DioExceptionType.badCertificate ||
      _isTlsError(error.error)) {
    return const TransportTrustResult(
      TransportOutcome.unavailable,
      TransportFailureClass.tlsUntrusted,
    );
  }
  switch (error.type) {
    case DioExceptionType.connectionError:
      return const TransportTrustResult(
        TransportOutcome.unavailable,
        TransportFailureClass.noNetwork,
      );
    case DioExceptionType.connectionTimeout:
      return const TransportTrustResult(
        TransportOutcome.unavailable,
        TransportFailureClass.timeoutBeforeSend,
      );
    case DioExceptionType.sendTimeout:
    case DioExceptionType.receiveTimeout:
    case DioExceptionType.transformTimeout:
    case DioExceptionType.cancel:
    case DioExceptionType.unknown:
      return const TransportTrustResult(TransportOutcome.indeterminate);
    case DioExceptionType.badResponse:
      return const TransportTrustResult(TransportOutcome.trusted);
    case DioExceptionType.badCertificate:
      return const TransportTrustResult(
        TransportOutcome.unavailable,
        TransportFailureClass.tlsUntrusted,
      );
  }
}

/// Biometric branches (FR-018). Every branch keeps password sign-in.
enum BiometricResult {
  success,
  unavailable,
  failed,
  cancelled,
  lockedOut,
  factorChanged,
}

class BiometricDecision {
  const BiometricDecision({
    required this.unlocksLocalSession,
    required this.offerPassword,
  });

  /// Only a local unlock of an existing session; never server authority.
  final bool unlocksLocalSession;
  final bool offerPassword;
  bool get grantsServerAuthority => false;
}

BiometricDecision decideBiometric(BiometricResult result) => BiometricDecision(
  // A changed factor set invalidates the local unlock binding.
  unlocksLocalSession: result == BiometricResult.success,
  offerPassword: true,
);

/// Device-integrity (root/jailbreak) signal: a notice, never a decision.
enum DeviceIntegritySignal { notChecked, clean, compromisedSuspected }

class DeviceIntegrityNotice {
  const DeviceIntegrityNotice(this.signal);

  final DeviceIntegritySignal signal;
  bool get showNotice => signal == DeviceIntegritySignal.compromisedSuspected;
  bool get grantsAccess => false;
  bool get deniesAccess => false;
  bool get grantsTelemetryPermission => false;
}

/// Distribution metadata (store, channel, signing) is never authority.
class DistributionClaim {
  const DistributionClaim({required this.channel, required this.signingOk});

  final String channel;
  final bool signingOk;
  bool get grantsAuthority => false;
  bool get grantsAvailability => false;
}
