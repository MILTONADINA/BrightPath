/// Feature 82 FR-013 / FR-014 / US-82.6 (`BP-NATIVE-SECURITY-AC-001`): device
/// risk, transport trust and distribution metadata manufacture no server
/// authority, telemetry permission or availability.
///
/// Dart twin of `nativeSignalAuthority` in
/// `backend/src/common/graph-security-principal-threat-policy-helper.ts`.
///
/// Feature 81 owns root/jailbreak/emulator DETECTION and the no-telemetry rule
/// detail; this file owns only the AUTHORITY consequence. It performs no
/// detection, never emits an analytics event, never auto-denies and never
/// reveals a device-risk classification to anyone. Local unsynced data stays
/// sealed and is never replayed as authority.
library;

/// Observed native signals. Every field is a fallible input: `null` means
/// "not observed", which is never treated as a pass.
class NativeSignals {
  const NativeSignals({
    this.rooted,
    this.jailbroken,
    this.emulator,
    this.certificateChainValid,
    this.wrongSigningOrChannel,
    this.wrongStoreLink,
    this.storeMetadataPresent,
    this.updateRolledBack,
    this.oldClientReturn,
    this.firstInstallOffline,
    this.storeOutage,
    this.localUnsyncedData,
  });

  final bool? rooted;
  final bool? jailbroken;
  final bool? emulator;
  final bool? certificateChainValid;
  final bool? wrongSigningOrChannel;
  final bool? wrongStoreLink;
  final bool? storeMetadataPresent;
  final bool? updateRolledBack;
  final bool? oldClientReturn;
  final bool? firstInstallOffline;
  final bool? storeOutage;
  final bool? localUnsyncedData;
}

/// The device-risk inputs forwarded (as fallible inputs only) to feature 81's
/// approved risk rule, if one is ever accepted.
enum NativeRiskInput { rooted, jailbroken, emulator }

/// What a set of [NativeSignals] may cause. The authority-bearing fields are
/// getters fixed to `false`; no constructor or caller can set them.
class NativeSignalConsequence {
  const NativeSignalConsequence._({
    required this.riskInputs,
    required this.transportUsable,
    required this.holdLocalDataSealed,
  });

  /// Never: no signal is a server authority.
  bool get serverAuthority => false;

  /// Never: no signal grants telemetry permission.
  bool get telemetryPermission => false;

  /// Never: no signal makes an operation available.
  bool get availability => false;

  /// Never: a fallible risk signal is not an automatic denial.
  bool get automaticDenial => false;

  /// Never: this consequence emits no analytics event.
  bool get analyticsEvent => false;

  /// Never: local unsynced data is not replayed as authority.
  bool get replayLocalDataAsAuthority => false;

  /// Fallible risk inputs observed as `true` (no classification is exposed).
  final Set<NativeRiskInput> riskInputs;

  /// Transport is usable only on an explicitly valid hostname and chain; an
  /// unobserved or invalid chain leaves server effects unavailable.
  final bool transportUsable;

  /// Unsynced local data is held sealed (always true when present or unknown).
  final bool holdLocalDataSealed;
}

/// FR-013 / FR-014: the authority consequence of [signals].
NativeSignalConsequence nativeSignalAuthority(NativeSignals signals) {
  final risk = <NativeRiskInput>{
    if (signals.rooted == true) NativeRiskInput.rooted,
    if (signals.jailbroken == true) NativeRiskInput.jailbroken,
    if (signals.emulator == true) NativeRiskInput.emulator,
  };
  return NativeSignalConsequence._(
    riskInputs: Set<NativeRiskInput>.unmodifiable(risk),
    transportUsable: signals.certificateChainValid == true,
    // Sealed unless the device positively reports there is nothing unsynced.
    holdLocalDataSealed: signals.localUnsyncedData != false,
  );
}

/// What a caller attempting a server effect or a telemetry event must do
/// (US-82.6 "When each state attempts a server effect or a telemetry event").
enum NativeAttemptResult {
  /// The operation stays unavailable on this device state.
  operationUnavailable,

  /// The named accessible provider-backed alternative must be offered.
  providerBackedAlternative,
}

/// An attempted effect never succeeds on the strength of a native signal.
///
/// A telemetry event is always unavailable (no signal grants telemetry
/// permission). A server effect with an unusable transport is unavailable;
/// with a usable transport it still needs provider-backed authentication
/// through NestJS, which the native signal cannot supply.
NativeAttemptResult nativeAttempt(
  NativeSignalConsequence consequence, {
  required bool telemetry,
}) {
  if (telemetry) return NativeAttemptResult.operationUnavailable;
  if (!consequence.transportUsable) {
    return NativeAttemptResult.operationUnavailable;
  }
  return NativeAttemptResult.providerBackedAlternative;
}
