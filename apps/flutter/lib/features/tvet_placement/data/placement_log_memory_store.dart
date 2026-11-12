import '../domain/placement_log_draft.dart';
import '../domain/placement_log_state.dart';
import 'placement_log_store.dart';

/// Non-persistent [PlacementLogStore] with the same semantics as the Drift
/// store. Used by behaviour tests; never wired as the production store, since
/// an in-memory "save" would claim a durability it does not have.
final class InMemoryPlacementLogStore implements PlacementLogStore {
  final Map<String, PlacementLogDraft> _rows = {};
  final Map<String, int> _sequences = {};
  String? _deviceId;

  @override
  Future<String> deviceId(String Function() newId) async {
    final id = _deviceId ??= newId();
    _sequences.putIfAbsent(id, () => 0);
    return id;
  }

  @override
  Future<int> nextSequence(String deviceId) async {
    final next = (_sequences[deviceId] ?? 0) + 1;
    _sequences[deviceId] = next;
    return next;
  }

  @override
  Future<void> insert(PlacementLogDraft draft) async {
    if (_rows.containsKey(draft.clientEntryId) ||
        _rows.values.any((r) => r.operationId == draft.operationId)) {
      throw StateError('duplicate placement log identity');
    }
    _rows[draft.clientEntryId] = draft;
  }

  @override
  Future<bool> transition({
    required PlacementLogOwner owner,
    required String clientEntryId,
    required PlacementLogState expected,
    required PlacementLogDraft next,
  }) async {
    final current = _rows[clientEntryId];
    if (current == null || !owner.owns(current) || current.state != expected) {
      return false;
    }
    _rows[clientEntryId] = next;
    return true;
  }

  Iterable<PlacementLogDraft> _owned(PlacementLogOwner o) =>
      _rows.values.where(o.owns);

  @override
  Future<List<PlacementLogDraft>> list(
    PlacementLogOwner owner, {
    required String placementId,
    int limit = 100,
  }) async {
    final rows =
        _owned(owner).where((r) => r.placementId == placementId).toList()
          ..sort((a, b) => b.deviceSequence.compareTo(a.deviceSequence));
    return rows.take(clampPlacementLogLimit(limit)).toList();
  }

  @override
  Future<List<PlacementLogDraft>> inState(
    PlacementLogOwner owner,
    PlacementLogState state, {
    int limit = 100,
  }) async {
    final rows = _owned(owner).where((r) => r.state == state).toList()
      ..sort((a, b) => a.deviceSequence.compareTo(b.deviceSequence));
    return rows.take(clampPlacementLogLimit(limit)).toList();
  }

  @override
  Future<int> countUnsynced(PlacementLogOwner owner) async =>
      _owned(owner).where((r) => r.state.isUnsynced).length;

  @override
  Future<int> lockOwner(PlacementLogOwner owner) async {
    var n = 0;
    for (final r in _owned(owner).toList()) {
      if (_lockable.contains(r.state)) {
        _rows[r.clientEntryId] = r.copyWith(state: PlacementLogState.locked);
        n++;
      }
    }
    return n;
  }

  @override
  Future<int> unlockOwner(PlacementLogOwner owner) async {
    var n = 0;
    for (final r in _owned(owner).toList()) {
      if (r.state == PlacementLogState.locked) {
        _rows[r.clientEntryId] = r.copyWith(state: PlacementLogState.pending);
        n++;
      }
    }
    return n;
  }

  @override
  Future<int> purgeOwner(PlacementLogOwner owner) async {
    final doomed = _owned(owner).toList();
    for (final r in doomed) {
      _rows.remove(r.clientEntryId);
    }
    return doomed.where((r) => r.state.isUnsynced).length;
  }

  @override
  Future<int> purgeAll() async {
    final lost = _rows.values.where((r) => r.state.isUnsynced).length;
    _rows.clear();
    return lost;
  }
}

/// States an involuntary sign-out freezes. `sent` is excluded: its answer is
/// still outstanding and resolves to indeterminate if it never arrives.
const Set<PlacementLogState> _lockable = {
  PlacementLogState.locallySaved,
  PlacementLogState.pending,
  PlacementLogState.indeterminate,
};

/// Same set, exported for the Drift store.
const Set<PlacementLogState> placementLogLockableStates = _lockable;
