// BPB-API-REPLAY FR-011 / US-56.5 — when may a request be re-fetched after a
// 401 refresh (or resent after a timeout)?
//
// The generic "re-fetch any request after a 401" behaviour is NONCONFORMING
// (feature 56 FR-011). Until the full native transport replacement lands
// (feature 56 Out of Scope), this rule fails closed:
//  * GET, HEAD and OPTIONS may be re-fetched (no effect);
//  * a request inside the offline sync replay scope may be re-fetched only when
//    it carries the durable operation id as its Idempotency-Key (the bound
//    intent) and the signed-in principal, tenant and session generation are
//    unchanged (ADR-012 F5);
//  * a request carrying a generated policy may be re-fetched only when the
//    policy allows the trigger and its whole binding is unchanged;
//  * anything else is refused: the caller receives the original 401 and must
//    query the original intent (RECONCILE_BEFORE_RETRY).

/// Generated per-operation client replay policy (x-brightpath-replay).
enum ClientReplayPolicy {
  never,
  afterRefresh,
  afterDelay,
  reconcileBeforeRetry,
}

enum ClientReplayTrigger { http401, timeout }

/// RequestOptions.extra key for a generated policy (set only by generated
/// operation wrappers; none exists yet).
const replayPolicyExtraKey = 'bp_replay_policy';

/// RequestOptions.extra key for the binding recorded before the first send.
const replayBindingExtraKey = 'bp_replay_binding';

/// RequestOptions.extra key for the sync replay binding recorded before send.
const syncReplayBindingExtraKey = 'bp_sync_replay_binding';

const safeReplayMethods = {'GET', 'HEAD', 'OPTIONS'};

bool isSafeReplayMethod(String method) =>
    safeReplayMethods.contains(method.toUpperCase());

/// Everything a replay must keep unchanged. A null field means "unknown",
/// which never matches (fail closed).
class ReplayBinding {
  final String? principal;
  final String? scope;
  final String? bodyDigest;
  final String? operation;
  final String? intentId;
  final String? idempotencyKey;
  final String? sessionGeneration;

  const ReplayBinding({
    this.principal,
    this.scope,
    this.bodyDigest,
    this.operation,
    this.intentId,
    this.idempotencyKey,
    this.sessionGeneration,
  });

  List<String?> get _fields => [
    principal,
    scope,
    bodyDigest,
    operation,
    intentId,
    idempotencyKey,
    sessionGeneration,
  ];

  /// True when every field is known and equal.
  bool sameAs(ReplayBinding other) {
    final a = _fields;
    final b = other._fields;
    for (var i = 0; i < a.length; i++) {
      if (a[i] == null || a[i]!.isEmpty || a[i] != b[i]) return false;
    }
    return true;
  }
}

/// The offline sync replay binding: the durable operation id is the intent and
/// the Idempotency-Key; principal and tenant come from the queued owner.
/// ADR-012 F5 / section 5: [sessionGeneration] is the custody-entry generation
/// (`bp_generation`) the intent was captured under before send, and the one
/// read from the entry after refresh. A refresh keeps it; a re-login changes
/// it. A missing generation on either side never matches (fail closed).
class SyncReplayBinding {
  final String operationId;
  final String? idempotencyKey;
  final String? principal;
  final String? tenant;
  final String? sessionGeneration;

  const SyncReplayBinding({
    required this.operationId,
    required this.idempotencyKey,
    required this.principal,
    required this.tenant,
    required this.sessionGeneration,
  });

  bool sameAs(SyncReplayBinding other) =>
      operationId.isNotEmpty &&
      idempotencyKey == operationId &&
      other.idempotencyKey == operationId &&
      other.operationId == operationId &&
      principal != null &&
      principal!.isNotEmpty &&
      principal == other.principal &&
      tenant != null &&
      tenant!.isNotEmpty &&
      tenant == other.tenant &&
      sessionGeneration != null &&
      sessionGeneration!.isNotEmpty &&
      sessionGeneration == other.sessionGeneration;
}

enum ReplayVerdict { replay, reconcileBeforeRetry }

/// FR-011 decision. [syncOriginal]/[syncCurrent] are the sync-scope binding
/// before send and after refresh; [original]/[current] the generated-policy
/// binding. Any missing piece fails closed.
ReplayVerdict decideClientReplay({
  required ClientReplayTrigger trigger,
  required String method,
  ClientReplayPolicy? policy,
  ReplayBinding? original,
  ReplayBinding? current,
  SyncReplayBinding? syncOriginal,
  SyncReplayBinding? syncCurrent,
}) {
  if (isSafeReplayMethod(method)) return ReplayVerdict.replay;
  if (trigger == ClientReplayTrigger.http401 &&
      syncOriginal != null &&
      syncCurrent != null &&
      syncOriginal.sameAs(syncCurrent)) {
    return ReplayVerdict.replay;
  }
  final allowed =
      (trigger == ClientReplayTrigger.http401 &&
          policy == ClientReplayPolicy.afterRefresh) ||
      (trigger == ClientReplayTrigger.timeout &&
          policy == ClientReplayPolicy.afterDelay);
  if (allowed &&
      original != null &&
      current != null &&
      original.sameAs(current)) {
    return ReplayVerdict.replay;
  }
  return ReplayVerdict.reconcileBeforeRetry;
}
