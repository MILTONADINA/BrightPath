/// Display formatting for timetable time values.
library;

/// Formats a timetable `start_time`/`end_time` value as "HH:mm" for display.
///
/// GET /timetables/entries and GET /timetables/class/:id/schedule return raw
/// Prisma rows where the Postgres `time(6)` columns surface as full ISO
/// datetime strings anchored to 1970-01-01 UTC (e.g.
/// "1970-01-01T08:00:00.000Z") — NOT "HH:MM". Rendering `substring(0, 5)`
/// of that put "1970-" in the time column.
///
/// A Z/offset-suffixed string parses to a UTC [DateTime], so `.hour`/`.minute`
/// are the UTC wall-clock values and the device timezone can never shift the
/// rendered slot time. A plain "HH:MM[:SS]" value (older fixtures, other
/// feeds) is passed through with the hour normalised to two digits. Anything
/// unparseable is returned verbatim rather than crashing the screen.
String formatTimetableTime(String? raw) {
  final s = raw?.trim() ?? '';
  if (s.isEmpty) return '';
  if (s.contains('T')) {
    final dt = DateTime.tryParse(s);
    if (dt != null) return '${_two(dt.hour)}:${_two(dt.minute)}';
  }
  final m = RegExp(r'^(\d{1,2}):(\d{2})').firstMatch(s);
  if (m != null) return '${m[1]!.padLeft(2, '0')}:${m[2]!}';
  return s;
}

String _two(int v) => v.toString().padLeft(2, '0');
