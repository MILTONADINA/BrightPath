import 'package:drift/drift.dart';

import '../app_database.dart';
import '../conduct_drafts_table.dart';

part 'conduct_drafts_dao.g.dart';

enum ConductDraftInsertOutcome { inserted, replayed, quotaExceeded }

class ConductDraftInsertResult {
  const ConductDraftInsertResult(this.outcome, [this.draftId]);

  final ConductDraftInsertOutcome outcome;
  final String? draftId;
}

/// Partition-scoped access to sealed conduct drafts (FR-018).
///
/// Every read and write names the exact principal/tenant/school partition key.
/// The per-partition item and byte bounds and the intent replay check run in
/// one SQLite transaction, so two concurrent saves cannot exceed the bound or
/// store one intent twice.
@DriftAccessor(tables: [ConductDrafts])
class ConductDraftsDao extends DatabaseAccessor<AppDatabase>
    with _$ConductDraftsDaoMixin {
  ConductDraftsDao(super.db);

  /// Upper bound on any listing, independent of the configured quota.
  static const int maxListed = 100;

  Future<List<ConductDraft>> listForPartition(String partitionKey) =>
      (select(conductDrafts)
            ..where((r) => r.partitionKey.equals(partitionKey))
            ..orderBy([(r) => OrderingTerm.asc(r.createdAt)])
            ..limit(maxListed))
          .get();

  Future<ConductDraft?> findDraft(String partitionKey, String draftId) =>
      (select(conductDrafts)
            ..where(
              (r) =>
                  r.partitionKey.equals(partitionKey) &
                  r.draftId.equals(draftId),
            ))
          .getSingleOrNull();

  Future<ConductDraft?> findByIntent(String partitionKey, String intentId) =>
      (select(conductDrafts)
            ..where(
              (r) =>
                  r.partitionKey.equals(partitionKey) &
                  r.intentId.equals(intentId),
            ))
          .getSingleOrNull();

  /// Inserts [row] unless its intent already exists in the partition (replay)
  /// or the partition already holds [maxDrafts] drafts or [maxBytes] bytes.
  Future<ConductDraftInsertResult> insertBounded(
    ConductDraftsCompanion row, {
    required int maxDrafts,
    required int maxBytes,
  }) =>
      transaction(() async {
        final partitionKey = row.partitionKey.value;
        final existing = await findByIntent(partitionKey, row.intentId.value);
        if (existing != null) {
          return ConductDraftInsertResult(
            ConductDraftInsertOutcome.replayed,
            existing.draftId,
          );
        }
        final count = conductDrafts.draftId.count();
        final bytes = conductDrafts.ciphertextBytes.sum();
        final totals = await (selectOnly(conductDrafts)
              ..addColumns([count, bytes])
              ..where(conductDrafts.partitionKey.equals(partitionKey)))
            .getSingle();
        final held = totals.read(count) ?? 0;
        final heldBytes = totals.read(bytes) ?? 0;
        if (held >= maxDrafts ||
            heldBytes + row.ciphertextBytes.value > maxBytes) {
          return const ConductDraftInsertResult(
            ConductDraftInsertOutcome.quotaExceeded,
          );
        }
        await into(conductDrafts).insert(row);
        return ConductDraftInsertResult(
          ConductDraftInsertOutcome.inserted,
          row.draftId.value,
        );
      });

  Future<int> deleteDraft(String partitionKey, String draftId) =>
      (delete(conductDrafts)
            ..where(
              (r) =>
                  r.partitionKey.equals(partitionKey) &
                  r.draftId.equals(draftId),
            ))
          .go();

  Future<int> countForPartition(String partitionKey) async {
    final count = conductDrafts.draftId.count();
    final row = await (selectOnly(conductDrafts)
          ..addColumns([count])
          ..where(conductDrafts.partitionKey.equals(partitionKey)))
        .getSingle();
    return row.read(count) ?? 0;
  }

  /// Removes every draft outside [partitionKey]: one active partition per
  /// device, so nothing from a previous principal, tenant or school survives.
  Future<int> deleteOutsidePartition(String partitionKey) =>
      (delete(conductDrafts)
            ..where((r) => r.partitionKey.equals(partitionKey).not()))
          .go();

  /// Logout, revocation, custody change or device loss: [keepPrincipalId]
  /// null removes every draft; otherwise only that principal's drafts remain.
  Future<int> deleteAllExceptPrincipal(String? keepPrincipalId) {
    final query = delete(conductDrafts);
    if (keepPrincipalId != null) {
      query.where((r) => r.principalId.equals(keepPrincipalId).not());
    }
    return query.go();
  }

  /// Partition keys that still hold ciphertext; used to sweep orphan keys.
  /// Not limited: a truncated set would make the sweep delete a live key. It
  /// stays small because the store keeps one active partition per device.
  Future<Set<String>> partitionKeys() async {
    final query = selectOnly(conductDrafts, distinct: true)
      ..addColumns([conductDrafts.partitionKey]);
    final rows = await query.get();
    return {
      for (final r in rows)
        if (r.read(conductDrafts.partitionKey) != null)
          r.read(conductDrafts.partitionKey)!,
    };
  }
}
