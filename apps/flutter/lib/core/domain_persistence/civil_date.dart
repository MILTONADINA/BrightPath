// Feature 14 FR-005 (BP-BLUEPRINT-0033-001): civil dates and instants.
//
// A civil date (`@db.Date`: attendance day, due date) is read exactly as the
// stored `YYYY-MM-DD` string. It is never turned into a device-local midnight
// `DateTime`, so a phone at UTC-11, UTC+14 or across a DST change reads the
// same school day. An instant (`@db.Timestamptz`) keeps its explicit offset;
// its school civil day is derived in the school's IANA zone via TenantClock,
// never in the device zone.

import '../time/tenant_clock.dart';

final RegExp _civilDatePattern = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$');
final RegExp _offsetInstantPattern = RegExp(
  r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$',
);

/// A calendar day with no time and no zone.
class CivilDate implements Comparable<CivilDate> {
  const CivilDate._(this.year, this.month, this.day);

  /// Parse the stored wire string. Rejects anything but a real `YYYY-MM-DD`.
  factory CivilDate.parse(Object? stored) {
    final match = stored is String
        ? _civilDatePattern.firstMatch(stored)
        : null;
    if (match == null) throw const FormatException('not a civil date');
    final year = int.parse(match.group(1)!);
    final month = int.parse(match.group(2)!);
    final day = int.parse(match.group(3)!);
    // Validate with a UTC calendar only (no device zone is consulted).
    final probe = DateTime.utc(year, month, day);
    if (probe.year != year || probe.month != month || probe.day != day) {
      throw const FormatException('not a civil date');
    }
    return CivilDate._(year, month, day);
  }

  final int year;
  final int month;
  final int day;

  /// The stored string, unchanged.
  String get iso =>
      '${year.toString().padLeft(4, '0')}-'
      '${month.toString().padLeft(2, '0')}-'
      '${day.toString().padLeft(2, '0')}';

  String toJson() => iso;

  /// ISO weekday (1 = Monday) computed on the UTC calendar.
  int get weekday => DateTime.utc(year, month, day).weekday;

  /// Civil-day arithmetic on the UTC calendar (DST never applies).
  CivilDate addDays(int days) {
    final value = DateTime.utc(year, month, day).add(Duration(days: days));
    return CivilDate._(value.year, value.month, value.day);
  }

  @override
  int compareTo(CivilDate other) => iso.compareTo(other.iso);

  bool isBefore(CivilDate other) => compareTo(other) < 0;
  bool isAfter(CivilDate other) => compareTo(other) > 0;

  @override
  bool operator ==(Object other) => other is CivilDate && other.iso == iso;

  @override
  int get hashCode => iso.hashCode;

  @override
  String toString() => iso;
}

/// Read a stored civil date; the device offset is deliberately ignored.
String readCivilDate(String stored, {int deviceOffsetMinutes = 0}) =>
    CivilDate.parse(stored).iso;

/// True when [value] is an instant with an explicit `Z` or `±HH:MM` offset.
bool isOffsetInstant(String value) =>
    _offsetInstantPattern.hasMatch(value) && DateTime.tryParse(value) != null;

/// An instant that keeps the offset text it was received with.
class OffsetInstant {
  OffsetInstant._(this.raw, this.utc);

  factory OffsetInstant.parse(Object? value) {
    if (value is! String || !isOffsetInstant(value)) {
      throw const FormatException('instant must carry an explicit offset');
    }
    return OffsetInstant._(value, DateTime.parse(value).toUtc());
  }

  /// The wire text, byte-identical (offset retained).
  final String raw;

  /// The same moment in UTC; never converted to device-local time.
  final DateTime utc;

  /// The offset suffix as received, e.g. `Z`, `+03:00`, `-11:00`.
  String get offset {
    if (raw.endsWith('Z')) return 'Z';
    return raw.substring(raw.length - 6);
  }

  String toJson() => raw;

  @override
  bool operator ==(Object other) => other is OffsetInstant && other.raw == raw;

  @override
  int get hashCode => raw.hashCode;
}

/// The school civil day of an instant, in the school's IANA zone (DST aware).
CivilDate schoolCivilDayOf(DateTime instant, TenantClock schoolClock) {
  final local = schoolClock.localize(instant);
  return CivilDate.parse(
    '${local.year.toString().padLeft(4, '0')}-'
    '${local.month.toString().padLeft(2, '0')}-'
    '${local.day.toString().padLeft(2, '0')}',
  );
}
