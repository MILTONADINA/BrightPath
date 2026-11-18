/// Feature 82 FR-012 (`BP-NATIVE-LOCAL-AUTH-001`): the closed set of outcomes
/// a biometric or device-authentication prompt can produce.
///
/// A [LocalPresenceResult] proves only that a person was locally present at
/// the device. It is never a provider authentication, a server MFA factor, a
/// server elevation, a live authorization or a telemetry permission. The
/// consequence of each outcome is decided only by `localPresenceGrantsNothing`
/// in `local_presence_policy.dart`, the Dart twin of the backend verdict in
/// `backend/src/common/graph-security-principal-threat-policy-helper.ts`.
library;

/// Every outcome a local-presence prompt can report. The set is closed: an
/// adapter that cannot map a platform answer onto one of these values MUST
/// report [LocalPresenceOutcome.failed], never [LocalPresenceOutcome.success].
enum LocalPresenceOutcome {
  /// The platform confirmed the enrolled factor for this prompt.
  success,

  /// The device has no usable biometric/device-auth hardware or API, or the
  /// native release profile keeps the capability disabled.
  unavailable,

  /// Hardware exists but no biometric or device credential is enrolled.
  unenrolled,

  /// Too many failed attempts; the platform locked the factor.
  lockedOut,

  /// The user (or the system) dismissed the prompt.
  cancelled,

  /// The factor was presented and did not match, or the platform errored.
  failed,

  /// The enrolled factor set changed since the local secret was sealed; the
  /// sealed material is no longer usable.
  factorChanged,
}

/// The single value a [LocalPresenceAdapter] returns for one prompt.
///
/// [purpose] is the local-secret or cached-data purpose the caller asked to
/// unlock. It is carried so the policy can check it against the closed
/// allowlist; the adapter never decides whether a purpose is approved.
class LocalPresenceResult {
  const LocalPresenceResult({required this.outcome, required this.purpose});

  /// Convenience for the deny-by-default adapter and for tests.
  const LocalPresenceResult.unavailable(this.purpose)
    : outcome = LocalPresenceOutcome.unavailable;

  final LocalPresenceOutcome outcome;
  final String purpose;

  bool get isSuccess => outcome == LocalPresenceOutcome.success;

  @override
  bool operator ==(Object other) =>
      other is LocalPresenceResult &&
      other.outcome == outcome &&
      other.purpose == purpose;

  @override
  int get hashCode => Object.hash(outcome, purpose);

  @override
  String toString() => 'LocalPresenceResult(${outcome.name}, $purpose)';
}
