import 'dart:collection';

import '../../database/daos/offline_operation_records_dao.dart';
import '../intent/intent_record.dart';

/// Feature 57 FR-024/FR-025, feature 27 US-27.4: the read-only value the native
/// Offline section is fed from. Counts per operation id across every durable
/// mutation store, plus what could not be read.

/// The three durable mutation stores.
enum OfflineWorkStore { operationRecords, typedIntents, typedOutbox }

/// State of one logical operation, weakest first: when two stores hold one
/// intent id, the state with the higher index wins.
enum OfflineWorkState { waiting, unknownOutcome, needsAttention, locked }

/// One outstanding logical operation (or one row of one store).
typedef OfflineWorkRow = ({
  String intentId,
  String operationId,
  OfflineWorkState state,
});

/// Counts by operation id. An id the release boundary does not admit stays in
/// the map so its work is never silently dropped.
class UnifiedOfflineCounts
    extends UnmodifiableMapView<String, OfflineOperationCounts> {
  UnifiedOfflineCounts(
    super.byOperation, {
    Map<String, Map<OfflineWorkState, int>> states = const {},
    this.items = const [],
    this.stoppedIntents = const {},
    this.unreadable = const {},
    this.scopeUnknown = false,
  }) : _states = states;

  final Map<String, Map<OfflineWorkState, int>> _states;

  /// The logical operations behind the counts, for the attention list.
  final List<OfflineWorkRow> items;

  /// Why each typed intent that needs a person was stopped, by intent id.
  final Map<String, IntentState> stoppedIntents;

  /// Stores that exist but could not be read.
  final Set<OfflineWorkStore> unreadable;

  /// Principal, tenant or school unknown: nothing was read.
  final bool scopeUnknown;

  /// True when the counts may be short of the truth.
  bool get incomplete => scopeUnknown || unreadable.isNotEmpty;

  /// Per-state counts of one operation id.
  Map<OfflineWorkState, int> statesOf(String operationId) =>
      _states[operationId] ?? const {};
}
