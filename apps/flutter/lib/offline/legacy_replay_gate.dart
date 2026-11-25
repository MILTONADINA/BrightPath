import '../core/api/api_client.dart';
import '../core/offline/configured_commit_replay.dart';
import '../core/offline/sync_attendance_commit.dart';
import '../core/offline/sync_queue.dart';
import '../core/services/file_upload_service.dart' show FileUploadReplay;
import '../features/messaging/data/message_replay.dart' show MessageReplay;
import '../features/security/data/observation_operation.dart'
    show SecurityObservationOperation;
import '../features/security/data/observation_replay.dart'
    show SecurityObservationReplay;
import 'offline_copy.dart';

/// Feature 39 FR-003 / FR-010: the legacy generic queue may no longer replay
/// a generic table write (`/sync/record/<table>`) unless the ADMITTED release
/// profile enables that exact legacy operation. No profile does, so such an
/// operation is locked with a recovery action (copy details, ask an
/// administrator) and kept on the device — never sent, never dropped.
///
/// Typed replays that already have their own endpoint (file uploads, chat
/// messages, security round observations, clinic-visit create) keep their path.

/// Legacy catalogue id naming one generic table write, e.g.
/// `legacy.sync.record.update.attendance`.
String legacyOperationId(SyncOperation op) =>
    'legacy.sync.record.${op.type.name}.${op.table}';

/// Thrown instead of sending a generic table write the profile does not
/// enable. Carries the user-facing lock reason.
class LegacyGenericReplayLocked implements Exception {
  const LegacyGenericReplayLocked(this.reason);
  final String reason;
  @override
  String toString() => reason;
}

bool _isTypedLegacyPath(SyncOperation op) =>
    isConfiguredCommit(op) || // feature 31: one configured-session aggregate
    op.table == 'file_uploads' ||
    op.table == 'messages' ||
    op.table == SecurityObservationOperation.table || // FR-012 typed replay
    (op.table == 'clinic_visits' &&
        op.type == SyncOperationType.create &&
        !op.data.containsKey('_base_updated_at'));

/// True when [op] would be sent as a generic table write and the profile
/// does not enable it. Checked BEFORE any network call (including the create
/// preflight) so a locked op makes no request at all.
bool isLockedLegacyOperation(SyncOperation op, Set<String> enabledLegacy) =>
    !_isTypedLegacyPath(op) && !enabledLegacy.contains(legacyOperationId(op));

/// Throws [LegacyGenericReplayLocked] for a locked generic write.
void ensureLegacyReplayAllowed(SyncOperation op, Set<String> enabledLegacy) {
  if (isLockedLegacyOperation(op, enabledLegacy)) {
    throw LegacyGenericReplayLocked(
      legacyReplayLockedReason(op.table, op.type.name),
    );
  }
}

/// Executes one queued legacy operation. Generic table writes run only when
/// [enabledLegacy] (from the admitted profile) names them.
Future<void> executeLegacyOperation(
  ApiClient api,
  SyncOperation op, {
  required Set<String> enabledLegacy,
  FileUploadReplay? uploadReplay,
  MessageReplay? messageReplay,
  SecurityObservationReplay? observationReplay,
}) async {
  if (op.table == 'file_uploads') return uploadReplay!(op); // R4-05
  if (op.table == 'messages') return messageReplay!(op); // offline chat send
  if (op.table == SecurityObservationOperation.table) {
    return observationReplay!(op); // FR-012: never via /sync/record
  }
  if (isConfiguredCommit(op)) {
    // Generated commit + committed read only; HTTP status never retires it.
    await replayConfiguredCommit(ApiConfiguredCommitPort(api), op);
    return;
  }
  if (_isTypedLegacyPath(op)) {
    await api.post<void>('/clinic-visits', data: op.data);
    return;
  }
  ensureLegacyReplayAllowed(op, enabledLegacy);
  switch (op.type) {
    case SyncOperationType.create:
      await api.post<void>('/sync/record/${op.table}', data: op.data);
    case SyncOperationType.update:
      final id = op.data['id'];
      await api.patch<void>('/sync/record/${op.table}/$id', data: op.data);
    case SyncOperationType.delete:
      final id = op.data['id'];
      await api.delete<void>('/sync/record/${op.table}/$id');
  }
}
