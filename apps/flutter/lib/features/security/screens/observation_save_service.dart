import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_owner_capture.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_replay_scope.dart';
import '../../../core/offline/sync_school_stamp.dart';
import '../../../core/offline/sync_service.dart' show syncQueueProvider;
import '../data/observation_operation.dart';
import '../providers/round_providers.dart';

/// Result of recording one checkpoint observation.
class ObservationSaveResult {
  final ObservationSyncOutcome outcome;
  final String? errorMessage;

  const ObservationSaveResult(this.outcome, {this.errorMessage})
      : nothingSaved = false;

  /// The send failed and the observation could not be kept on the device.
  ObservationSaveResult.unsent()
      : outcome = ObservationSyncOutcome.rejected,
        nothingSaved = true,
        errorMessage = notSentNothingSaved;

  final bool nothingSaved;

  bool get success =>
      outcome == ObservationSyncOutcome.recorded ||
      outcome == ObservationSyncOutcome.duplicateReconciled ||
      outcome == ObservationSyncOutcome.retry;

  bool get savedOffline => outcome == ObservationSyncOutcome.retry;

  String get message => errorMessage ?? observationOutcomeMessage(outcome);
}

typedef SendObservation = Future<ObservationSyncOutcome> Function(
  SyncOperation op,
);
typedef IdentityRead = String? Function();
typedef OutboxEnqueue = Future<void> Function(SyncOperation op);
typedef OutboxSettle = Future<void> Function(String operationId);

/// Records `security_round_observation.record` (FR-010, FR-012). The outbox
/// record is written FIRST (the commit point), then sent when online; only a
/// connectivity-class failure keeps it queued. Typed refusals remove it and
/// tell the officer why. No arbitrary HTTP request is ever queued.
class ObservationSaveService {
  static const _uuid = Uuid();

  final SendObservation _send;
  final bool Function() _isOnline;
  final OutboxEnqueue _enqueue;
  final OutboxSettle _complete;
  final OutboxSettle _keep;
  final IdentityRead _tenantId;
  final IdentityRead _userId;
  final bool Function(SyncOperation) _keeps;

  ObservationSaveService(WidgetRef ref)
      : _keeps = isKeepable,
        _send = _sendFromRef(ref),
        _isOnline = (() => ref.read(isOnlineProvider)),
        // The online journal is not offline queueing (feature 27 FR-003).
        _enqueue = ((op) => ref.read(isOnlineProvider)
            ? ref.read(syncQueueProvider).enqueue(op)
            : ref.read(enqueueSyncProvider)(op)),
        _complete = ((id) => ref.read(syncQueueProvider).markCompleted(id)),
        _keep = ((_) => ref.read(syncQueueProvider).settleCustody()),
        _tenantId = (() => ref.read(authProvider).tenantId),
        _userId = (() => ref.read(authProvider).user?.id);

  @visibleForTesting
  ObservationSaveService.withDeps({
    required SendObservation send,
    required bool Function() isOnline,
    required OutboxEnqueue enqueue,
    required OutboxSettle complete,
    required IdentityRead tenantId,
    required IdentityRead userId,
    OutboxSettle? keep,
    bool Function(SyncOperation)? keeps,
  })  : _keeps = keeps ?? isKeepable,
        _send = send,
        _keep = keep ?? ((_) async {}),
        _isOnline = isOnline,
        _enqueue = enqueue,
        _complete = complete,
        _tenantId = tenantId,
        _userId = userId;

  static SendObservation _sendFromRef(WidgetRef ref) => (op) {
        final decoded = SecurityObservationOperation.decode(op);
        final reachable = ref.read(securityBackendReachableProvider.notifier);
        return reachable.track(
          () => ref
              .read(roundObservationApiProvider)
              .recordObservation(decoded.roundId, decoded.body),
        );
      };

  Future<ObservationSaveResult> record({
    required String roundId,
    required String checkpoint,
    required String status,
    required bool locationPresent,
    List<String>? requiredCheckpoints,
    DateTime Function() now = DateTime.now,
  }) async {
    final label = checkpoint.trim();
    if (label.isEmpty || label.length > 120) {
      return const ObservationSaveResult(
        ObservationSyncOutcome.rejected,
        errorMessage: 'Choose a checkpoint for this round.',
      );
    }
    if (requiredCheckpoints != null && !requiredCheckpoints.contains(label)) {
      return const ObservationSaveResult(
        ObservationSyncOutcome.rejected,
        errorMessage: 'That checkpoint is not part of this round.',
      );
    }
    final owner = captureSyncOwner(_tenantId, _userId);
    if (owner == null) {
      return const ObservationSaveResult(
        ObservationSyncOutcome.rejected,
        errorMessage: syncOwnerUnavailableMessage,
      );
    }
    final op = SecurityObservationOperation.build(
      owner: owner,
      roundId: roundId,
      observationId: _uuid.v4(),
      checkpoint: label,
      capturedAt: now(),
      locationPresent: locationPresent,
      status: status,
    );
    // Feature 27 FR-005: an observation that may not be kept is still sent.
    final kept = _keeps(op);
    if (kept) {
      try {
        await _enqueue(op);
      } catch (error) {
        return ObservationSaveResult(
          ObservationSyncOutcome.rejected,
          errorMessage: error is StateError ? error.message : '$error',
        );
      }
    }
    if (!_isOnline()) {
      if (!kept) return ObservationSaveResult.unsent();
      await _keep(op.id);
      return const ObservationSaveResult(ObservationSyncOutcome.retry);
    }
    ObservationSyncOutcome outcome;
    try {
      outcome = await runInSyncReplayScope(op, () => _send(op));
    } catch (error) {
      outcome = classifyObservationError(error);
    }
    final unconfirmed = outcome == ObservationSyncOutcome.retry;
    if (kept) await (unconfirmed ? _keep : _complete)(op.id);
    if (!kept && unconfirmed) return ObservationSaveResult.unsent();
    return ObservationSaveResult(outcome);
  }
}
