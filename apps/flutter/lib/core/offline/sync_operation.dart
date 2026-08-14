/// Offline sync queue — queues operations when offline, processes when connected
/// Follows the sync protocol from API_DESIGN_SPEC.md Section 4
enum SyncOperationType { create, update, delete }

enum SyncStatus { pending, syncing, failed, conflicted }

enum ConflictStrategy { lastWriteWins, serverWins, clientWins, manual }

class SyncOperation {
  final String id;
  final SyncOperationType type;
  final String table;
  final String entityId;
  final Map<String, dynamic> data;
  final int timestamp;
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
    this.conflictStrategy = ConflictStrategy.lastWriteWins,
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
  }) : timestamp = timestamp ?? DateTime.now().millisecondsSinceEpoch;

  SyncOperation copyWith({
    String? id,
    SyncOperationType? type,
    String? table,
    String? entityId,
    Map<String, dynamic>? data,
    int? timestamp,
    int? retries,
    SyncStatus? status,
    bool? superseded,
    ConflictStrategy? conflictStrategy,
    String? tenantId,
    String? userId,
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
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'type': type.name,
        'table': table,
        'entityId': entityId,
        'data': data,
        'timestamp': timestamp,
        'retries': retries,
        'status': status.name,
        'superseded': superseded,
        'conflictStrategy': conflictStrategy.name,
        'tenantId': tenantId,
        'userId': userId,
        'lastError': lastError,
        'lastAttemptAt': lastAttemptAt,
        'connectivityRetryNotBeforeAt': connectivityRetryNotBeforeAt,
        'retryNotBeforeAt': retryNotBeforeAt,
        'rateLimitBucket': rateLimitBucket,
        'rateLimitObservedAt': rateLimitObservedAt,
        'leaseAcquiredAt': leaseAcquiredAt,
      };

  factory SyncOperation.fromJson(Map<String, dynamic> json) {
    final storedDeadline = json['retryNotBeforeAt'] as int?;
    final storedBucket = json['rateLimitBucket'] as String?;
    final storedObservedAt = json['rateLimitObservedAt'] as int?;
    final validRateLimitTuple = storedDeadline != null &&
        storedBucket != null &&
        storedBucket.isNotEmpty &&
        storedObservedAt != null;
    return SyncOperation(
      id: json['id'] as String,
      type: SyncOperationType.values.byName(json['type'] as String),
      table: json['table'] as String,
      entityId: (json['entityId'] as String?) ?? '',
      data: Map<String, dynamic>.from(json['data'] as Map),
      tenantId: json['tenantId'] as String,
      userId: (json['userId'] as String?) ?? '',
      conflictStrategy:
          ConflictStrategy.values.byName(json['conflictStrategy'] as String),
      retries: (json['retries'] as int?) ?? 0,
      status:
          SyncStatus.values.byName((json['status'] as String?) ?? 'pending'),
      superseded: (json['superseded'] as bool?) ?? false,
      lastError: json['lastError'] as String?,
      lastAttemptAt: json['lastAttemptAt'] as int?,
      connectivityRetryNotBeforeAt:
          json['connectivityRetryNotBeforeAt'] as int?,
      // Pre-bucket/pre-anchor builds cannot safely scope or rebase the stored
      // absolute timestamp. Release it for one server-enforced probe; any
      // active quota immediately recreates a complete, scoped tuple.
      retryNotBeforeAt: validRateLimitTuple ? storedDeadline : null,
      rateLimitBucket: validRateLimitTuple ? storedBucket : null,
      rateLimitObservedAt: validRateLimitTuple ? storedObservedAt : null,
      leaseAcquiredAt: json['leaseAcquiredAt'] as int?,
      timestamp: json['timestamp'] as int?,
    );
  }
}
