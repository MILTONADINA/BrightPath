import 'package:uuid/uuid.dart';

import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/offline/sync_queue.dart';
import 'security_error_code.dart';

/// The single allowlisted typed operation for an offline round observation
/// (feature 33 Security, Privacy & Offline; FR-012). Its outbox `table` is the
/// operation-record discriminator; the drain dispatches it ONLY to the typed
/// replay in `observation_replay.dart`, never to a generic HTTP path.
class SecurityObservationOperation {
  static const kind = 'security_round_observation.record';
  static const table = 'security_round_observations';

  /// The exact request keys of SecurityOpsRoundObservationDto. Anything else in
  /// a stored record is refused at replay rather than forwarded.
  static const bodyKeys = {
    'id',
    'checkpoint',
    'captured_at',
    'location_present',
    'status',
  };

  static const _uuid = Uuid();

  const SecurityObservationOperation._();

  /// Builds the durable operation. [observationId] is the client `id` and the
  /// `intent_id`: it is minted once per capture and reused on every replay.
  static SyncOperation build({
    required SyncOwnerScope owner,
    required String roundId,
    required String observationId,
    required String checkpoint,
    required DateTime capturedAt,
    required bool locationPresent,
    required String status,
  }) {
    if (status != 'clear' && status != 'issue') {
      throw ArgumentError.value(status, 'status');
    }
    return SyncOperation(
      id: _uuid.v4(),
      type: SyncOperationType.create,
      table: table,
      entityId: observationId,
      tenantId: owner.tenantId,
      userId: owner.userId,
      conflictStrategy: ConflictStrategy.serverWins,
      data: <String, dynamic>{
        'operation': kind,
        'round_id': roundId,
        'id': observationId,
        'checkpoint': checkpoint,
        'captured_at': capturedAt.toUtc().toIso8601String(),
        'location_present': locationPresent,
        'status': status,
      },
    );
  }

  /// Decodes a stored record into (roundId, body). Throws [FormatException]
  /// for anything that is not exactly this operation, so a tampered or foreign
  /// record is never replayed as an arbitrary request.
  static ({String roundId, Map<String, dynamic> body}) decode(
    SyncOperation op,
  ) {
    final data = op.data;
    final roundId = data['round_id'];
    if (op.table != table ||
        op.type != SyncOperationType.create ||
        data['operation'] != kind ||
        roundId is! String ||
        !_uuidPattern.hasMatch(roundId) ||
        data['id'] != op.entityId ||
        data['id'] is! String ||
        data['checkpoint'] is! String ||
        data['captured_at'] is! String ||
        data['location_present'] is! bool ||
        (data['status'] != 'clear' && data['status'] != 'issue')) {
      throw const FormatException('Not a security_round_observation.record');
    }
    final extra = data.keys.toSet()
      ..removeAll(bodyKeys)
      ..removeAll(const {'operation', 'round_id'});
    if (extra.isNotEmpty) {
      throw const FormatException('Observation record has unexpected fields');
    }
    return (
      roundId: roundId,
      body: {for (final key in bodyKeys) key: data[key]},
    );
  }
}

final RegExp _uuidPattern = RegExp(
  r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
  caseSensitive: false,
);

/// The outcome of one observation send (online or replay).
enum ObservationSyncOutcome {
  /// Stored for the first time.
  recorded,

  /// A duplicate of an already stored observation: success, nothing re-written.
  duplicateReconciled,

  /// The round is not assigned to this officer: typed, terminal.
  roundNotAssigned,

  /// The device clock is ahead of the server: typed, needs the officer.
  timeAhead,

  /// Network or backend unavailable: keep the outbox record.
  retry,

  /// Any other refusal: the record is not stored.
  rejected,
}

const _duplicateCodes = {
  'OBSERVATION_DUPLICATE_RECONCILED',
  'SECURITY.ROUND.OBSERVATION_DUPLICATE_RECONCILED',
};
const _notAssignedCodes = {'ROUND_NOT_ASSIGNED', 'SECURITY.ROUND.NOT_ASSIGNED'};
const _timeAheadCodes = {'SYNC.ROUND_TIME_AHEAD', 'SYNC_ROUND_TIME_AHEAD'};

/// Maps a 2xx response body (`{outcome, observation}`) to an outcome.
ObservationSyncOutcome classifyObservationResponse(Object? body) {
  final outcome = body is Map ? body['outcome'] : null;
  return outcome == 'duplicate_reconciled'
      ? ObservationSyncOutcome.duplicateReconciled
      : ObservationSyncOutcome.recorded;
}

/// Maps a send failure to a typed outcome by `code`, never by status alone.
ObservationSyncOutcome classifyObservationError(Object error) {
  final api = SecurityApiError.from(error);
  final code = api?.code;
  if (_duplicateCodes.contains(code)) {
    return ObservationSyncOutcome.duplicateReconciled;
  }
  if (_notAssignedCodes.contains(code)) {
    return ObservationSyncOutcome.roundNotAssigned;
  }
  if (_timeAheadCodes.contains(code)) return ObservationSyncOutcome.timeAhead;
  if (isSecurityBackendUnavailable(error)) return ObservationSyncOutcome.retry;
  final status = api?.status;
  if (status == 401 || status == 429) return ObservationSyncOutcome.retry;
  return ObservationSyncOutcome.rejected;
}

/// Officer-facing copy for each typed failure. None claims completion.
String observationOutcomeMessage(ObservationSyncOutcome outcome) =>
    switch (outcome) {
      ObservationSyncOutcome.recorded => 'Observation recorded.',
      ObservationSyncOutcome.duplicateReconciled =>
        'Observation already recorded; nothing was duplicated.',
      ObservationSyncOutcome.roundNotAssigned =>
        'This round is not assigned to you. The observation was not recorded.',
      ObservationSyncOutcome.timeAhead =>
        'Your device time is ahead of the school server. Correct the device '
            'time and record the observation again.',
      ObservationSyncOutcome.retry =>
        'Saved on this device. It will be sent when the connection returns.',
      ObservationSyncOutcome.rejected =>
        'The observation was not accepted. Check the details and try again.',
    };
