import 'package:drift/drift.dart';

import '../../auth/unsynced_intent_count.dart';
import '../../database/app_database.dart';
import '../typed_operation_record.dart' show OutboxState;
import 'intent_record.dart';

/// One owner's typed work at one instant: the classified count, and exactly
/// the unsynced rows it counted, so a confirmation covers those rows only.
final class TypedWorkSnapshot {
  const TypedWorkSnapshot({
    this.count = UnsyncedIntentCount.none,
    this.intentIds = const {},
    this.outboxIds = const {},
  });

  static const empty = TypedWorkSnapshot();

  final UnsyncedIntentCount count;
  final Set<String> intentIds;
  final Set<String> outboxIds;
}

/// Owner-scoped custody of typed work at session end (ADR-012 7.1 and 7.2,
/// feature 57 FR-023): `offline_intents` and the typed `operation_outbox`,
/// across all of the owner's schools. It is the only session-end code that
/// deletes either, and every delete is predicated on principal AND tenant.
final class IntentOwnerCustody {
  const IntentOwnerCustody(this._db);
  final AppDatabase _db;

  static const _outbox = 'operation_outbox';
  static const _ownerRows = 'principal_id = ? AND tenant_id = ?';

  /// Counts by state. Throws when a store cannot be read: the caller must
  /// treat that as unknown, never as zero.
  Future<TypedWorkSnapshot> read({
    required String userId,
    required String tenantId,
  }) =>
      _db.transaction(() async {
        final totals = <_Custody, int>{};
        final intentIds = <String>{};
        final outboxIds = <String>{};
        void add(_Custody custody, String id, Set<String> into) {
          if (custody == _Custody.settled) return;
          totals[custody] = (totals[custody] ?? 0) + 1;
          into.add(id);
        }

        final t = _db.offlineIntents;
        final intents = await (_db.select(t)
              ..where(
                (r) =>
                    r.principalId.equals(userId) & r.tenantId.equals(tenantId),
              ))
            .get();
        for (final row in intents) {
          add(_ofIntent(row.state), row.intentId, intentIds);
        }
        if (await _hasOutbox()) {
          final rows = await _db.customSelect(
            'SELECT intent_id, state, effect_initiated FROM $_outbox '
            'WHERE $_ownerRows',
            variables: [
              Variable.withString(userId),
              Variable.withString(tenantId),
            ],
          ).get();
          for (final row in rows) {
            final custody = _ofOutbox(
              row.read<String>('state'),
              effectInitiated:
                  (row.readNullable<int>('effect_initiated') ?? 0) != 0,
            );
            add(custody, row.read<String>('intent_id'), outboxIds);
          }
        }
        return TypedWorkSnapshot(
          count: UnsyncedIntentCount(
            unsent: totals[_Custody.unsent] ?? 0,
            sentUnacknowledged: totals[_Custody.sent] ?? 0,
            indeterminate: totals[_Custody.indeterminate] ?? 0,
          ),
          intentIds: intentIds,
          outboxIds: outboxIds,
        );
      });

  /// Deletes the owner's settled rows, plus the unsynced rows in [named].
  /// Without [named] no unsynced row is ever deleted. Pass the snapshot only
  /// after the person confirmed its count.
  Future<void> purge({
    required String userId,
    required String tenantId,
    TypedWorkSnapshot named = TypedWorkSnapshot.empty,
  }) =>
      _db.transaction(() async {
        await (_db.delete(_db.offlineIntents)
              ..where(
                (r) =>
                    r.principalId.equals(userId) &
                    r.tenantId.equals(tenantId) &
                    (r.state.equals(IntentState.committed.name) |
                        r.intentId.isIn(named.intentIds)),
              ))
            .go();
        if (!await _hasOutbox()) return;
        await _db.customStatement(
          'DELETE FROM $_outbox WHERE $_ownerRows AND state = ?',
          [userId, tenantId, OutboxState.done.name],
        );
        for (final id in named.outboxIds) {
          await _db.customStatement(
            'DELETE FROM $_outbox WHERE $_ownerRows AND intent_id = ?',
            [userId, tenantId, id],
          );
        }
      });

  /// The outbox is created on first use, so it may not exist.
  Future<bool> _hasOutbox() async => (await _db.customSelect(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?",
        variables: [Variable.withString(_outbox)],
      ).get())
          .isNotEmpty;
}

enum _Custody { settled, unsent, sent, indeterminate }

/// An unknown stored state reads as indeterminate ([IntentState.fromName]).
_Custody _ofIntent(String state) => switch (IntentState.fromName(state)) {
      IntentState.committed => _Custody.settled,
      IntentState.sending => _Custody.sent,
      IntentState.indeterminate => _Custody.indeterminate,
      IntentState.queued ||
      IntentState.pending ||
      IntentState.rejected ||
      IntentState.conflicted ||
      IntentState.unauthorized ||
      IntentState.unsupportedVersion ||
      IntentState.changedAuthority =>
        _Custody.unsent,
    };

/// A row that may already have had an effect is never counted as unsent.
_Custody _ofOutbox(String state, {required bool effectInitiated}) =>
    switch (OutboxState.values.asNameMap()[state]) {
      OutboxState.done => _Custody.settled,
      OutboxState.sending => _Custody.sent,
      OutboxState.conflict => _Custody.unsent,
      OutboxState.pending ||
      OutboxState.locked =>
        effectInitiated ? _Custody.indeterminate : _Custody.unsent,
      OutboxState.indeterminate || null => _Custody.indeterminate,
    };
