/// Feature 82 FR-012: the platform boundary for a biometric / device-auth
/// prompt.
///
/// The native release profile is disabled and no platform plugin is added
/// (no `local_auth` dependency): the only implementation shipped here is
/// [DisabledLocalPresenceAdapter], which always reports
/// [LocalPresenceOutcome.unavailable]. A future adapter needs the native
/// threat-model ADR, an approved purpose allowlist and its target-artifact
/// evidence (FR-014) before it may be constructed.
library;

import 'local_presence_result.dart';

/// Asks the platform to confirm local user presence for [purpose].
///
/// Contract for every implementation:
/// * Map every platform answer onto the closed [LocalPresenceOutcome] set.
/// * An unknown, thrown or timed-out platform answer is
///   [LocalPresenceOutcome.failed], never success.
/// * Never emit an analytics or telemetry event, never call the API client
///   and never record device-risk classification.
abstract interface class LocalPresenceAdapter {
  Future<LocalPresenceResult> confirmPresence(String purpose);
}

/// Deny-by-default adapter used while the native profile is disabled.
class DisabledLocalPresenceAdapter implements LocalPresenceAdapter {
  const DisabledLocalPresenceAdapter();

  @override
  Future<LocalPresenceResult> confirmPresence(String purpose) async =>
      LocalPresenceResult.unavailable(purpose);
}

/// Wraps any adapter so a thrown error or an outcome reported for a purpose
/// other than the one requested collapses to [LocalPresenceOutcome.failed].
Future<LocalPresenceResult> confirmPresenceFailClosed(
  LocalPresenceAdapter adapter,
  String purpose,
) async {
  try {
    final result = await adapter.confirmPresence(purpose);
    if (result.purpose != purpose) {
      return LocalPresenceResult(
        outcome: LocalPresenceOutcome.failed,
        purpose: purpose,
      );
    }
    return result;
  } catch (_) {
    return LocalPresenceResult(
      outcome: LocalPresenceOutcome.failed,
      purpose: purpose,
    );
  }
}
