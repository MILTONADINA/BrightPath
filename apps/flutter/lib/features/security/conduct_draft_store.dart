import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/auth_service.dart';
import '../../core/database/app_database.dart';
import '../../core/database/daos/conduct_drafts_dao.dart';
import '../../core/offline/conduct_draft_custody.dart';
import '../../core/offline/conduct_draft_key_store.dart';
import 'conduct_draft_cipher.dart';
import 'conduct_report_draft_types.dart';

/// A draft opened for submission: the persisted intent travels with it so a
/// retry after a lost response replays the same intake (FR-009, FR-018).
class OpenedConductDraft {
  const OpenedConductDraft({required this.intentId, required this.plaintext});

  final String intentId;
  final String plaintext;
}

/// Durable encrypted conduct drafts (FR-018): bounded durable intent in one
/// principal/tenant/school partition. SQLite holds ciphertext only; the
/// partition key lives in platform secure storage.
class ConductDraftStore {
  ConductDraftStore({
    required ConductDraftsDao dao,
    required ConductDraftKeyStore keys,
    ConductDraftCipher? cipher,
    this.maxDraftsPerPartition = 20,
    this.maxBytesPerDraft = 20 * 1024,
    this.schemaVersion = 1,
  })  : _dao = dao,
        _keys = keys,
        _cipher = cipher ?? ConductDraftCipher();

  final ConductDraftsDao _dao;
  final ConductDraftKeyStore _keys;
  final ConductDraftCipher _cipher;
  final int maxDraftsPerPartition;
  final int maxBytesPerDraft;
  final int schemaVersion;

  Future<DraftSaveResult> saveDraft({
    required DraftPartition partition,
    required String draftId,
    required String intentId,
    required String narrative,
    required bool immediateDanger,
  }) async {
    final route =
        immediateDanger ? EmergencyRoute.manualResponse : EmergencyRoute.none;
    DraftSaveResult result(DraftSaveOutcome outcome, [String? id]) =>
        DraftSaveResult(outcome: outcome, emergencyRoute: route, draftId: id);
    await _reconcile(partition);
    final replay = await _dao.findByIntent(partition.key, intentId);
    if (replay != null) {
      return result(DraftSaveOutcome.replayed, replay.draftId);
    }
    if (await _dao.countForPartition(partition.key) >= maxDraftsPerPartition) {
      return result(DraftSaveOutcome.quotaExceeded);
    }
    final key = await _keyFor(partition);
    final sealed = _cipher.seal(
      key: key,
      aad: conductDraftAad(partition, draftId, intentId, schemaVersion),
      plaintext: narrative,
    );
    if (sealed.length > maxBytesPerDraft) {
      return result(DraftSaveOutcome.quotaExceeded);
    }
    final inserted = await _dao.insertBounded(
      ConductDraftsCompanion.insert(
        partitionKey: partition.key,
        draftId: draftId,
        principalId: partition.principalId,
        tenantId: partition.tenantId,
        schoolId: partition.schoolId,
        intentId: intentId,
        schemaVersion: schemaVersion,
        ciphertext: sealed,
        ciphertextBytes: sealed.length,
      ),
      maxDrafts: maxDraftsPerPartition,
      maxBytes: maxDraftsPerPartition * maxBytesPerDraft,
    );
    return switch (inserted.outcome) {
      ConductDraftInsertOutcome.inserted =>
        result(DraftSaveOutcome.saved, inserted.draftId),
      ConductDraftInsertOutcome.replayed =>
        result(DraftSaveOutcome.replayed, inserted.draftId),
      ConductDraftInsertOutcome.quotaExceeded =>
        result(DraftSaveOutcome.quotaExceeded),
    };
  }

  /// Lists only [partition]'s drafts, each with a truthful recovery state.
  Future<List<DraftView>> readDrafts(DraftPartition partition) async {
    await _reconcile(partition);
    final rows = await _dao.listForPartition(partition.key);
    if (rows.isEmpty) return const [];
    final key = await _keys.read(partition.key);
    return [for (final row in rows) _view(partition, row, key)];
  }

  /// Opens one draft for submission, or null when it cannot be opened.
  Future<OpenedConductDraft?> openForSubmission(
    DraftPartition partition,
    String draftId,
  ) async {
    final row = await _dao.findDraft(partition.key, draftId);
    if (row == null) return null;
    final view = _view(partition, row, await _keys.read(partition.key));
    final plaintext = view.narrative;
    if (view.recovery != DraftRecovery.available || plaintext == null) {
      return null;
    }
    return OpenedConductDraft(intentId: row.intentId, plaintext: plaintext);
  }

  /// Removes one draft; the partition key goes with the last draft.
  Future<void> discardDraft(DraftPartition partition, String draftId) async {
    await _dao.deleteDraft(partition.key, draftId);
    if (await _dao.countForPartition(partition.key) == 0) {
      await _keys.delete(partition.key);
    }
  }

  DraftView _view(
    DraftPartition partition,
    ConductDraft row,
    Uint8List? key,
  ) =>
      openSealedDraft(
        cipher: _cipher,
        partition: partition,
        draftId: row.draftId,
        intentId: row.intentId,
        draftSchemaVersion: row.schemaVersion,
        activeSchemaVersion: schemaVersion,
        key: key,
        sealed: row.ciphertext,
      );

  /// A fresh key whenever the partition holds no ciphertext, so a key never
  /// outlives the drafts it sealed. A lost key with drafts still present gets
  /// a new key; the old drafts stay listed as unreadable.
  Future<Uint8List> _keyFor(DraftPartition partition) async {
    final existing = await _keys.read(partition.key);
    if (existing != null && await _dao.countForPartition(partition.key) > 0) {
      return existing;
    }
    final key = _cipher.newKey();
    await _keys.write(partition.key, key);
    return key;
  }

  /// One active partition per device: drafts and keys of any other principal,
  /// tenant or school are purged before this partition is read or written.
  /// This also sweeps keys orphaned by a wipe that removed only the rows.
  Future<void> _reconcile(DraftPartition partition) async {
    await _dao.deleteOutsidePartition(partition.key);
    final live = await _dao.partitionKeys();
    for (final stored in await _keys.partitionKeys()) {
      if (stored != partition.key || !live.contains(stored)) {
        await _keys.delete(stored);
      }
    }
  }
}

/// The principal/tenant/school partition, or null (deny) when any is unknown.
final conductDraftPartitionProvider = Provider<DraftPartition?>((ref) {
  final auth = ref.watch(authProvider);
  final ids = [auth.user?.id, auth.tenantId, auth.organizationId];
  if (auth.status != AuthStatus.authenticated ||
      ids.any((v) => v == null || v.isEmpty)) {
    return null;
  }
  return DraftPartition(
    principalId: ids[0]!,
    tenantId: ids[1]!,
    schoolId: ids[2]!,
  );
});

final conductDraftStoreProvider = Provider<ConductDraftStore>(
  (ref) => ConductDraftStore(
    dao: ref.watch(conductDraftsDaoProvider),
    keys: ref.watch(conductDraftKeyStoreProvider),
  ),
);

/// Drafts held for the current partition; empty when the partition is denied.
final conductDraftsProvider =
    FutureProvider.autoDispose<List<DraftView>>((ref) async {
  final partition = ref.watch(conductDraftPartitionProvider);
  if (partition == null) return const [];
  return ref.watch(conductDraftStoreProvider).readDrafts(partition);
});
