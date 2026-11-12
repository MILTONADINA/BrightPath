import 'package:drift/drift.dart';

import '../domain/placement_log_draft.dart';
import '../domain/placement_log_state.dart';
import 'placement_log_memory_store.dart' show placementLogLockableStates;
import 'placement_log_row_mapper.dart';
import 'placement_log_store.dart';
import 'placement_log_tables.dart';

/// SQLite [PlacementLogStore]: parameterized SQL on placement_log_tables.dart
/// (no generated DAO; AppDatabase creates the tables once registered).
final class DriftPlacementLogStore implements PlacementLogStore {
  DriftPlacementLogStore(this._db);

  final GeneratedDatabase _db;
  static const _t = PlacementLogTableNames.drafts;
  static const _d = PlacementLogTableNames.devices;
  static const _locked = [PlacementLogState.locked];

  @override
  Future<String> deviceId(String Function() newId) {
    return _db.transaction(() async {
      final rows = await _db
          .customSelect('SELECT device_id FROM $_d LIMIT 1')
          .get();
      if (rows.isNotEmpty) return rows.first.read<String>('device_id');
      final id = newId();
      await _db.customInsert(
        'INSERT INTO $_d (device_id, last_sequence) VALUES (?, 0)',
        variables: [Variable<String>(id)],
      );
      return id;
    });
  }

  @override
  Future<int> nextSequence(String deviceId) {
    return _db.transaction(() async {
      final changed = await _db.customUpdate(
        'UPDATE $_d SET last_sequence = last_sequence + 1 WHERE device_id = ?',
        variables: [Variable<String>(deviceId)],
      );
      if (changed != 1) {
        throw StateError('Placement log device identity is missing.');
      }
      final row = await _db
          .customSelect(
            'SELECT last_sequence FROM $_d WHERE device_id = ?',
            variables: [Variable<String>(deviceId)],
          )
          .getSingle();
      return row.read<int>('last_sequence');
    });
  }

  @override
  Future<void> insert(PlacementLogDraft draft) async {
    final vars = placementLogInsertVariables(draft);
    final marks = List.filled(vars.length, '?').join(', ');
    await _db.customInsert(
      'INSERT INTO $_t ($placementLogInsertColumns) VALUES ($marks)',
      variables: vars,
    );
  }

  @override
  Future<bool> transition({
    required PlacementLogOwner owner,
    required String clientEntryId,
    required PlacementLogState expected,
    required PlacementLogDraft next,
  }) async {
    final changed = await _db.customUpdate(
      'UPDATE $_t SET state = ?, server_entry_id = ?, server_version = ?, '
      'last_error_code = ?, updated_at = ? '
      'WHERE client_entry_id = ? AND state = ? AND $placementLogOwnerWhere',
      variables: [
        Variable<String>(next.state.wire),
        Variable<String>(next.serverEntryId),
        Variable<int>(next.serverVersion),
        Variable<String>(next.lastErrorCode),
        Variable<DateTime>(next.updatedAt),
        Variable<String>(clientEntryId),
        Variable<String>(expected.wire),
        ...placementLogOwnerVariables(owner),
      ],
    );
    return changed == 1;
  }

  @override
  Future<List<PlacementLogDraft>> list(
    PlacementLogOwner owner, {
    required String placementId,
    int limit = 100,
  }) async {
    final rows = await _db
        .customSelect(
          'SELECT * FROM $_t WHERE $placementLogOwnerWhere AND placement_id = ? '
          'ORDER BY device_sequence DESC LIMIT ?',
          variables: [
            ...placementLogOwnerVariables(owner),
            Variable<String>(placementId),
            Variable<int>(clampPlacementLogLimit(limit)),
          ],
        )
        .get();
    return rows.map(placementLogFromRow).toList();
  }

  @override
  Future<List<PlacementLogDraft>> inState(
    PlacementLogOwner owner,
    PlacementLogState state, {
    int limit = 100,
  }) async {
    final rows = await _db
        .customSelect(
          'SELECT * FROM $_t WHERE $placementLogOwnerWhere AND state = ? '
          'ORDER BY device_sequence ASC LIMIT ?',
          variables: [
            ...placementLogOwnerVariables(owner),
            Variable<String>(state.wire),
            Variable<int>(clampPlacementLogLimit(limit)),
          ],
        )
        .get();
    return rows.map(placementLogFromRow).toList();
  }

  @override
  Future<int> countUnsynced(PlacementLogOwner owner) async {
    final row = await _db
        .customSelect(
          'SELECT COUNT(*) AS n FROM $_t WHERE $placementLogOwnerWhere '
          'AND state <> ?',
          variables: [
            ...placementLogOwnerVariables(owner),
            Variable<String>(PlacementLogState.committed.wire),
          ],
        )
        .getSingle();
    return row.read<int>('n');
  }

  Future<int> _moveOwner(
    PlacementLogOwner owner,
    Iterable<PlacementLogState> from,
    PlacementLogState to,
  ) {
    final states = from.toList();
    final marks = List.filled(states.length, '?').join(', ');
    return _db.customUpdate(
      'UPDATE $_t SET state = ?, updated_at = ? '
      'WHERE $placementLogOwnerWhere AND state IN ($marks)',
      variables: [
        Variable<String>(to.wire),
        Variable<DateTime>(DateTime.now().toUtc()),
        ...placementLogOwnerVariables(owner),
        for (final s in states) Variable<String>(s.wire),
      ],
    );
  }

  @override
  Future<int> lockOwner(PlacementLogOwner owner) =>
      _moveOwner(owner, placementLogLockableStates, PlacementLogState.locked);

  @override
  Future<int> unlockOwner(PlacementLogOwner owner) =>
      _moveOwner(owner, _locked, PlacementLogState.pending);

  @override
  Future<int> purgeOwner(PlacementLogOwner owner) {
    return _db.transaction(() async {
      final lost = await countUnsynced(owner);
      await _db.customUpdate(
        'DELETE FROM $_t WHERE $placementLogOwnerWhere',
        variables: placementLogOwnerVariables(owner),
        updateKind: UpdateKind.delete,
      );
      return lost;
    });
  }

  @override
  Future<int> purgeAll() {
    return _db.transaction(() async {
      final row = await _db
          .customSelect(
            'SELECT COUNT(*) AS n FROM $_t WHERE state <> ?',
            variables: [Variable<String>(PlacementLogState.committed.wire)],
          )
          .getSingle();
      await _db.customUpdate('DELETE FROM $_t', updateKind: UpdateKind.delete);
      return row.read<int>('n');
    });
  }
}
