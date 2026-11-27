import '../../shared/utils/uuid_validation.dart';
import 'sync_operation.dart';

/// Server identity/version established by a successful online attendance batch.
///
/// A later connectivity drop can safely queue the complete class roster only
/// when replay is anchored to this exact parent row and its committed version.
final class AttendanceReplayAnchor {
  final String recordId;
  final String baseUpdatedAt;

  const AttendanceReplayAnchor({
    required this.recordId,
    required this.baseUpdatedAt,
  });
}

/// Extracts the parent attendance identity and a version fence from the bulk
/// endpoint's returned attendance entries. Entry writes happen after the parent
/// upsert in the same transaction, so the newest entry timestamp is at least as
/// new as the parent version established by that batch.
AttendanceReplayAnchor? attendanceReplayAnchorFromBulkResponse(Object? body) {
  final rows = _unwrapRows(body);
  if (rows == null || rows.isEmpty) return null;
  final recordIds = <String>{};
  DateTime? newestAt;
  String? newestRaw;
  for (final value in rows) {
    if (value is! Map) return null;
    final recordId = value['attendance_record_id']?.toString() ?? '';
    final rawVersion = value['updated_at']?.toString() ??
        value['created_at']?.toString() ??
        '';
    final version = DateTime.tryParse(rawVersion);
    if (!isUuid(recordId) || version == null) return null;
    recordIds.add(recordId);
    if (newestAt == null || version.isAfter(newestAt)) {
      newestAt = version;
      newestRaw = rawVersion;
    }
  }
  if (recordIds.length != 1 || newestRaw == null) return null;
  return AttendanceReplayAnchor(
    recordId: recordIds.single,
    baseUpdatedAt: newestRaw,
  );
}

List<dynamic>? _unwrapRows(Object? body) {
  Object? current = body;
  for (var depth = 0; depth < 3; depth++) {
    if (current is List) return current;
    if (current is! Map || !current.containsKey('data')) return null;
    current = current['data'];
  }
  return current is List ? current : null;
}

/// Queue table for a configured-session commit intent (FR-006, FR-008). It is
/// not a `/sync/record` table: replay posts the one complete aggregate to the
/// session's commit endpoint, never an arbitrary HTTP mutation.
const attendanceConfiguredCommitTable = 'attendance_configured_commits';

/// The durable intent for one configured-session commit. The operation id IS
/// the commit intent_id, sent in the generated body (the canonical operation
/// declares no Idempotency-Key header): every retry, restart or replay targets
/// the same aggregate and is retired only by the committed read naming it.
SyncOperation attendanceConfiguredCommitOperation({
  required String sessionId,
  required String intentId,
  required int baseRosterVersion,
  required String policyVersionId,
  required Map<String, String> marks,
  required String tenantId,
  required String userId,
}) {
  if (!isUuid(sessionId) || !isUuid(intentId) || !isUuid(policyVersionId)) {
    throw StateError('Cannot keep this register — reopen the session.');
  }
  return SyncOperation(
    id: intentId,
    type: SyncOperationType.create,
    table: attendanceConfiguredCommitTable,
    entityId: sessionId,
    tenantId: tenantId,
    userId: userId,
    conflictStrategy: ConflictStrategy.manual,
    data: <String, dynamic>{
      'session_id': sessionId,
      'intent_id': intentId,
      'base_roster_version': baseRosterVersion,
      'policy_version_id': policyVersionId,
      'marks': [
        for (final e in marks.entries)
          {'learner_id': e.key, 'status': e.value},
      ],
    },
  );
}

/// True for a queued configured-session commit intent.
bool isConfiguredCommit(SyncOperation op) =>
    op.table == attendanceConfiguredCommitTable;

// Replay lives in configured_commit_replay.dart: it uses only the generated
// commit and committed-read operations and never retires on HTTP status alone.
