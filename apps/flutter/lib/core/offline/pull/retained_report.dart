import '../../auth/offline_identity_lease.dart'
    show offlineAuthIdentityClockSkewTolerance;

/// Retained offline report custody (FR-005, BP-OFFLINE-DOCUMENT-CUSTODY-001).
///
/// The copy carries the server's as-of identity and expiry. Viewing it offline
/// never renews read authority and never implies current data: the expiry is
/// only ever narrowed, never extended, and the wall clock may only lock it.
class RetainedReportCopy {
  const RetainedReportCopy({
    required this.reportId,
    required this.reportKind,
    required this.asOfIdentity,
    required this.asOfObservedAt,
    required this.expiresAt,
    required this.lastSeenWall,
  });

  final String reportId;
  final String reportKind;
  final String asOfIdentity;
  final DateTime asOfObservedAt;
  final DateTime expiresAt;
  final DateTime lastSeenWall;

  /// Parses the server view; refuses anything that claims renewed authority
  /// or current data.
  static RetainedReportCopy? fromServer(
    Map<String, dynamic>? view,
    DateTime wallNow,
  ) {
    if (view == null ||
        view['readAuthority'] != 'NOT_RENEWED' ||
        view['currentDataImplied'] != false) {
      return null;
    }
    final observed = DateTime.tryParse('${view['asOfObservedAt']}')?.toUtc();
    final expires = DateTime.tryParse('${view['expiresAt']}')?.toUtc();
    final id = view['reportId'];
    final kind = view['reportKind'];
    final asOf = view['asOfIdentity'];
    if (observed == null ||
        expires == null ||
        id is! String ||
        kind is! String ||
        asOf is! String) {
      return null;
    }
    return RetainedReportCopy(
      reportId: id,
      reportKind: kind,
      asOfIdentity: asOf,
      asOfObservedAt: observed,
      expiresAt: expires,
      lastSeenWall: wallNow.toUtc(),
    );
  }

  /// Merges a fresh server read into an existing copy without extending it:
  /// the earlier expiry wins (an online read is not a renewal).
  RetainedReportCopy mergeNarrowing(RetainedReportCopy fresh) =>
      RetainedReportCopy(
        reportId: reportId,
        reportKind: fresh.reportKind,
        asOfIdentity: fresh.asOfIdentity,
        asOfObservedAt: fresh.asOfObservedAt,
        expiresAt:
            fresh.expiresAt.isBefore(expiresAt) ? fresh.expiresAt : expiresAt,
        lastSeenWall: fresh.lastSeenWall.isAfter(lastSeenWall)
            ? fresh.lastSeenWall
            : lastSeenWall,
      );

  RetainedReportCopy seen(DateTime wallNow) => RetainedReportCopy(
        reportId: reportId,
        reportKind: reportKind,
        asOfIdentity: asOfIdentity,
        asOfObservedAt: asOfObservedAt,
        expiresAt: expiresAt,
        lastSeenWall: wallNow.toUtc().isAfter(lastSeenWall)
            ? wallNow.toUtc()
            : lastSeenWall,
      );

  Map<String, Object?> toJson() => {
        'reportId': reportId,
        'reportKind': reportKind,
        'asOfIdentity': asOfIdentity,
        'asOfObservedAt': asOfObservedAt.toIso8601String(),
        'expiresAt': expiresAt.toIso8601String(),
        'lastSeenWall': lastSeenWall.toIso8601String(),
        'readAuthority': 'NOT_RENEWED',
        'currentDataImplied': false,
      };

  static RetainedReportCopy? fromStored(Object? raw) {
    if (raw is! Map) return null;
    final copy = fromServer(raw.cast<String, dynamic>(), DateTime.utc(1970));
    final seen = DateTime.tryParse('${raw['lastSeenWall']}')?.toUtc();
    if (copy == null || seen == null) return null;
    return RetainedReportCopy(
      reportId: copy.reportId,
      reportKind: copy.reportKind,
      asOfIdentity: copy.asOfIdentity,
      asOfObservedAt: copy.asOfObservedAt,
      expiresAt: copy.expiresAt,
      lastSeenWall: seen,
    );
  }
}

/// Null when the copy may be shown at [wallNow]; otherwise why it locks.
/// A clock set back behind an instant already seen locks (fail closed).
String? retainedReportLockReason(RetainedReportCopy copy, DateTime wallNow) {
  final at = wallNow.toUtc();
  if (copy.lastSeenWall.difference(at) >
      offlineAuthIdentityClockSkewTolerance) {
    return 'CLOCK_ROLLBACK';
  }
  if (!at.isBefore(copy.expiresAt)) return 'REPORT_EXPIRED';
  return null;
}
