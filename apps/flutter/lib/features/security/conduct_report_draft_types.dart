/// Offline conduct report drafts (FR-018, US-60.8).
///
/// Drafts live only in an encrypted principal/tenant/school partition. Each
/// partition has its own key; the sealed bytes are bound to the partition via
/// AAD. Saving never promises background sync as protection: an immediate
/// danger report is routed to manual or emergency response instead.
enum DraftRecovery { available, keyLost, schemaChanged }

enum EmergencyRoute { none, manualResponse }

enum DraftSaveOutcome { saved, replayed, quotaExceeded }

class DraftPartition {
  const DraftPartition({
    required this.principalId,
    required this.tenantId,
    required this.schoolId,
  });

  final String principalId;
  final String tenantId;
  final String schoolId;

  String get key => '$tenantId/$schoolId/$principalId';
}

class DraftSaveResult {
  const DraftSaveResult({
    required this.outcome,
    required this.emergencyRoute,
    this.draftId,
  });

  final DraftSaveOutcome outcome;
  final EmergencyRoute emergencyRoute;
  final String? draftId;

  /// Offline drafts are never presented as protected by background sync.
  bool get promisesBackgroundSync => false;
}

class DraftView {
  const DraftView({
    required this.draftId,
    required this.recovery,
    this.narrative,
  });

  final String draftId;
  final DraftRecovery recovery;

  /// Null unless [recovery] is [DraftRecovery.available].
  final String? narrative;
}
