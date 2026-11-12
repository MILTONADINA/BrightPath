import 'placement_log_state.dart';

/// Learner-authored content of one placement log entry. Field set mirrors the
/// learner-owned fields of the backend `CreateLogbookEntryDto`
/// (`entry_date`, `activities_description`, `skills_learned`, `week_number`).
/// Supervisor comments/signatures are deliberately absent: attestation is a
/// separate online operation by the supervisor of record (FR-007, FR-014).
/// Attachments are absent too: the TVET file policy is undecided, so no
/// photo/file can be bound to an offline entry (FR-008, DoD "file-policy").
final class PlacementLogContent {
  const PlacementLogContent({
    required this.entryDate,
    required this.activities,
    this.skillsLearned,
    this.weekNumber,
  });

  /// Calendar date the learner claims the work happened, `YYYY-MM-DD`. A
  /// claim only; it never verifies anything (FR-008).
  final String entryDate;
  final String activities;
  final String? skillsLearned;
  final int? weekNumber;
}

/// One locally held log entry version with its stable identity and
/// device/sequence provenance (FR-014).
final class PlacementLogDraft {
  const PlacementLogDraft({
    required this.clientEntryId,
    required this.operationId,
    required this.tenantId,
    required this.organizationId,
    required this.ownerUserId,
    required this.placementId,
    required this.deviceId,
    required this.deviceSequence,
    required this.content,
    required this.contentDigest,
    required this.state,
    required this.createdAt,
    required this.updatedAt,
    this.serverEntryId,
    this.serverVersion,
    this.lastErrorCode,
  });

  /// Stable client identity of the entry; never reused, never re-generated.
  final String clientEntryId;

  /// Idempotency key of the single allowlisted submit operation for THIS
  /// content version. It changes only if the content changes before sending.
  final String operationId;
  final String tenantId;
  final String organizationId;
  final String ownerUserId;
  final String placementId;

  /// Install-scoped device identity plus a strictly increasing per-device
  /// sequence; together they are the provenance the server records.
  final String deviceId;
  final int deviceSequence;
  final PlacementLogContent content;

  /// SHA-256 over the canonical content (see placement_log_digest.dart).
  final String contentDigest;
  final PlacementLogState state;
  final DateTime createdAt;
  final DateTime updatedAt;
  final String? serverEntryId;
  final int? serverVersion;

  /// Typed server/local code only; never free text or learner content.
  final String? lastErrorCode;

  PlacementLogDraft copyWith({
    PlacementLogState? state,
    DateTime? updatedAt,
    String? serverEntryId,
    int? serverVersion,
    String? lastErrorCode,
    bool clearError = false,
  }) {
    return PlacementLogDraft(
      clientEntryId: clientEntryId,
      operationId: operationId,
      tenantId: tenantId,
      organizationId: organizationId,
      ownerUserId: ownerUserId,
      placementId: placementId,
      deviceId: deviceId,
      deviceSequence: deviceSequence,
      content: content,
      contentDigest: contentDigest,
      state: state ?? this.state,
      createdAt: createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      serverEntryId: serverEntryId ?? this.serverEntryId,
      serverVersion: serverVersion ?? this.serverVersion,
      lastErrorCode: clearError ? null : (lastErrorCode ?? this.lastErrorCode),
    );
  }
}

/// The custody owner every local read/write is predicated on.
final class PlacementLogOwner {
  const PlacementLogOwner({
    required this.tenantId,
    required this.organizationId,
    required this.userId,
  });

  final String tenantId;
  final String organizationId;
  final String userId;

  bool owns(PlacementLogDraft d) =>
      d.tenantId == tenantId &&
      d.organizationId == organizationId &&
      d.ownerUserId == userId;
}
