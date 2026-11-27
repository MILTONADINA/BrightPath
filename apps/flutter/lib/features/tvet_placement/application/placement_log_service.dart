import '../data/placement_log_store.dart';
import '../data/placement_log_sync_port.dart';
import '../domain/placement_log_digest.dart';
import '../domain/placement_log_draft.dart';
import '../domain/placement_log_operation.dart';
import '../domain/placement_log_policy.dart';
import '../domain/placement_log_state.dart';
import 'placement_log_validation.dart';

/// Learner placement log authoring (FR-014 / US-92.7). Offline-capable
/// portion is local authoring only; attestation, approval and outcomes are
/// online-only and are not reachable from here.
final class PlacementLogService {
  PlacementLogService({
    required PlacementLogStore store,
    required PlacementLogSyncPort sync,
    required PlacementLogBounds bounds,
    required String Function() newId,
    DateTime Function()? clock,
    bool enabled = kTvetPlacementLogEnabled,
  }) : _store = store,
       _sync = sync,
       _bounds = bounds,
       _newId = newId,
       _clock = clock ?? (() => DateTime.now().toUtc()),
       _enabled = enabled;

  final PlacementLogStore _store;
  final PlacementLogSyncPort _sync;
  final PlacementLogBounds _bounds;
  final String Function() _newId;
  final DateTime Function() _clock;
  final bool _enabled;

  bool get isEnabled => _enabled;
  bool get canSend => _enabled && _sync.isAvailable;

  /// Saves one new entry on this phone. Either the row is durably written in
  /// state `locally_saved`, or [PlacementLogRefused] is thrown and NOTHING
  /// was stored — there is no partial or optimistic "saved" state.
  Future<PlacementLogDraft> saveEntry({
    required PlacementLogOwner? owner,
    required String placementId,
    required PlacementLogContent content,
  }) async {
    if (!_enabled) {
      throw const PlacementLogRefused(PlacementLogRefusal.journeyDisabled);
    }
    if (owner == null) {
      throw const PlacementLogRefused(PlacementLogRefusal.ownerUnavailable);
    }
    final normalized = PlacementLogContent(
      entryDate: content.entryDate.trim(),
      activities: content.activities.trim(),
      skillsLearned: normalizeOptionalText(content.skillsLearned),
      weekNumber: content.weekNumber,
    );
    final invalid = validatePlacementLogContent(
      placementId: placementId,
      content: normalized,
      bounds: _bounds,
    );
    if (invalid != null) throw PlacementLogRefused(invalid);
    if (await _store.countUnsynced(owner) >= _bounds.maxUnsyncedPerOwner) {
      throw const PlacementLogRefused(PlacementLogRefusal.capacityReached);
    }
    try {
      final deviceId = await _store.deviceId(_newId);
      final sequence = await _store.nextSequence(deviceId);
      final clientEntryId = _newId();
      final digest = placementLogDigest(
        canonicalPlacementLogContent(
          clientEntryId: clientEntryId,
          placementId: placementId,
          deviceId: deviceId,
          deviceSequence: sequence,
          content: normalized,
        ),
      );
      final now = _clock();
      final draft = PlacementLogDraft(
        clientEntryId: clientEntryId,
        operationId: _newId(),
        tenantId: owner.tenantId,
        organizationId: owner.organizationId,
        ownerUserId: owner.userId,
        placementId: placementId,
        deviceId: deviceId,
        deviceSequence: sequence,
        content: normalized,
        contentDigest: digest,
        state: requireTransition(
          PlacementLogState.draft,
          PlacementLogState.locallySaved,
        ),
        createdAt: now,
        updatedAt: now,
      );
      await _store.insert(draft);
      return draft;
    } on PlacementLogRefused {
      rethrow;
    } catch (_) {
      // Storage full / IO failure: state truthfully that nothing was saved.
      throw const PlacementLogRefused(PlacementLogRefusal.storageFailed);
    }
  }

  /// Learner marks a saved entry as ready to send (`locally_saved -> pending`).
  Future<bool> markReadyToSend(
    PlacementLogOwner owner,
    PlacementLogDraft draft,
  ) async {
    if (!_enabled) return false;
    if (!owner.owns(draft)) {
      throw const PlacementLogRefused(PlacementLogRefusal.notOwner);
    }
    final to = requireTransition(draft.state, PlacementLogState.pending);
    return _store.transition(
      owner: owner,
      clientEntryId: draft.clientEntryId,
      expected: draft.state,
      next: draft.copyWith(state: to, updatedAt: _clock(), clearError: true),
    );
  }

  /// Sends this owner's pending entries in device-sequence order through the
  /// single allowlisted operation. With the disabled adapter nothing moves.
  Future<int> sendPending(PlacementLogOwner owner) async {
    if (!canSend) return 0;
    var resolved = 0;
    final pending = await _store.inState(owner, PlacementLogState.pending);
    for (final draft in pending) {
      final sent = draft.copyWith(
        state: requireTransition(draft.state, PlacementLogState.sent),
        updatedAt: _clock(),
      );
      // Compare-and-set claims the row; a concurrent drain loses and skips.
      final claimed = await _store.transition(
        owner: owner,
        clientEntryId: draft.clientEntryId,
        expected: PlacementLogState.pending,
        next: sent,
      );
      if (!claimed) continue;
      final result = await _submitSafely(
        PlacementLogSubmitOperation.fromDraft(draft),
      );
      await _store.transition(
        owner: owner,
        clientEntryId: draft.clientEntryId,
        expected: PlacementLogState.sent,
        next: _applyResult(sent, result),
      );
      resolved++;
    }
    return resolved;
  }

  Future<PlacementLogSubmitResult> _submitSafely(
    PlacementLogSubmitOperation op,
  ) async {
    try {
      return await _sync.submit(op);
    } catch (_) {
      return const PlacementLogIndeterminate('TVET_PLACEMENT_LOG.TRANSPORT');
    }
  }

  PlacementLogDraft _applyResult(
    PlacementLogDraft sent,
    PlacementLogSubmitResult result,
  ) {
    // A sync adapter that reports "unavailable" after the claim did not send:
    // the answer is unknown to us, so it is indeterminate, never committed.
    final target = result is PlacementLogSyncUnavailable
        ? PlacementLogState.indeterminate
        : stateForResult(result);
    final to = requireTransition(sent.state, target);
    return switch (result) {
      PlacementLogCommitted(:final serverEntryId, :final version) =>
        sent.copyWith(
          state: to,
          serverEntryId: serverEntryId,
          serverVersion: version,
          updatedAt: _clock(),
          clearError: true,
        ),
      PlacementLogConflict(:final code) ||
      PlacementLogRejected(:final code) ||
      PlacementLogIndeterminate(:final code) ||
      PlacementLogSyncUnavailable(
        :final code,
      ) => sent.copyWith(state: to, lastErrorCode: code, updatedAt: _clock()),
    };
  }
}
