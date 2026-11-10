import 'dart:typed_data';

import 'conduct_draft_cipher.dart';
import 'conduct_report_draft_types.dart';

export 'conduct_report_draft_types.dart';

class _StoredDraft {
  _StoredDraft({
    required this.draftId,
    required this.intentId,
    required this.schemaVersion,
    required this.sealed,
  });

  final String draftId;
  final String intentId;
  final int schemaVersion;
  final Uint8List sealed;
}

/// In-memory vault for encrypted conduct drafts. Keys are held per partition
/// and are removed together with the drafts on logout, user switch, revocation
/// or device custody change, so nothing from a previous partition survives.
class ConductReportDraftVault {
  ConductReportDraftVault({
    ConductDraftCipher? cipher,
    this.maxDraftsPerPartition = 20,
    this.schemaVersion = 1,
  }) : _cipher = cipher ?? ConductDraftCipher();

  final ConductDraftCipher _cipher;
  final int maxDraftsPerPartition;
  final int schemaVersion;

  final Map<String, Uint8List> _keys = {};
  final Map<String, List<_StoredDraft>> _drafts = {};

  DraftSaveResult saveDraft({
    required DraftPartition partition,
    required String draftId,
    required String intentId,
    required String narrative,
    required bool immediateDanger,
  }) {
    final route =
        immediateDanger ? EmergencyRoute.manualResponse : EmergencyRoute.none;
    final list = _drafts.putIfAbsent(partition.key, () => []);
    for (final existing in list) {
      if (existing.intentId == intentId) {
        return DraftSaveResult(
          outcome: DraftSaveOutcome.replayed,
          emergencyRoute: route,
          draftId: existing.draftId,
        );
      }
    }
    if (list.length >= maxDraftsPerPartition) {
      return DraftSaveResult(
        outcome: DraftSaveOutcome.quotaExceeded,
        emergencyRoute: route,
      );
    }
    final key = _keys.putIfAbsent(partition.key, _cipher.newKey);
    list.add(
      _StoredDraft(
        draftId: draftId,
        intentId: intentId,
        schemaVersion: schemaVersion,
        sealed: _cipher.seal(
          key: key,
          aad: _aad(partition, draftId, intentId, schemaVersion),
          plaintext: narrative,
        ),
      ),
    );
    return DraftSaveResult(
      outcome: DraftSaveOutcome.saved,
      emergencyRoute: route,
      draftId: draftId,
    );
  }

  /// Lists only the drafts of [partition]. Another partition's drafts are not
  /// reachable through this call by construction.
  List<DraftView> readDrafts(DraftPartition partition, {int? schemaVersion}) {
    final list = _drafts[partition.key] ?? const <_StoredDraft>[];
    final key = _keys[partition.key];
    final activeSchema = schemaVersion ?? this.schemaVersion;
    return [
      for (final draft in list) _view(partition, draft, key, activeSchema),
    ];
  }

  DraftView _view(
    DraftPartition partition,
    _StoredDraft draft,
    Uint8List? key,
    int activeSchema,
  ) {
    if (draft.schemaVersion != activeSchema) {
      return DraftView(
        draftId: draft.draftId,
        recovery: DraftRecovery.schemaChanged,
      );
    }
    if (key == null) {
      return DraftView(draftId: draft.draftId, recovery: DraftRecovery.keyLost);
    }
    final narrative = _cipher.open(
      key: key,
      aad: _aad(partition, draft.draftId, draft.intentId, draft.schemaVersion),
      sealed: draft.sealed,
    );
    if (narrative == null) {
      return DraftView(draftId: draft.draftId, recovery: DraftRecovery.keyLost);
    }
    return DraftView(
      draftId: draft.draftId,
      recovery: DraftRecovery.available,
      narrative: narrative,
    );
  }

  /// Removes every draft and key held for one principal, across all tenants
  /// and schools. Used on logout, user switch and revocation.
  void purgePrincipal(String principalId) {
    bool owned(String partitionKey) =>
        partitionKey.split('/').last == principalId;
    _drafts.removeWhere((key, _) => owned(key));
    _keys.removeWhere((key, _) => owned(key));
  }

  /// Removes everything on device custody change or device loss.
  void purgeAll() {
    _drafts.clear();
    _keys.clear();
  }

  /// Secure storage lost the partition key (reinstall, keystore reset) while
  /// sealed bytes remain: the drafts stay listed as unrecoverable rather than
  /// being shown or silently dropped.
  void keyCustodyLost(DraftPartition partition) {
    _keys.remove(partition.key);
  }

  String _aad(
    DraftPartition partition,
    String draftId,
    String intentId,
    int version,
  ) =>
      'conduct-draft|v$version|${partition.key}|$draftId|$intentId';
}
