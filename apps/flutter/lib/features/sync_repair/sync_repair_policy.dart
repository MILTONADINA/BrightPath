import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Which effectful sync-repair and conflict actions this build may offer
/// (FR-021, FR-023, US-57.5, US-57.6).
///
/// Deny by default: the native release profile stays disabled until the
/// session-custody ADR is accepted and proved, and the owner has not decided
/// which local repair/export/quarantine operations a release grants
/// (OWNER-GRANT-001). Reads (status, both conflict versions, the recovery point
/// and the RPO statement) are always shown; only the effects are gated.
class SyncRepairPolicy {
  const SyncRepairPolicy({
    this.resolveConflicts = false,
    this.resetFailed = false,
    this.exportOwnDetails = false,
    this.quarantine = false,
  });

  /// May call POST /sync/conflicts/:conflictId/resolution.
  final bool resolveConflicts;

  /// May delete this principal's own failed intents after a server-acknowledged
  /// repair advisory (POST /sync/repair-advisories).
  final bool resetFailed;

  /// May copy this principal's own failed intent details to the clipboard.
  final bool exportOwnDetails;

  /// No local quarantine primitive is specified yet; it stays off until one is.
  final bool quarantine;

  static const denyAll = SyncRepairPolicy();
}

/// Compile-time profile switch. Absent the define, every effect is denied.
const bool kNativeSyncRepairProfileEnabled = bool.fromEnvironment(
  'BP_NATIVE_SYNC_REPAIR_PROFILE',
);

final syncRepairPolicyProvider = Provider<SyncRepairPolicy>((ref) {
  if (!kNativeSyncRepairProfileEnabled) return SyncRepairPolicy.denyAll;
  return const SyncRepairPolicy(
    resolveConflicts: true,
    resetFailed: true,
    exportOwnDetails: true,
  );
});
