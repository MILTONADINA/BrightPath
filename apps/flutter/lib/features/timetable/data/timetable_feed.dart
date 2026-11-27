import '../timetable_freshness.dart';
import '../timetable_withdrawn_view.dart';

/// What the timetable screen may present for one load (FR-013, FR-014, FR-016).
///
/// Only [current] ever carries schedule rows. Every other status shows no
/// schedule, so a draft, a withdrawn copy, an expired copy or an unauthorised
/// scope can never be rendered as the current timetable.
enum TimetableFeedStatus {
  /// The one currently published (or superseding) version, live or cached.
  current,

  /// `TIMETABLE.NO_PUBLISHED_VERSION`: "No timetable published yet". The server
  /// answers revoked and foreign requests the same way, so this reveals nothing.
  noPublishedVersion,

  /// Denied without a prior cached copy (cross-school, no capability, no own
  /// timetable on this surface): a generic "timetable unavailable".
  unavailable,

  /// An authenticated revocation was observed for a scope this device had
  /// cached: the copy was purged and the view is locked.
  locked,

  /// The cached copy outlived its custody boundary: purged, "Expired -
  /// reconnect to refresh", no schedule.
  expired,

  /// The publication was withdrawn and its effective time has passed: "There
  /// is no current timetable".
  withdrawn,
}

/// Timetable rows plus the source metadata the UI needs so an offline copy
/// never looks live (observation time, version, custody, withdrawal notice).
///
/// [cachedAt] is null for a live API response.
class TimetableFeed {
  const TimetableFeed({
    required this.rows,
    this.cachedAt,
    this.custodyBoundary,
    this.pointerVersion,
    this.custodyExpired = false,
    this.status = TimetableFeedStatus.current,
    this.freshness,
    this.withdrawnView,
    this.replacedVersionNo,
    this.replacedOn,
  });

  const TimetableFeed.live(this.rows)
    : cachedAt = null,
      custodyBoundary = null,
      pointerVersion = null,
      custodyExpired = false,
      status = TimetableFeedStatus.current,
      freshness = null,
      withdrawnView = null,
      replacedVersionNo = null,
      replacedOn = null;

  const TimetableFeed.cached(this.rows, DateTime this.cachedAt)
    : custodyBoundary = null,
      pointerVersion = null,
      custodyExpired = false,
      status = TimetableFeedStatus.current,
      freshness = null,
      withdrawnView = null,
      replacedVersionNo = null,
      replacedOn = null;

  /// A feed that shows no schedule, only [status].
  const TimetableFeed.blocked(
    this.status, {
    this.cachedAt,
    this.freshness,
    this.withdrawnView,
  }) : rows = const <Map<String, dynamic>>[],
       custodyBoundary = null,
       pointerVersion = null,
       custodyExpired =
           status == TimetableFeedStatus.expired ||
           status == TimetableFeedStatus.locked,
       replacedVersionNo = null,
       replacedOn = null;

  final List<Map<String, dynamic>> rows;
  final DateTime? cachedAt;

  /// Custody boundary the server published with the cached version (null when
  /// the cache was stored without one, which makes no expiry claim).
  final Duration? custodyBoundary;

  /// Publication pointer version the cache was pulled at (resync cursor).
  final int? pointerVersion;

  /// True when custody ended (boundary passed, or an authenticated revocation
  /// locked the scope): [rows] is empty and the scope has been purged.
  final bool custodyExpired;

  final TimetableFeedStatus status;

  /// Version, school timezone, observation time, withdrawal and daylight-saving
  /// labels of the published version (null for legacy feeds).
  final TimetableFreshness? freshness;

  /// Set when a withdrawal or supersession decided this view.
  final TimetableWithdrawnView? withdrawnView;

  /// Version number this device had before the current one superseded it
  /// ("This timetable was replaced"); null when nothing was replaced.
  final int? replacedVersionNo;

  /// When the replacing version was published.
  final DateTime? replacedOn;

  bool get isFromCache => cachedAt != null;

  /// Observation time shown to the user: the server's observation of the
  /// authorization when known, else the local sync time.
  DateTime? get observedAt => freshness?.observedAt ?? cachedAt;

  /// Schedule rows may be rendered only for the current version.
  bool get mayShowSchedule =>
      status == TimetableFeedStatus.current && !custodyExpired;

  TimetableFeed copyWith({
    List<Map<String, dynamic>>? rows,
    DateTime? cachedAt,
    TimetableFeedStatus? status,
    TimetableFreshness? freshness,
    TimetableWithdrawnView? withdrawnView,
    int? replacedVersionNo,
    DateTime? replacedOn,
  }) => TimetableFeed(
    rows: rows ?? this.rows,
    cachedAt: cachedAt ?? this.cachedAt,
    custodyBoundary: custodyBoundary,
    pointerVersion: pointerVersion,
    custodyExpired: custodyExpired,
    status: status ?? this.status,
    freshness: freshness ?? this.freshness,
    withdrawnView: withdrawnView ?? this.withdrawnView,
    replacedVersionNo: replacedVersionNo ?? this.replacedVersionNo,
    replacedOn: replacedOn ?? this.replacedOn,
  );
}

/// Display names of one slot of GET /timetables/current (US-89.6).
///
/// The view carries nullable `subject_name` and `room_name` next to the raw
/// `subject_id`/`room_id`. Only a non-blank name is kept; an id is never
/// treated as a name, so a missing name leaves the field null and the card
/// shows a neutral "Subject"/"Room" label instead.
class TimetableSlotNames {
  const TimetableSlotNames({this.subjectName, this.roomName});

  factory TimetableSlotNames.fromRow(Map<String, dynamic> row) {
    // Legacy entry rows nest the subject name (`subjects.name`) and carry the
    // room as a free-text `room` column; both are names, never ids.
    final subjects = row['subjects'];
    return TimetableSlotNames(
      subjectName:
          _name(row['subject_name']) ??
          (subjects is Map ? _name(subjects['name']) : null),
      roomName: _name(row['room_name']) ?? _name(row['room']),
    );
  }

  final String? subjectName;
  final String? roomName;

  static String? _name(Object? raw) {
    if (raw is! String) return null;
    final value = raw.trim();
    return value.isEmpty ? null : value;
  }
}
