import '../../sync_repair/sync_repair_policy.dart';
import 'sync_conflict_api.dart';
import 'sync_conflict_models.dart';

/// Holds the one in-flight resolution decision for a conflict screen (FR-021).
///
/// - Effects are denied unless the release policy grants them.
/// - A resolved or closed conflict is never re-resolved from a stale view.
/// - A retry of the same (conflict, version, action) reuses the same intent id
///   and idempotency key; any terminal answer (success, 409, 403, 404) clears
///   it so the next decision is a new intent against a reloaded version.
/// - No outcome publishes a grade or deletes either version: the server
///   retains both and this client never touches the local queue here.
class SyncConflictResolver {
  SyncConflictResolver(this._api, this._policy);

  final SyncConflictApi _api;
  final SyncRepairPolicy _policy;
  SyncConflictResolutionIntent? _pending;

  SyncConflictResolutionIntent? get pending => _pending;

  Future<SyncConflictResolveOutcome> resolve(
    SyncConflictView view,
    SyncConflictAction action,
  ) async {
    if (!_policy.resolveConflicts) {
      return SyncConflictResolveOutcome.notPermitted;
    }
    if (!view.isOpen) return SyncConflictResolveOutcome.stale;
    final current = _pending;
    final intent = current != null &&
            current.matches(view.conflictId, view.nextResolutionVersion, action)
        ? current
        : SyncConflictResolutionIntent.create(
            conflictId: view.conflictId,
            resolutionVersion: view.nextResolutionVersion,
            action: action,
          );
    _pending = intent;
    final outcome = await _api.resolve(intent);
    if (outcome != SyncConflictResolveOutcome.notRecorded) _pending = null;
    return outcome;
  }
}
