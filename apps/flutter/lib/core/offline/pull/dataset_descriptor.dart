/// Wire model of the server dataset descriptor (FR-001), mirroring
/// backend/src/offline/offline-preload.types.ts. Parsing is strict: any
/// missing or malformed mandatory field rejects the descriptor, and an
/// unparsed descriptor is never shown as complete.
library;

enum DatasetStatus { available, unavailable, stale }

enum LeaseState { active, expired, revoked, unavailable }

/// Server reasons that mean the device may hold content that must now lock.
const staleReasons = <String>{
  'SCOPE_REVOKED',
  'SCOPE_NARROWED',
  'CURSOR_GAP',
  'LEASE_EXPIRED',
  'LEASE_REVOKED',
};

/// Why this descriptor says access itself is over: an expired or revoked lease,
/// or a scope or lease reason. A cursor gap is about the copy, not about access,
/// and a lease that could not be issued names no revocation.
String? endedAuthority(DatasetDescriptor? descriptor) {
  if (descriptor == null) return null;
  final state = descriptor.lease?.state;
  if (state == LeaseState.expired || state == LeaseState.revoked) {
    return 'LEASE_${state!.name.toUpperCase()}';
  }
  for (final reason in descriptor.reasons) {
    if (reason != 'CURSOR_GAP' && staleReasons.contains(reason)) return reason;
  }
  return null;
}

/// Client-observed reasons, never sent to the server.
const reasonSignInRequired = 'SIGN_IN_REQUIRED';
const reasonFirstRunOffline = 'FIRST_RUN_OFFLINE';
const reasonNotPreloaded = 'NOT_PRELOADED';
const reasonLocalStoreUnavailable = 'LOCAL_STORE_UNAVAILABLE';
const reasonPartitionFenced = 'PARTITION_FENCED';
const reasonClockRollback = 'CLOCK_ROLLBACK';
const reasonJourneyNotAdmitted = 'JOURNEY_NOT_ADMITTED';
const reasonPageOverBound = 'CAPACITY_CAP_REACHED';
const reasonRateLimitedDeferred = 'RATE_LIMITED_DEFERRED';
const reasonStorageBoundExceeded = 'STORAGE_BOUND_EXCEEDED';

class LeaseSummary {
  const LeaseSummary({
    required this.leaseId,
    required this.state,
    required this.issuedAt,
    required this.expiresAt,
    required this.token,
  });

  final String? leaseId;
  final LeaseState state;
  final DateTime? issuedAt;

  /// Server-issued monotonic expiry; the device clock never extends it.
  final DateTime? expiresAt;
  final String? token;

  static LeaseSummary? tryParse(Object? raw) {
    if (raw is! Map) return null;
    final state = _enumByName(LeaseState.values, raw['state']);
    if (state == null) return null;
    return LeaseSummary(
      leaseId: raw['lease_id'] as String?,
      state: state,
      issuedAt: _date(raw['issued_at']),
      expiresAt: _date(raw['expires_at']),
      token: raw['token'] as String?,
    );
  }

  Map<String, Object?> toJson() => {
        'lease_id': leaseId,
        'state': state.name.toUpperCase(),
        'issued_at': issuedAt?.toIso8601String(),
        'expires_at': expiresAt?.toIso8601String(),
        'token': token,
      };
}

class DatasetDescriptor {
  const DatasetDescriptor({
    required this.datasetId,
    required this.schemaVersion,
    required this.sourceVersion,
    required this.observedAt,
    required this.completeness,
    required this.pageCount,
    required this.expiresAt,
    required this.maxRows,
    required this.maxBytes,
    required this.revocationPolicy,
    required this.lease,
    required this.status,
    required this.reasons,
  });

  final String datasetId;
  final int schemaVersion;
  final String? sourceVersion;

  /// Server observation instant: the freshness shown to the user.
  final DateTime observedAt;

  /// 'COMPLETE' | 'PARTIAL' | 'NONE'.
  final String completeness;
  final int pageCount;
  final DateTime? expiresAt;
  final Map<String, int> maxRows;
  final int? maxBytes;
  final String? revocationPolicy;
  final LeaseSummary? lease;
  final DatasetStatus status;
  final List<String> reasons;

  /// True when the server declared at least one row or byte bound (FR-001).
  bool get declaresCapacity => maxRows.isNotEmpty || maxBytes != null;

  static DatasetDescriptor? tryParse(Object? raw) {
    if (raw is! Map) return null;
    final status = _enumByName(DatasetStatus.values, raw['status']);
    final observedAt = _date(raw['observed_at']);
    final schema = raw['schema_version'];
    final pages = raw['page_count'];
    final id = raw['dataset_id'];
    final completeness = raw['completeness'];
    final reasons = raw['reasons'];
    if (status == null ||
        observedAt == null ||
        schema is! int ||
        pages is! int ||
        id is! String ||
        completeness is! String ||
        !const {'COMPLETE', 'PARTIAL', 'NONE'}.contains(completeness) ||
        reasons is! List) {
      return null;
    }
    final capacity = raw['capacity'];
    final rows = <String, int>{};
    if (capacity is Map && capacity['max_rows'] is Map) {
      (capacity['max_rows'] as Map).forEach((k, v) {
        if (k is String && v is int) rows[k] = v;
      });
    }
    return DatasetDescriptor(
      datasetId: id,
      schemaVersion: schema,
      sourceVersion: raw['source_version'] as String?,
      observedAt: observedAt,
      completeness: completeness,
      pageCount: pages,
      expiresAt: _date(raw['expires_at']),
      maxRows: rows,
      maxBytes: capacity is Map ? capacity['max_bytes'] as int? : null,
      revocationPolicy: raw['revocation_policy'] as String?,
      lease: LeaseSummary.tryParse(raw['lease']),
      status: status,
      reasons: reasons.map((r) => '$r').toList(growable: false),
    );
  }

  Map<String, Object?> toJson() => {
        'dataset_id': datasetId,
        'schema_version': schemaVersion,
        'source_version': sourceVersion,
        'observed_at': observedAt.toIso8601String(),
        'completeness': completeness,
        'page_count': pageCount,
        'expires_at': expiresAt?.toIso8601String(),
        'capacity': {'max_rows': maxRows, 'max_bytes': maxBytes},
        'revocation_policy': revocationPolicy,
        'lease': lease?.toJson(),
        'status': status.name.toUpperCase(),
        'reasons': reasons,
      };
}

T? _enumByName<T extends Enum>(List<T> values, Object? raw) {
  if (raw is! String) return null;
  for (final v in values) {
    if (v.name.toUpperCase() == raw) return v;
  }
  return null;
}

DateTime? _date(Object? raw) =>
    raw is String ? DateTime.tryParse(raw)?.toUtc() : null;
