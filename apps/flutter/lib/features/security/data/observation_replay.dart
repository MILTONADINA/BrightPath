import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/offline/sync_create_preflight.dart'
    show CreateReplayConflict;
import '../../../core/offline/sync_queue.dart' show SyncOperation;
import 'observation_operation.dart';
import 'round_observation_api.dart';

/// Replays one queued `security_round_observation.record` operation. Injected
/// into the sync drain (typedef-DI, like `MessageReplay`) so the record is
/// dispatched ONLY to POST /security-ops/rounds/:roundId/observations with the
/// allowlisted body, never through `/sync/record/<table>` (FR-012).
///
/// Completes normally for `recorded` and `duplicate_reconciled` (the stored row
/// wins; a replay never overwrites a later correction). Throws
/// [ObservationReplayRejected] (a [CreateReplayConflict], so the drain marks the
/// record `conflicted` and the outbox banner shows it) for the typed failures
/// ROUND_NOT_ASSIGNED and SYNC.ROUND_TIME_AHEAD. Connectivity and 5xx errors
/// are rethrown so the drain keeps the record and retries.
typedef SecurityObservationReplay = Future<void> Function(SyncOperation op);

/// A typed, terminal observation refusal surfaced to the outbox.
class ObservationReplayRejected extends CreateReplayConflict {
  final ObservationSyncOutcome outcome;

  ObservationReplayRejected(this.outcome)
    : super(observationOutcomeMessage(outcome));
}

/// Builds the replay against [api]. Pure enough to unit-test with a fake API.
SecurityObservationReplay buildObservationReplay(RoundObservationApi api) {
  return (SyncOperation op) async {
    final decoded = SecurityObservationOperation.decode(op);
    try {
      await api.recordObservation(decoded.roundId, decoded.body);
    } catch (error) {
      final outcome = classifyObservationError(error);
      switch (outcome) {
        case ObservationSyncOutcome.recorded:
        case ObservationSyncOutcome.duplicateReconciled:
          return;
        case ObservationSyncOutcome.roundNotAssigned:
        case ObservationSyncOutcome.timeAhead:
          throw ObservationReplayRejected(outcome);
        case ObservationSyncOutcome.retry:
        case ObservationSyncOutcome.rejected:
          rethrow;
      }
    }
  };
}

/// Provides the replay wired into the SyncService provider (see the stage
/// wiring note: `if (op.table == SecurityObservationOperation.table) return
/// _observationReplay!(op);` before the generic switch).
final securityObservationReplayProvider = Provider<SecurityObservationReplay>(
  (ref) =>
      buildObservationReplay(RoundObservationApi(ref.read(apiClientProvider))),
);
