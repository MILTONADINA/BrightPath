/// Feature 82 FR-012 (`BP-NATIVE-LOCAL-AUTH-001`): biometric or device
/// authentication proves ONLY local user presence for an approved local-secret
/// or cached-data purpose.
///
/// Dart twin of `localPresenceGrantsNothing` in
/// `backend/src/common/graph-security-principal-threat-policy-helper.ts`.
/// Unavailable, unenrolled, locked-out, cancelled, failed or changed-factor
/// outcomes never return success by default and never satisfy provider
/// authentication, server MFA or elevation, or live authorization. Every
/// non-success outcome falls to the provider-backed re-authentication
/// alternative (Screen Requirements "Native (later)": password plus provider
/// step-up, visible and accessible).
///
/// The whole module is inert: nothing in the router, analytics or API client
/// imports it, and the native release profile stays disabled.
library;

import 'local_presence_result.dart';

/// The alternative a caller must offer when local presence does not unlock.
enum LocalPresenceFallback {
  /// No fallback needed: the approved local purpose was unlocked.
  none,

  /// Visible, accessible provider-backed re-authentication (password plus
  /// provider step-up through the NestJS-mediated contract).
  providerBackedReauth,
}

/// Approved local-secret / cached-data purposes that a local-presence
/// success may unlock.
///
/// TODO(feature-82 FR-012 open question): neither the feature spec nor
/// BLUEPRINT.md names which local-secret or cached-data purposes are approved
/// for a local-presence unlock. Until an approved native threat-model ADR and
/// release profile name them, the allowlist is EMPTY, so every purpose is
/// denied (deny by default).
const Set<String> approvedLocalPresencePurposes = <String>{};

/// The full consequence of one local-presence result. The server-facing
/// fields are compile-time `false` in the sense that no constructor accepts
/// them: they are getters fixed to `false`, so no caller can set them.
class LocalPresenceDecision {
  const LocalPresenceDecision._({
    required this.unlockLocalPurpose,
    required this.sealedMaterialUsable,
    required this.fallback,
  });

  /// Never: local presence is not a server authority.
  bool get serverAuthority => false;

  /// Never: local presence is not a server MFA factor (FR-006/FR-012).
  bool get serverMfa => false;

  /// Never: local presence cannot create or extend a server elevation.
  bool get elevation => false;

  /// Never: local presence is not provider authentication.
  bool get providerAuth => false;

  /// Never: local presence is not a live (server) authorization.
  bool get liveAuthorization => false;

  /// Never: local presence grants no telemetry permission.
  bool get telemetryPermission => false;

  /// True only for success on an approved purpose from the closed allowlist.
  final bool unlockLocalPurpose;

  /// False once the enrolled factor changed: sealed material is unusable.
  final bool sealedMaterialUsable;

  /// The alternative the caller must present when nothing was unlocked.
  final LocalPresenceFallback fallback;

  @override
  String toString() =>
      'LocalPresenceDecision(unlock: $unlockLocalPurpose, '
      'sealedUsable: $sealedMaterialUsable, fallback: ${fallback.name})';
}

/// FR-012: decide the consequence of [result].
///
/// * Success unlocks the requested purpose only when it is in
///   [approvedPurposes] (empty by default, so nothing unlocks today).
/// * Success on an unapproved purpose is treated exactly like a non-success:
///   nothing unlocks and the provider-backed alternative is required.
/// * Every non-success outcome (including [LocalPresenceOutcome.factorChanged])
///   returns the provider-backed alternative and never unlocks.
/// * A `null` result (no adapter answer) is a non-success.
LocalPresenceDecision localPresenceGrantsNothing(
  LocalPresenceResult? result, {
  Set<String> approvedPurposes = approvedLocalPresencePurposes,
}) {
  final outcome = result?.outcome;
  final approved = result != null && approvedPurposes.contains(result.purpose);
  final unlock = outcome == LocalPresenceOutcome.success && approved;
  return LocalPresenceDecision._(
    unlockLocalPurpose: unlock,
    sealedMaterialUsable: outcome != LocalPresenceOutcome.factorChanged,
    fallback: unlock
        ? LocalPresenceFallback.none
        : LocalPresenceFallback.providerBackedReauth,
  );
}
