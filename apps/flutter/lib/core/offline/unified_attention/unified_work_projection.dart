import 'dart:async';

import 'package:drift/drift.dart';

import '../../database/app_database.dart';
import '../../database/daos/offline_operation_records_dao.dart';
import '../intent/intent_partition.dart';
import '../intent/intent_record.dart';
import '../intent/intent_sealer.dart';
import '../native_offline_boundary.dart' show paymentSettlementOperationId;
import '../native_operation_catalogue.dart';
import 'unified_offline_counts.dart';
import 'unified_work_readers.dart';

/// Merges the three stores into one count per logical operation (one intent id
/// inside the signed-in scope). Read-only.

/// One read of every store. A store that fails is named, never counted empty.
Future<UnifiedOfflineCounts> readUnifiedOfflineCounts(
  AppDatabase db,
  IntentPartition partition,
  IntentPayloadSealer sealer,
  bool Function(String catalogueOperationId) replays,
) async {
  final rows = <OfflineWorkRow>[];
  final unreadable = <OfflineWorkStore>{};
  final stopped = <String, IntentState>{};
  Future<void> read(
    OfflineWorkStore store,
    Future<List<OfflineWorkRow>> Function() load,
  ) async {
    try {
      rows.addAll(await load());
    } on Object {
      unreadable.add(store);
    }
  }

  await read(
    OfflineWorkStore.operationRecords,
    () => readOperationRecords(db, partition, replays),
  );
  await read(
    OfflineWorkStore.typedIntents,
    () => readTypedIntents(db, partition, sealer, stopped: stopped),
  );
  await read(
    OfflineWorkStore.typedOutbox,
    () => readTypedOutbox(db, partition),
  );
  return mergeOfflineWork(
    rows,
    unreadable: unreadable,
    stoppedIntents: stopped,
  );
}

bool _inCatalogue(String operationId) =>
    catalogueEntryFor(operationId) != null ||
    operationId == paymentSettlementOperationId;

/// One entry per intent id: the strongest state wins, and a catalogue
/// operation id is preferred over an id that has none.
UnifiedOfflineCounts mergeOfflineWork(
  Iterable<OfflineWorkRow> rows, {
  Set<OfflineWorkStore> unreadable = const {},
  Map<String, IntentState> stoppedIntents = const {},
}) {
  final merged = <String, OfflineWorkRow>{};
  for (final row in rows) {
    final held = merged[row.intentId];
    if (held == null) {
      merged[row.intentId] = row;
      continue;
    }
    merged[row.intentId] = (
      intentId: row.intentId,
      operationId:
          _inCatalogue(held.operationId) ? held.operationId : row.operationId,
      state: row.state.index > held.state.index ? row.state : held.state,
    );
  }
  final states = <String, Map<OfflineWorkState, int>>{};
  for (final row in merged.values) {
    final byState = states.putIfAbsent(row.operationId, () => {});
    byState[row.state] = (byState[row.state] ?? 0) + 1;
  }
  return UnifiedOfflineCounts(
    {
      for (final entry in states.entries)
        entry.key: OfflineOperationCounts(
          queued: entry.value[OfflineWorkState.waiting] ?? 0,
          attention: entry.value.entries
              .where((state) => state.key != OfflineWorkState.waiting)
              .fold(0, (sum, state) => sum + state.value),
        ),
    },
    states: states,
    items: List.unmodifiable(merged.values),
    stoppedIntents: Map.unmodifiable(stoppedIntents),
    unreadable: unreadable,
  );
}

/// Reads now and again after every change to a registered store table, or an
/// update notified for the outbox. Subscribes before the first read so no
/// change between the two is lost.
Stream<UnifiedOfflineCounts> watchUnifiedOfflineCounts(
  AppDatabase db,
  IntentPartition partition,
  IntentPayloadSealer sealer,
  bool Function(String catalogueOperationId) replays,
) {
  StreamSubscription<Set<TableUpdate>>? updates;
  late final StreamController<void> ticks;
  ticks = StreamController<void>(
    onListen: () {
      updates = db
          .tableUpdates(
            TableUpdateQuery.allOf([
              TableUpdateQuery.onTable(db.offlineOperationRecords),
              TableUpdateQuery.onTable(db.offlineIntents),
              const TableUpdateQuery.onTableName('operation_outbox'),
            ]),
          )
          .listen((_) => ticks.add(null));
      ticks.add(null);
    },
    onCancel: () => updates?.cancel(),
  );
  return ticks.stream.asyncMap(
    (_) => readUnifiedOfflineCounts(db, partition, sealer, replays),
  );
}
