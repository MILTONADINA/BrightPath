/// What a cached or offline timetable becomes once its publication is withdrawn.
enum TimetableWithdrawnState {
  /// A withdrawal is scheduled but not yet effective: show the copy with notice.
  noticeGiven,

  /// Effective time passed while offline: the copy is stale, say so.
  stale,

  /// Effective time passed and the policy says unavailable: show nothing.
  unavailable,

  /// Replaced by a newer published version: show the replacement notice.
  replaced,
}

class TimetableWithdrawnView {
  const TimetableWithdrawnView({
    required this.state,
    required this.mayShowSchedule,
    this.effectiveAt,
    this.notice,
  });

  final TimetableWithdrawnState state;
  final bool mayShowSchedule;
  final DateTime? effectiveAt;
  final String? notice;

  /// A draft is never presented as current: nothing here ever offers one.
  bool get presentsDraftAsCurrent => false;
}

/// Decide the cached view after a withdrawal fact.
///
/// [supersededByVersion] is the replacing published version when the server
/// reported one. [unavailableAfterEffective] is the policy choice between
/// showing a stale copy and showing none once the effective time has passed.
TimetableWithdrawnView cachedViewAfterWithdrawal({
  required DateTime now,
  required DateTime effectiveAt,
  String? notice,
  String? supersededByVersion,
  bool unavailableAfterEffective = true,
}) {
  final effective = effectiveAt.toUtc();
  if (supersededByVersion != null) {
    return TimetableWithdrawnView(
      state: TimetableWithdrawnState.replaced,
      mayShowSchedule: false,
      effectiveAt: effective,
      notice: notice,
    );
  }
  if (now.toUtc().isBefore(effective)) {
    return TimetableWithdrawnView(
      state: TimetableWithdrawnState.noticeGiven,
      mayShowSchedule: true,
      effectiveAt: effective,
      notice: notice,
    );
  }
  return TimetableWithdrawnView(
    state: unavailableAfterEffective
        ? TimetableWithdrawnState.unavailable
        : TimetableWithdrawnState.stale,
    mayShowSchedule: !unavailableAfterEffective,
    effectiveAt: effective,
    notice: notice,
  );
}
