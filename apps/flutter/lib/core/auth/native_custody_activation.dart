import 'package:flutter/foundation.dart';

/// FR-023 / BP-NATIVE-PROVIDER-CUSTODY-001 native activation kill switch.
///
/// The exact safe at-rest provider-session representation is a pending
/// threat-model/ADR decision (CLAUDE.md rule 3). Until an approved, proved
/// release-profile value names it, the native session authority releases no
/// provider credential to any transport and performs no refresh. That keeps the
/// native release profile disabled by construction rather than by convention.
///
/// Deny by default:
///   * no profile value is approved today ([approvedNativeCustodyProfiles] is
///     empty), so no build — debug, profile or release — is enabled by a
///     profile value;
///   * an unknown or empty profile value is disabled;
///   * a local development opt-in exists only for debug builds, must be passed
///     explicitly, is never release evidence and is ignored in profile/release.

/// Build-time define carrying the release-profile value for native custody.
const nativeCustodyProfileDefine = 'BP_NATIVE_CUSTODY_PROFILE';

/// Build-time define for the explicit, debug-only, unproved development opt-in.
const nativeCustodyUnprovedDevDefine = 'BP_NATIVE_CUSTODY_UNPROVED_DEV';

/// Profile values whose at-rest representation has an accepted ADR and
/// recorded real-device storage-inspection evidence. Adding a value is a
/// reviewed code change tied to that ADR; nothing is approved yet.
const Set<String> approvedNativeCustodyProfiles = <String>{};

const _buildProfileValue = String.fromEnvironment(nativeCustodyProfileDefine);
const _buildUnprovedDevOptIn = bool.fromEnvironment(
  nativeCustodyUnprovedDevDefine,
);

/// Why the switch resolved the way it did. Carries no credential material.
enum NativeCustodyDecision {
  /// No profile value supplied: the pending ADR keeps native custody off.
  disabledPendingAdr,

  /// A profile value was supplied but is not in the approved set.
  disabledUnapprovedProfile,

  /// An approved, proved profile value enabled native custody.
  enabledApprovedProfile,

  /// Debug-only local development opt-in. Never release evidence.
  enabledUnprovedDevelopmentOnly,
}

@immutable
class NativeCustodyActivation {
  const NativeCustodyActivation._(this.decision);

  /// Pure evaluation so the decision table is testable without build defines.
  factory NativeCustodyActivation.evaluate({
    required String profileValue,
    required bool debugBuild,
    bool unprovedDevelopmentOptIn = false,
    Set<String> approvedProfiles = approvedNativeCustodyProfiles,
  }) {
    final value = profileValue.trim();
    if (value.isNotEmpty && approvedProfiles.contains(value)) {
      return const NativeCustodyActivation._(
        NativeCustodyDecision.enabledApprovedProfile,
      );
    }
    if (debugBuild && unprovedDevelopmentOptIn) {
      return const NativeCustodyActivation._(
        NativeCustodyDecision.enabledUnprovedDevelopmentOnly,
      );
    }
    return NativeCustodyActivation._(
      value.isEmpty
          ? NativeCustodyDecision.disabledPendingAdr
          : NativeCustodyDecision.disabledUnapprovedProfile,
    );
  }

  /// The disabled state, used as the explicit default everywhere.
  static const disabled = NativeCustodyActivation._(
    NativeCustodyDecision.disabledPendingAdr,
  );

  /// Test-only enabled state; production code never constructs it.
  @visibleForTesting
  static const enabledForTesting = NativeCustodyActivation._(
    NativeCustodyDecision.enabledUnprovedDevelopmentOnly,
  );

  /// The decision for this build, from compile-time defines only. No runtime
  /// input (preferences, server flag, deep link) can enable custody.
  static final NativeCustodyActivation current =
      NativeCustodyActivation.evaluate(
        profileValue: _buildProfileValue,
        debugBuild: kDebugMode,
        unprovedDevelopmentOptIn: _buildUnprovedDevOptIn,
      );

  final NativeCustodyDecision decision;

  bool get enabled =>
      decision == NativeCustodyDecision.enabledApprovedProfile ||
      decision == NativeCustodyDecision.enabledUnprovedDevelopmentOnly;

  /// Only an approved profile value may back a native release claim.
  bool get releaseEligible =>
      decision == NativeCustodyDecision.enabledApprovedProfile;
}
