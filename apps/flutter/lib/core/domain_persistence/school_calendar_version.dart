// Feature 14 FR-005 / FR-012: a historical civil day keeps the school
// calendar version that was effective on that day. Mirrors the backend
// `calendarVersionFor` policy; the server remains authoritative and this is
// a read-side projection only.

import 'civil_date.dart';

class SchoolCalendarVersion {
  const SchoolCalendarVersion({
    required this.version,
    required this.effectiveFrom,
  });

  factory SchoolCalendarVersion.fromJson(Map<String, Object?> json) {
    final version = json['version'];
    if (version is! int || version < 1) {
      throw const FormatException('calendar version must be a positive int');
    }
    return SchoolCalendarVersion(
      version: version,
      effectiveFrom: CivilDate.parse(json['effective_from']),
    );
  }

  final int version;
  final CivilDate effectiveFrom;
}

/// The version effective on [civilDay]: the latest `effectiveFrom` not after
/// the day, highest version on a tie. Null when no version had started.
SchoolCalendarVersion? calendarVersionFor(
  List<SchoolCalendarVersion> versions,
  CivilDate civilDay,
) {
  SchoolCalendarVersion? best;
  for (final candidate in versions) {
    if (candidate.effectiveFrom.isAfter(civilDay)) continue;
    if (best == null) {
      best = candidate;
      continue;
    }
    final order = candidate.effectiveFrom.compareTo(best.effectiveFrom);
    if (order > 0 || (order == 0 && candidate.version > best.version)) {
      best = candidate;
    }
  }
  return best;
}
