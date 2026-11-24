part 'sync_operation_codec.dart';

/// Offline sync queue — queues operations when offline, processes when connected
/// Follows the sync protocol from API_DESIGN_SPEC.md Section 4
enum SyncOperationType { create, update, delete }

enum SyncStatus {
  pending,
  syncing,
  failed,
  conflicted,
  committed,
  indeterminate,

  /// ADR-012 section 6 / F7: retained under its owner but never dispatched
  /// because it was captured under a session generation that is no longer
  /// current (or it carries no capture generation at all). It is never
  /// dropped, never re-bound and never retried automatically; only its owner's
  /// explicit repair can clear it.
  quarantined,
}

/// LEGACY queue label only (file uploads, chat messages). FR-020 retires the
/// timestamp/server-wins/client-wins modes: catalogue mutations are typed
/// intents (core/offline/intent/) whose conflicts are recorded CONFLICTED for
/// the conflict UI. New operations default to [manual]; the three retired
/// values remain only until their last readers are migrated (wiring note).
enum ConflictStrategy { lastWriteWins, serverWins, clientWins, manual }

class SyncOperation {
  final String id;
  final SyncOperationType type;
  final String table;
  final String entityId;
  final Map<String, dynamic> data;
  final int timestamp;

  /// Monotonic durable enqueue order allocated under the queue lock. Device
  /// wall time can move backwards; stream ordering must not.
  final int? enqueueSequence;

  /// The original idempotency reservation had no recorded outcome. This copy
  /// carries a fresh request key but the same stable domain identity, so its
  /// next attempt reconciles crash-before-effect and crash-after-effect alike.
  final bool indeterminateReconciliation;
  int retries;
  SyncStatus status;
  final ConflictStrategy conflictStrategy;
  final String tenantId;

  /// Identity of the user who created this op (Supabase session user id at
  /// enqueue time). Used to fence sync drain on shared devices: an op is only
  /// replayed under the session that created it, so a second user does NOT
  /// drain the first user's writes under their own JWT (which would misattribute
  /// server-derived fields like clinic.attended_by / round.officer_id). Empty
  /// string for ops created before this field existed (legacy / migration).
  final String userId;

  /// ADR-006 leaf school (`organization_id`) the record is bound to; feature
  /// 27 FR-005. Empty only for records that predate the binding, which are
  /// never replayed automatically (they move to attention).
  final String organizationId;

  /// ADR-012 section 6 / F7: the session generation this intent was captured
  /// under, read from the custody entry at enqueue (the entry's `bp_generation`
  /// is the fencing key). A queued intent dispatches only while this equals the
  /// current generation; a different generation quarantines it and never
  /// re-binds it (O10). Empty means no capture generation: a legacy row that
  /// cannot prove which generation it belongs to, so it fails closed.
  final String captureGeneration;

  String? lastError;

  /// True once a NEWER op for the same (table, entityId, type) was enqueued
  /// while this op was already in-flight (`syncing`). The in-flight request
  /// already carries STALE data, so if it fails at the network it is dropped
  /// (not retried) — the newer op wins on apply and its retry never re-clobbers
  /// the newer intent. See SyncQueueMutations.enqueue / SyncService.processQueue.
  bool superseded;

  /// Wall-clock ms of the last drain attempt, used to anchor retry backoff to
  /// the attempt time rather than the creation timestamp. Null until first
  /// attempt; falls back to [timestamp] when computing the next retry window.
  int? lastAttemptAt;

  /// Earliest replay after a connectivity-class failure. This is separate from
  /// [retries] because an unreachable server must never exhaust the permanent
  /// failure budget, and separate from the endpoint-scoped HTTP 429 deadline.
  int? connectivityRetryNotBeforeAt;

  /// Earliest wall-clock ms when this operation may be retried after an HTTP
  /// 429. Persisted so app restarts/background isolates honor Retry-After
  /// without consuming the operation's permanent failure budget.
  int? retryNotBeforeAt;

