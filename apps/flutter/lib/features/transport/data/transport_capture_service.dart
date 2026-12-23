import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_replay_actions.dart';
import '../../../core/offline/sync_replay_scope.dart';
import '../../../core/offline/sync_school_stamp.dart';
import 'transport_copy.dart';

typedef TransportSend = Future<Map<String, dynamic>> Function(
  Map<String, dynamic> queued,
);
typedef TransportQueueStep = Future<void> Function(String operationId);

/// The operator-visible result of one capture. Only [recorded] and
/// [uncertain] come from a server answer; [savedOnDevice] is never shown as a
/// custody change (FR-008).
enum TransportCaptureState { recorded, uncertain, savedOnDevice, refused }

class TransportCaptureResult {
  final TransportCaptureState state;
  final bool duplicate;
  final String message;
  final String? code;

  /// The send failed and nothing could be kept; [advice] is what to do now.
  final String? advice;

  const TransportCaptureResult(
    this.state,
    this.message, {
    this.duplicate = false,
    this.code,
  }) : advice = null;

  TransportCaptureResult.unsent(String this.advice)
      : state = TransportCaptureState.refused,
        message = '$notSentNothingSaved $advice',
        duplicate = false,
        code = null;

  /// The words to show; [notSent] is the localised "nothing was saved" line.
  String shown(String notSent) => advice == null ? message : '$notSent $advice';
}

/// Captures a boarding, alighting or incident durably first, then sends it
/// when online. The client-minted id is the replay key, so a lost response or
/// a later sync returns the one prior transition (FR-002, FR-007).
class TransportCaptureService {
  final TransportSend send;
  final bool Function() isOnline;
  final Future<void> Function(SyncOperation operation) enqueue;
  final SyncOwnerScope Function() owner;
  final TransportQueueStep complete;
  final TransportQueueStep commit;

  /// Writes the queue after a capture stays unsent, so it reads as it is.
  final TransportQueueStep? keep;

  /// Whether a capture may be kept on the device (feature 27 FR-005).
  final bool Function(SyncOperation operation) keeps;

  const TransportCaptureService({
    required this.send,
    required this.isOnline,
    required this.enqueue,
    required this.owner,
    required this.complete,
    required this.commit,
    this.keep,
    this.keeps = isKeepable,
  });

  /// [captureId] is the `event_id` (custody) or `id` (incident).
  Future<TransportCaptureResult> capture(
    String action,
    String captureId,
    Map<String, dynamic> payload,
  ) async {
    if (!transportOfflineActions.contains(action)) {
      throw ArgumentError.value(action, 'action', 'not allowlisted');
    }
    final SyncOwnerScope scope;
    try {
      scope = owner();
    } catch (_) {
      return const TransportCaptureResult(
        TransportCaptureState.refused,
        TransportCopy.notConfirmedManual,
      );
    }
    final operation = SyncOperation(
      id: '${action}_$captureId',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: '$action:$captureId',
      tenantId: scope.tenantId,
      userId: scope.userId,
      data: {...payload, offlineActionKey: action},
    );
    // Feature 27 FR-005: a capture that may not be kept is still sent.
    final kept = keeps(operation);
    if (kept) {
      try {
        await enqueue(operation);
      } catch (_) {
        // Not durably held: say so and pin the manual procedure.
        return const TransportCaptureResult(
          TransportCaptureState.refused,
          TransportCopy.notConfirmedManual,
        );
      }
    }
    Future<TransportCaptureResult> unsent() async => kept
        ? _keptUnsent(action, operation.id)
        : TransportCaptureResult.unsent(
            action == transportIncidentOfflineAction
                ? TransportCopy.emergencyNow
                : TransportCopy.notConfirmedManual,
          );
    if (!isOnline()) return unsent();
    try {
      final answer = await runInSyncReplayScope(
        operation,
        () => send(operation.data),
      );
      if (kept) await commit(operation.id);
      return _fromAnswer(action, answer);
    } catch (error) {
      final failure = classifyTransportFailure(error);
      if (failure.kind == TransportFailureKind.unconfirmed) return unsent();
      // A decided refusal recorded nothing; the capture leaves the device.
      if (kept) await complete(operation.id);
      return TransportCaptureResult(
        TransportCaptureState.refused,
        failure.message,
        code: failure.code,
      );
    }
  }

  Future<TransportCaptureResult> _keptUnsent(String action, String id) async {
    await keep?.call(id);
    return TransportCaptureResult(
      TransportCaptureState.savedOnDevice,
      action == transportIncidentOfflineAction
          ? TransportCopy.emergencyProcess
          : '${TransportCopy.savedOnDevice} ${TransportCopy.notConfirmedManual}',
    );
  }

  TransportCaptureResult _fromAnswer(
    String action,
    Map<String, dynamic> answer,
  ) {
    final duplicate = answer['duplicate'] == true;
    if (action == transportAlightingOfflineAction &&
        answer['state'] == 'uncertain') {
      final message = answer['message'];
      return TransportCaptureResult(
        TransportCaptureState.uncertain,
        message is String ? message : TransportCopy.handoverUnconfirmed,
        duplicate: duplicate,
      );
    }
    if (action == transportBoardingOfflineAction) {
      final prompt = answer['headcountPrompt'];
      return TransportCaptureResult(
        TransportCaptureState.recorded,
        prompt is String ? prompt : TransportCopy.headcountPrompt,
        duplicate: duplicate,
      );
    }
    if (action == transportIncidentOfflineAction) {
      return TransportCaptureResult(
        TransportCaptureState.recorded,
        'Report recorded. It is not a finding and no one was contacted automatically.',
        duplicate: duplicate,
      );
    }
    return TransportCaptureResult(
      TransportCaptureState.recorded,
      'Handover recorded.',
      duplicate: duplicate,
    );
  }
}
