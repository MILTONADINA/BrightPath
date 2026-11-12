import 'intent_record.dart';

/// One typed per-item result of `POST /sync/operations/batch` (FR-012).
final class IntentItemOutcome {
  final String intentId;
  final IntentState state;

  /// Stable server code (for example `SYNC.BASE_VERSION.STALE`), never text.
  final String? code;

  const IntentItemOutcome(this.intentId, this.state, [this.code]);
}

/// Answer of `GET /sync/operations/:intentId/status`.
sealed class IntentStatusAnswer {
  const IntentStatusAnswer();
}

final class IntentStatusResolved extends IntentStatusAnswer {
  final IntentState state;
  final String? conflictId;
  const IntentStatusResolved(this.state, [this.conflictId]);
}

/// The server holds no intent with this id for this principal, tenant and
/// school: no effect was recorded, so the same intent may be resent under
/// its bound idempotency key.
final class IntentStatusNotFound extends IntentStatusAnswer {
  const IntentStatusNotFound();
}

/// Unreachable, unauthenticated or malformed: stays INDETERMINATE.
final class IntentStatusUnreadable extends IntentStatusAnswer {
  const IntentStatusUnreadable();
}

const intentResultMissingCode = 'SYNC.RESULT.MISSING';
const intentResultMalformedCode = 'SYNC.RESULT.MALFORMED';
const _changedAuthorityCode = 'SYNC.AUTHORITY.CHANGED';

/// Maps the backend `SyncBatchItemStatus` (plus the `CHANGED_AUTHORITY`
/// outcome being added by the backend group). Anything unrecognised may
/// describe a possible effect, so it is INDETERMINATE, never success.
IntentState intentStateForWire(Object? status, Object? code) {
  if (code == _changedAuthorityCode) return IntentState.changedAuthority;
  return switch (status) {
    'COMMITTED' => IntentState.committed,
    'REJECTED' => IntentState.rejected,
    'PENDING' => IntentState.pending,
    'CONFLICTED' => IntentState.conflicted,
    'INDETERMINATE' => IntentState.indeterminate,
    'UNAUTHORIZED' => IntentState.unauthorized,
    'UNSUPPORTED_VERSION' => IntentState.unsupportedVersion,
    'CHANGED_AUTHORITY' => IntentState.changedAuthority,
    _ => IntentState.indeterminate,
  };
}

/// The response interceptor may wrap a body as `{success, data}`.
Object? unwrapIntentEnvelope(Object? body) {
  if (body is Map && body.containsKey('success') && body.containsKey('data')) {
    return body['data'];
  }
  return body;
}

/// Exactly one outcome per sent intent. A missing, duplicated, foreign or
/// malformed item leaves that intent INDETERMINATE (a malformed proxy
/// response after a possible effect, FR-012).
List<IntentItemOutcome> parseBatchOutcomes(Object? body, List<String> sentIds) {
  final data = unwrapIntentEnvelope(body);
  if (data is! List) {
    return [
      for (final id in sentIds)
        IntentItemOutcome(
          id,
          IntentState.indeterminate,
          intentResultMalformedCode,
        ),
    ];
  }
  final sent = sentIds.toSet();
  final byId = <String, IntentItemOutcome>{};
  final duplicated = <String>{};
  for (final item in data) {
    if (item is! Map) continue;
    final id = item['intent_id'];
    if (id is! String || !sent.contains(id)) continue;
    if (byId.containsKey(id)) duplicated.add(id);
    final code = item['code'];
    byId[id] = IntentItemOutcome(
      id,
      intentStateForWire(item['status'], code),
      code is String ? code : null,
    );
  }
  return [
    for (final id in sentIds)
      if (duplicated.contains(id))
        IntentItemOutcome(
          id,
          IntentState.indeterminate,
          intentResultMalformedCode,
        )
      else
        byId[id] ??
            IntentItemOutcome(
              id,
              IntentState.indeterminate,
              intentResultMissingCode,
            ),
  ];
}

/// Status answers name only COMMITTED, PENDING or CONFLICTED for the asked id.
IntentStatusAnswer parseStatusAnswer(Object? body, String intentId) {
  final data = unwrapIntentEnvelope(body);
  if (data is! Map || data['intent_id'] != intentId) {
    return const IntentStatusUnreadable();
  }
  final conflictId = data['conflict_id'];
  return switch (data['status']) {
    'COMMITTED' => const IntentStatusResolved(IntentState.committed),
    'PENDING' => const IntentStatusResolved(IntentState.pending),
    'CONFLICTED' => IntentStatusResolved(
        IntentState.conflicted,
        conflictId is String ? conflictId : null,
      ),
    _ => const IntentStatusUnreadable(),
  };
}