  /// Canonical backend throttler handler paired with [retryNotBeforeAt].
  /// Persisted so restarts and newly queued work defer only the same quota.
  String? rateLimitBucket;

  /// Device wall-clock ms when the paired Retry-After deadline was observed.
  /// Lets startup preserve the server delay if network time corrects backward.
  int? rateLimitObservedAt;

  /// Wall-clock ms when a drain atomically claimed this op. A separate lease
  /// prevents a second isolate's startup recovery from replaying a request that
  /// is still genuinely in flight. Null identifies legacy unleased claims.
  int? leaseAcquiredAt;

  SyncOperation({
    required this.id,
    required this.type,
    required this.table,
    required this.entityId,
    required this.data,
    required this.tenantId,
    this.userId = '',
    this.organizationId = '',
    this.captureGeneration = '',
    this.conflictStrategy = ConflictStrategy.manual,
    this.retries = 0,
    this.status = SyncStatus.pending,
    this.superseded = false,
    this.lastError,
    this.lastAttemptAt,
    this.connectivityRetryNotBeforeAt,
    this.retryNotBeforeAt,
    this.rateLimitBucket,
    this.rateLimitObservedAt,
    this.leaseAcquiredAt,
    int? timestamp,
    this.enqueueSequence,
    this.indeterminateReconciliation = false,
  }) : timestamp = timestamp ?? DateTime.now().millisecondsSinceEpoch;

  SyncOperation copyWith({
    String? id,
    SyncOperationType? type,
    String? table,
    String? entityId,
    Map<String, dynamic>? data,
    int? timestamp,
    int? enqueueSequence,
    bool? indeterminateReconciliation,
    int? retries,
    SyncStatus? status,
    bool? superseded,
    ConflictStrategy? conflictStrategy,
    String? tenantId,
    String? userId,
    String? organizationId,
    String? captureGeneration,
    String? lastError,
    int? lastAttemptAt,
    int? connectivityRetryNotBeforeAt,
    int? retryNotBeforeAt,
    String? rateLimitBucket,
    int? rateLimitObservedAt,
    int? leaseAcquiredAt,
  }) {
    return SyncOperation(
      id: id ?? this.id,
      type: type ?? this.type,
      table: table ?? this.table,
      entityId: entityId ?? this.entityId,
      data: data ?? this.data,
      tenantId: tenantId ?? this.tenantId,
      userId: userId ?? this.userId,
      organizationId: organizationId ?? this.organizationId,
      captureGeneration: captureGeneration ?? this.captureGeneration,
      conflictStrategy: conflictStrategy ?? this.conflictStrategy,
      retries: retries ?? this.retries,
      status: status ?? this.status,
      superseded: superseded ?? this.superseded,
      lastError: lastError ?? this.lastError,
      lastAttemptAt: lastAttemptAt ?? this.lastAttemptAt,
      connectivityRetryNotBeforeAt:
          connectivityRetryNotBeforeAt ?? this.connectivityRetryNotBeforeAt,
      retryNotBeforeAt: retryNotBeforeAt ?? this.retryNotBeforeAt,
      rateLimitBucket: rateLimitBucket ?? this.rateLimitBucket,
      rateLimitObservedAt: rateLimitObservedAt ?? this.rateLimitObservedAt,
      leaseAcquiredAt: leaseAcquiredAt ?? this.leaseAcquiredAt,
      timestamp: timestamp ?? this.timestamp,
      enqueueSequence: enqueueSequence ?? this.enqueueSequence,
      indeterminateReconciliation:
          indeterminateReconciliation ?? this.indeterminateReconciliation,
    );
  }

  Map<String, dynamic> toJson() => _encodeSyncOperation(this);

  factory SyncOperation.fromJson(Map<String, dynamic> json) =>
      _decodeSyncOperation(json);
}
