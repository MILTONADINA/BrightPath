import '../domain/placement_log_draft.dart';
import '../domain/placement_log_state.dart';

/// Persistence port for locally held placement log entries. Every read and
/// write is predicated on the full custody owner (tenant + organization +
/// user); there is no unscoped read.
abstract interface class PlacementLogStore {
  /// Returns this install's device id, creating it once if absent.
  Future<String> deviceId(String Function() newId);

  /// Atomically reserves the next strictly increasing sequence for [deviceId].
  Future<int> nextSequence(String deviceId);

  Future<void> insert(PlacementLogDraft draft);

  /// Persists a state change for one owned entry. Returns false (and changes
  /// nothing) if the stored state is no longer [expected] or the row is not
  /// owned by [owner] — a compare-and-set, so two drains cannot both send.
  Future<bool> transition({
    required PlacementLogOwner owner,
    required String clientEntryId,
    required PlacementLogState expected,
    required PlacementLogDraft next,
  });

  /// Bounded, newest-first list for one owner and placement.
  Future<List<PlacementLogDraft>> list(
    PlacementLogOwner owner, {
    required String placementId,
    int limit = 100,
  });

  Future<List<PlacementLogDraft>> inState(
    PlacementLogOwner owner,
    PlacementLogState state, {
    int limit = 100,
  });

  /// Count of entries the server has not acknowledged for [owner].
  Future<int> countUnsynced(PlacementLogOwner owner);

  /// Moves every pending/locally-saved/indeterminate row of [owner] to
  /// `locked`. Returns how many rows were locked.
  Future<int> lockOwner(PlacementLogOwner owner);

  /// Unlocks [owner]'s locked rows back to `pending` on that owner's return.
  Future<int> unlockOwner(PlacementLogOwner owner);

  /// Deletes every row of [owner]. Returns the number of rows that were NOT
  /// yet acknowledged by the server, so the loss can be stated truthfully.
  Future<int> purgeOwner(PlacementLogOwner owner);

  /// Deletes every row on this install (device revoked / reported lost).
  /// Returns the number of unacknowledged rows destroyed.
  Future<int> purgeAll();
}

/// Upper bound applied by every store list read (spec: lists paged <= 100).
int clampPlacementLogLimit(int limit) =>
    limit < 1 ? 1 : (limit > 100 ? 100 : limit);
