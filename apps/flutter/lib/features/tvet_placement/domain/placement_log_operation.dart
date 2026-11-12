import 'placement_log_draft.dart';
import 'placement_log_state.dart';

/// The closed allowlist of operations the TVET placement offline queue may
/// ever replay. It holds exactly one member. There is no URL, HTTP method,
/// header or free-form body anywhere in this record: the sync port maps the
/// kind to the generated SDK operation, so the queue can never carry an
/// arbitrary HTTP mutation (CLAUDE.md rule 6, spec Screen Requirements).
enum PlacementLogOperationKind {
  /// Backend `POST /tvet/logbook-entries` (learner, own placement only).
  submitLogEntry('tvet.placement.log_entry.submit');

  const PlacementLogOperationKind(this.operationName);
  final String operationName;
}

/// Immutable record of one submit intent for one exact entry version.
final class PlacementLogSubmitOperation {
  const PlacementLogSubmitOperation._({
    required this.operationId,
    required this.clientEntryId,
    required this.tenantId,
    required this.organizationId,
    required this.ownerUserId,
    required this.placementId,
    required this.deviceId,
    required this.deviceSequence,
    required this.contentDigest,
    required this.content,
  });

  final PlacementLogOperationKind kind =
      PlacementLogOperationKind.submitLogEntry;

  /// Idempotency-Key; replays of the same version reuse it unchanged.
  final String operationId;
  final String clientEntryId;
  final String tenantId;
  final String organizationId;
  final String ownerUserId;
  final String placementId;
  final String deviceId;
  final int deviceSequence;
  final String contentDigest;
  final PlacementLogContent content;

  /// The only constructor: built from a pending draft, never from raw input.
  factory PlacementLogSubmitOperation.fromDraft(PlacementLogDraft d) {
    if (!d.state.isSendable) {
      throw StateError('Only a pending entry can be sent.');
    }
    return PlacementLogSubmitOperation._(
      operationId: d.operationId,
      clientEntryId: d.clientEntryId,
      tenantId: d.tenantId,
      organizationId: d.organizationId,
      ownerUserId: d.ownerUserId,
      placementId: d.placementId,
      deviceId: d.deviceId,
      deviceSequence: d.deviceSequence,
      contentDigest: d.contentDigest,
      content: d.content,
    );
  }

  /// Fixed-key body for the generated operation. Tenant and owner are NOT
  /// sent: the backend derives them from the authenticated principal; they
  /// stay on the record only for the local per-owner replay fence.
  Map<String, Object?> body() => <String, Object?>{
    'client_entry_id': clientEntryId,
    'placement_id': placementId,
    'device_id': deviceId,
    'device_sequence': deviceSequence,
    'content_digest': contentDigest,
    'entry_date': content.entryDate,
    'activities_description': content.activities,
    'skills_learned': content.skillsLearned,
    'week_number': content.weekNumber,
  };
}

/// Typed outcome of one submit. Every branch is explicit; none is inferred.
sealed class PlacementLogSubmitResult {
  const PlacementLogSubmitResult();
}

/// Server accepted (or returned the same version for a duplicate replay).
final class PlacementLogCommitted extends PlacementLogSubmitResult {
  const PlacementLogCommitted({
    required this.serverEntryId,
    required this.version,
  });
  final String serverEntryId;
  final int version;
}

/// Out-of-order or diverged sync: the server holds a different version.
final class PlacementLogConflict extends PlacementLogSubmitResult {
  const PlacementLogConflict(this.code);
  final String code;
}

/// Server refused with a typed code (authority ended, placement suspended...).
final class PlacementLogRejected extends PlacementLogSubmitResult {
  const PlacementLogRejected(this.code);
  final String code;
}

/// The request may or may not have reached the server.
final class PlacementLogIndeterminate extends PlacementLogSubmitResult {
  const PlacementLogIndeterminate(this.code);
  final String code;
}

/// The sync path itself is disabled; nothing left the phone.
final class PlacementLogSyncUnavailable extends PlacementLogSubmitResult {
  const PlacementLogSyncUnavailable(this.code);
  final String code;
}

PlacementLogState stateForResult(PlacementLogSubmitResult r) => switch (r) {
  PlacementLogCommitted() => PlacementLogState.committed,
  PlacementLogConflict() => PlacementLogState.conflicted,
  PlacementLogRejected() => PlacementLogState.rejected,
  PlacementLogIndeterminate() => PlacementLogState.indeterminate,
  // Never "sent": the operation did not leave the device.
  PlacementLogSyncUnavailable() => PlacementLogState.pending,
};
