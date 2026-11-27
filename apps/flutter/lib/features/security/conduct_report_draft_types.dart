import 'dart:convert';
import 'dart:typed_data';

import 'conduct_draft_cipher.dart';

/// Offline conduct report drafts (FR-018, US-60.8).
///
/// Drafts live only in an encrypted principal/tenant/school partition. Each
/// partition has its own key; the sealed bytes are bound to the partition via
/// AAD. Saving never promises background sync as protection: an immediate
/// danger report is routed to manual or emergency response instead.
enum DraftRecovery { available, keyLost, schemaChanged }

enum EmergencyRoute { none, manualResponse }

enum DraftSaveOutcome { saved, replayed, quotaExceeded }

class DraftPartition {
  const DraftPartition({
    required this.principalId,
    required this.tenantId,
    required this.schoolId,
  });

  final String principalId;
  final String tenantId;
  final String schoolId;

  String get key => '$tenantId/$schoolId/$principalId';
}

class DraftSaveResult {
  const DraftSaveResult({
    required this.outcome,
    required this.emergencyRoute,
    this.draftId,
  });

  final DraftSaveOutcome outcome;
  final EmergencyRoute emergencyRoute;
  final String? draftId;

  /// Offline drafts are never presented as protected by background sync.
  bool get promisesBackgroundSync => false;
}

class DraftView {
  const DraftView({
    required this.draftId,
    required this.recovery,
    this.narrative,
  });

  final String draftId;
  final DraftRecovery recovery;

  /// Null unless [recovery] is [DraftRecovery.available].
  final String? narrative;
}

/// Truthful report states (FR-018). No "syncing" state promises protection;
/// [received] is set only from a server acknowledgement of the same intent.
enum ConductReportStatus {
  editing,
  savedOnDevice,
  notSent,
  received,
  quotaFull,
  saveFailed,
}

/// States in which a saved draft may be sent (again, under the same intent).
const conductSendableStatuses = {
  ConductReportStatus.savedOnDevice,
  ConductReportStatus.notSent,
};

/// AAD binding a ciphertext to its schema, partition, draft and intent.
String conductDraftAad(
  DraftPartition partition,
  String draftId,
  String intentId,
  int schemaVersion,
) =>
    'conduct-draft|v$schemaVersion|${partition.key}|$draftId|$intentId';

/// Opens one sealed draft truthfully: a schema change, missing key, wrong
/// partition or corrupted bytes is reported, never shown or invented.
DraftView openSealedDraft({
  required ConductDraftCipher cipher,
  required DraftPartition partition,
  required String draftId,
  required String intentId,
  required int draftSchemaVersion,
  required int activeSchemaVersion,
  required Uint8List? key,
  required Uint8List sealed,
}) {
  if (draftSchemaVersion != activeSchemaVersion) {
    return DraftView(draftId: draftId, recovery: DraftRecovery.schemaChanged);
  }
  final narrative = key == null
      ? null
      : cipher.open(
          key: key,
          aad: conductDraftAad(
            partition,
            draftId,
            intentId,
            draftSchemaVersion,
          ),
          sealed: sealed,
        );
  if (narrative == null) {
    return DraftView(draftId: draftId, recovery: DraftRecovery.keyLost);
  }
  return DraftView(
    draftId: draftId,
    recovery: DraftRecovery.available,
    narrative: narrative,
  );
}

/// The whole form is sealed as one plaintext; empty fields are left out.
String encodeConductDraft(Map<String, String> fields) => jsonEncode({
      for (final e in fields.entries)
        if (e.value.isNotEmpty) e.key: e.value,
    });

/// Returns null for a draft that cannot be opened; never invents content.
Map<String, dynamic>? decodeConductDraft(String? plaintext) {
  try {
    final value = jsonDecode(plaintext ?? '');
    return value is Map<String, dynamic> ? value : null;
  } on FormatException {
    return null;
  }
}
