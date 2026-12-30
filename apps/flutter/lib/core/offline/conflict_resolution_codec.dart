import 'dart:convert';

import 'conflict_resolution.dart';
import 'sync_operation.dart' show SyncStatus;

/// The stored form of a [ConflictState], in the `conflictStrategy` column and
/// queue-blob key that already exist. This is the only reader of the values
/// older builds wrote there.
///
/// `lastWriteWins`, `serverWins` and `manual` named a rule, not a choice: each
/// reads as held for review. `clientWins` recorded that someone chose "keep
/// mine" but not who, when or against which version, so the choice cannot be
/// established and the row goes back to review ([statusOfStoredMode]).
const _held = 'held';
const _oldKeepMine = 'clientWins';

/// Shown on a row whose old "keep mine" could not be confirmed.
const reviewAgainMessage =
    'Your earlier choice could not be confirmed. Review this change again.';

String encodeConflictState(ConflictState state) {
  final server = state.server;
  final choice = state.resolution;
  if (server == null && choice == null) return _held;
  return jsonEncode({
    if (server != null)
      'server': {'updated_at': server.updatedAt, 'record': server.record},
    if (choice != null)
      'resolution': {
        'resolved_by': choice.resolvedBy,
        'resolved_at': choice.resolvedAt,
        'server_version': choice.serverVersion,
        'authored': choice.authored,
      },
  });
}

/// Anything that is not a readable state is held for review, never dropped.
ConflictState decodeConflictState(Object? stored) {
  if (stored is! String || !stored.startsWith('{')) return ConflictState.held;
  try {
    final json = jsonDecode(stored) as Map<String, dynamic>;
    final server = json['server'] as Map<String, dynamic>?;
    final choice = json['resolution'] as Map<String, dynamic>?;
    return ConflictState(
      server: server == null
          ? null
          : ServerVersion(
              updatedAt: server['updated_at'] as String,
              record: Map<String, Object?>.from(server['record'] as Map),
            ),
      resolution: choice == null
          ? null
          : ConflictResolution(
              resolvedBy: choice['resolved_by'] as String,
              resolvedAt: choice['resolved_at'] as int,
              serverVersion: choice['server_version'] as String,
              authored: Map<String, Object?>.from(choice['authored'] as Map),
            ),
    );
  } on Object {
    return ConflictState.held;
  }
}

/// The status a stored row loads with. A row that could still be sent under an
/// unproven "keep mine" is held for review instead.
SyncStatus statusOfStoredMode(Object? stored, SyncStatus status) {
  const sendable = {SyncStatus.pending, SyncStatus.syncing, SyncStatus.failed};
  return stored == _oldKeepMine && sendable.contains(status)
      ? SyncStatus.conflicted
      : status;
}
