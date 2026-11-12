import '../../../core/offline/pending_read_model.dart';
import '../../../core/offline/sync_queue.dart';
import '../models/round_view.dart';
import 'observation_operation.dart';

/// A captured observation still in this device's outbox, with its local state.
class QueuedObservation {
  final RoundObservation observation;
  final SyncStatus status;

  const QueuedObservation(this.observation, this.status);

  /// Conflicted / failed records need the officer; they are never "observed".
  bool get needsAttention =>
      status == SyncStatus.conflicted ||
      status == SyncStatus.failed ||
      status == SyncStatus.indeterminate;
}

/// The owner's queued observations for [roundId]. Records of another user or
/// tenant on a shared device are excluded, and a malformed record is skipped
/// (the drain dead-letters it) rather than shown as an observation.
List<QueuedObservation> queuedObservationsForRound(
  SyncQueueManager queue, {
  required String roundId,
  required String? tenantId,
  required String? userId,
}) {
  final out = <QueuedObservation>[];
  final ops = ownedQueuedCreates(
    queue,
    table: SecurityObservationOperation.table,
    tenantId: tenantId,
    userId: userId,
  );
  for (final op in ops) {
    if (op.status == SyncStatus.committed) continue;
    try {
      final decoded = SecurityObservationOperation.decode(op);
      if (decoded.roundId != roundId) continue;
      final body = decoded.body;
      out.add(
        QueuedObservation(
          RoundObservation(
            id: body['id'] as String,
            roundId: roundId,
            checkpoint: body['checkpoint'] as String,
            capturedAt: DateTime.parse(body['captured_at'] as String),
            locationPresent: body['location_present'] as bool,
            late: false,
            status: body['status'] as String,
            capturedOffline: true,
          ),
          op.status,
        ),
      );
    } on FormatException {
      continue;
    }
  }
  return out;
}

/// Drops queued records the server already holds (same intent id): the stored
/// row wins and is the only one shown.
List<QueuedObservation> unsyncedOnly(
  List<QueuedObservation> queued,
  Iterable<RoundObservation> server,
) {
  final serverIds = {for (final o in server) o.id};
  return [
    for (final q in queued)
      if (!serverIds.contains(q.observation.id)) q,
  ];
}
