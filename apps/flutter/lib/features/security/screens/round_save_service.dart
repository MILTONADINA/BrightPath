import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/offline/intent/intent_providers.dart';
import '../../../core/offline/sync_owner_capture.dart'
    show syncOwnerUnavailableMessage;
import '../../../core/validation/sync_text_constraints.dart';
import 'round_intent_save.dart';

export 'round_intent_save.dart' show RoundSaveResult;
export 'round_save_feedback.dart' show showRoundSaveSnackBar;

/// Saves a patrol round as ONE typed `security_rounds.upsert` intent
/// (feature 57, FR-008, US-57.2).
///
/// Guards walk areas with no signal, so rounds are retained on this device
/// first and sent by `intent_id` only when online. The retired generic
/// `SyncOperation(table, entityId, data)` envelope is never queued: it was
/// reported as "saved offline" yet refused at send time (RetiredSyncEnvelope),
/// so the patrol record was silently lost. Online and offline saves share the
/// same path, so a lost response can never re-author the round.
class RoundSaveService {
  static const _uuid = Uuid();

  final IntentSaveContext _intents;
  final String Function() _newRoundId;

  /// Production wiring from a [WidgetRef]; tests use [withDeps].
  RoundSaveService(WidgetRef ref)
      : _intents = ref.read(intentSaveContextProvider),
        _newRoundId = _uuid.v4;

  @visibleForTesting
  RoundSaveService.withDeps({
    required IntentSaveContext intents,
    String Function()? newRoundId,
  })  : _intents = intents,
        _newRoundId = newRoundId ?? _uuid.v4;

  /// Saves a patrol round. The round id is minted once and becomes the
  /// intent `record_id`; tenant, school and officer stay server-derived.
  Future<RoundSaveResult> saveRound({
    required String checkpoint,
    String? status,
    String? notes,
    DateTime Function() now = DateTime.now,
  }) async {
    final normalizedCheckpoint = checkpoint.trim();
    final checkpointError = validateBoundedSyncText(
      normalizedCheckpoint,
      maxLength: 255,
      requiredMessage: 'Checkpoint is required',
    );
    if (checkpointError != null) {
      return RoundSaveResult(success: false, errorMessage: checkpointError);
    }
    // Sample the partition BEFORE any await: on a shared device the session
    // can change while a slow write is in flight.
    final partition = _intents.partition();
    if (partition == null) {
      return const RoundSaveResult(
        success: false,
        errorMessage: syncOwnerUnavailableMessage,
      );
    }
    return saveRoundIntent(
      intents: _intents,
      partition: partition,
      roundId: _newRoundId(),
      checkpoint: normalizedCheckpoint,
      occurredAt: now(),
      status: status,
      notes: notes?.trim(),
    );
  }
}
