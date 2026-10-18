import 'package:timezone/data/latest_10y.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;

typedef InstantProvider = DateTime Function();

/// Converts instants into the tenant's configured IANA timezone.
///
/// School-day data (`@db.Date`) must never be derived from the phone timezone:
/// a teacher travelling, or a device configured for another country, would
/// otherwise load and overwrite the adjacent attendance/clinic day.
class TenantClock {
  TenantClock(
    String timezone, {
    InstantProvider? instant,
  })  : _location = _locationFor(timezone),
        _instant = instant ?? DateTime.now;

  final tz.Location _location;
  final InstantProvider _instant;

  tz.TZDateTime localize(DateTime instant) =>
      tz.TZDateTime.from(instant.toUtc(), _location);

  tz.TZDateTime get now => localize(_instant());

  String get todayIso {
    final value = now;
    return '${value.year.toString().padLeft(4, '0')}-'
        '${value.month.toString().padLeft(2, '0')}-'
        '${value.day.toString().padLeft(2, '0')}';
  }

  int get weekday => now.weekday;

  static bool _initialized = false;

  static tz.Location _locationFor(String timezone) {
    final name = timezone.trim();
    if (name.isEmpty) {
      throw const FormatException('Tenant timezone is unavailable');
    }
    if (!_initialized) {
      // The 10-year database is substantially smaller for low-end phones while
      // covering every current school-day calculation this app performs.
      tz_data.initializeTimeZones();
      _initialized = true;
    }
    // The bundled tzdb has NO bare 'UTC' entry (only 'Etc/UTC'); the library
    // exposes UTC as a standalone Location instead. Without this the
    // bootstrap/unauthenticated fallback zone threw on every clock read.
    if (name == 'UTC' || name == 'Z') return tz.UTC;
    try {
      return tz.getLocation(name);
    } on tz.LocationNotFoundException {
      // The database raises LocationNotFoundException (an Exception, NOT an
      // ArgumentError) for an unknown IANA name — catching ArgumentError let
      // it escape and defeated the fail-closed contract.
      throw FormatException('Invalid tenant timezone: $name');
    }
  }
}
