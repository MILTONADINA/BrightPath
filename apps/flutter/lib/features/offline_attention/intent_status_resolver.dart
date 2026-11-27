import 'package:dio/dio.dart';

import '../../core/api/error_envelope_contract.dart';
import '../../core/offline/lost_response_identity.dart';
import '../../core/offline/sync_queue.dart';
import '../../core/offline/sync_read_model_handoff.dart';

/// Feature 25 (FR-009, US-25.4): the only resolver of an indeterminate
/// intent is the authenticated status read by intent
/// (GET /sync/native-offline/intents/:intentId). Nothing here replays the
/// request or mints a new key. A disabled-operation or unavailable answer
/// keeps the op waiting for reconciliation and never marks it succeeded.
enum IntentStatusResult {
  /// The server confirmed the effect; the hold is released.
  resolved,

  /// The server holds the intent but has no final outcome yet.
  stillWaiting,

  /// The server reports the intent did not complete; work stays kept.
  serverReportsNotSaved,

  /// Another save holds the server effect; the authored work is kept as a
  /// conflict for review and is never overwritten or resent.
  conflict,

  /// No catalogue operation is admitted for status reads (LB-09).
  operationNotAvailable,

  /// The read could not be completed or did not match this intent.
  unavailable,
}

/// Authenticated GET returning the decoded body.
typedef IntentStatusGet = Future<Object?> Function(
  String path,
  Map<String, dynamic> query,
);

class IntentStatusRead {
  const IntentStatusRead({
    required this.intentId,
    required this.state,
    required this.effectIds,
    required this.reconciliationId,
  });

  final String intentId;
  final String state;
  final List<String> effectIds;
  final String reconciliationId;

  /// Strict decode of `NativeOfflineJourneysIntentStatusDto` (bare or inside
  /// the `{ success, data }` wrapper). Anything else is not a status answer.
  static IntentStatusRead? tryParse(Object? body) {
    final raw = body is Map && body['data'] is Map ? body['data'] : body;
    if (raw is! Map) return null;
    final intentId = raw['intent_id'];
    final state = raw['state'];
    final reconciliationId = raw['reconciliation_id'];
    final effectIds = raw['effect_ids'];
    if (intentId is! String ||
        state is! String ||
        reconciliationId is! String ||
        reconciliationId.isEmpty ||
        effectIds is! List) {
      return null;
    }
    return IntentStatusRead(
      intentId: intentId,
      state: state,
      effectIds: [
        for (final id in effectIds)
          if (id is String) id,
      ],
      reconciliationId: reconciliationId,
    );
  }
}

const Set<String> _disabledCodes = {
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
};

Future<IntentStatusResult> resolveIntentByStatusRead({
  required IntentStatusGet get,
  required SyncQueueManager queue,
  required SyncOperation op,
  required String? organizationId,
  IntentIdentityStore? store,
}) async {
  // The status read is scoped to the ADR-006 leaf school; without it the
  // request cannot be authorized, so nothing is sent (deny by default).
  if (organizationId == null || organizationId.isEmpty) {
    return IntentStatusResult.unavailable;
  }
  final identities = store ?? IntentIdentityStore.instance;
  final identity =
      await identities.read(op.id) ?? identityForQueuedOperation(op);
  assertNoNewRequestKey(identity, op.id);
  final plan = retryPlanAfterLostResponse(
    identity,
    const ErrorOutcome(
      kind: ErrorOutcomeKind.lostResponse,
      transition: ClientTransition.checkResult,
    ),
    providerBacked: false,
  );
  final Object? body;
  try {
    body = await get(plan.statusPath(), {'organization_id': organizationId});
  } on DioException catch (error) {
    final outcome = decodeDioFailure(error);
    return _disabledCodes.contains(outcome.code)
        ? IntentStatusResult.operationNotAvailable
        : IntentStatusResult.unavailable;
  } catch (_) {
    return IntentStatusResult.unavailable;
  }
  final read = IntentStatusRead.tryParse(body);
  if (read == null || read.intentId != identity.intentId) {
    return IntentStatusResult.unavailable;
  }
  final IntentIdentity merged;
  try {
    merged = identity.withServerStatus(
      effectIds: read.effectIds,
      reconciliationId: read.reconciliationId,
    );
  } on StateError {
    // A different reconciliation identity for one intent is never accepted.
    return IntentStatusResult.unavailable;
  }
  await identities.write(merged);
  switch (read.state) {
    case 'committed':
      if (requiresReadModelHandoff(op)) {
        await queue.markCommitted(op.id);
      } else {
        await queue.markCompleted(op.id);
        await identities.delete(op.id);
      }
      return IntentStatusResult.resolved;
    case 'failed':
      return IntentStatusResult.serverReportsNotSaved;
    default:
      return IntentStatusResult.stillWaiting;
  }
}

String intentStatusMessage(IntentStatusResult result) {
  switch (result) {
    case IntentStatusResult.resolved:
      return 'Confirmed: this change is saved on the server.';
    case IntentStatusResult.stillWaiting:
      return 'We are still checking the result. Nothing will be sent twice.';
    case IntentStatusResult.serverReportsNotSaved:
      return 'The server reports this change was not saved. Your work is '
          'kept; copy the details for support.';
    case IntentStatusResult.conflict:
      return 'Another save was already recorded on the server. Your work is '
          'kept; review it before anything is sent.';
    case IntentStatusResult.operationNotAvailable:
      return 'Status checks are not turned on for your school yet. Your work '
          'is kept and will not be sent twice.';
    case IntentStatusResult.unavailable:
      return 'We could not check the result right now. Your work is kept; '
          'try again later.';
  }
}
