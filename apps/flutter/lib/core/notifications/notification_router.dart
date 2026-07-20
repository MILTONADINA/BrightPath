/// F-022: turns an FCM notification's `data` payload into a validated in-app
/// route, so tapping a message/grade/payment notification opens the right
/// screen instead of dumping the user on whatever screen was last shown.
///
/// Pure + dependency-free so it is unit-testable without Firebase. The data
/// contract is `{route: '/messages/<id>'}` (preferred) or
/// `{type: 'message', id: '<id>'}` (legacy/structured). Unknown or malformed
/// payloads resolve to null (ignored) — never navigate to an attacker-supplied
/// arbitrary string.
class NotificationRouter {
  const NotificationRouter._();

  /// Route prefixes the app is allowed to deep-link to. A resolved route must
  /// equal one of these or start with one followed by '/'. Mirrors the
  /// GoRouter table in app_router.dart.
  static const allowedPrefixes = <String>[
    '/home',
    '/messages',
    '/payments',
    '/grades',
    '/attendance',
    '/timetable',
    '/clinic',
    '/security',
  ];

  /// Bare feature prefixes that are allowed in payloads but have no GoRoute
  /// of their own — canonicalized to the feature's real home screen so a
  /// `{route: '/clinic'}` push opens the visits list instead of navigating to
  /// an unmatched (error) route.
  static const _bareRouteCanonical = <String, String>{
    '/clinic': '/clinic/visits',
    '/security': '/security/log',
    '/payments': '/payments/fees/current',
  };

  /// Maps a structured `type` to its route, using `id` where the screen needs
  /// an entity id.
  static String? _routeForType(String type, String? id) {
    switch (type) {
      case 'message':
      case 'conversation':
        return (id != null && id.isNotEmpty) ? '/messages/$id' : '/messages';
      case 'payment':
      case 'fee':
        return '/payments/fees/${(id != null && id.isNotEmpty) ? id : 'current'}';
      case 'grade':
      case 'grades':
      case 'grade_release': // backend grade-release push data.type
        return '/grades';
      case 'attendance':
        return '/attendance';
      case 'timetable':
        return '/timetable';
      default:
        return null;
    }
  }

  /// Resolves a validated route from a notification [data] map, or null when
  /// the payload is absent/unknown/not in the allow-list.
  static String? resolve(Map<String, dynamic>? data) {
    if (data == null) return null;

    // Preferred: explicit route key.
    final explicit = data['route'];
    if (explicit is String && _isAllowed(explicit)) {
      return _bareRouteCanonical[explicit] ?? explicit;
    }

    // Structured fallback: {type, id}. R66: also try `category` — fee-reminder /
    // absence / grade-posted pushes carry the severity in `type` and the
    // routable value ('fee'/'attendance'/'grade') only in `category`.
    final id = data['id'];
    final idStr = id is String ? id : id?.toString();
    for (final key in [data['type'], data['category']]) {
      if (key is! String) continue;
      final route = _routeForType(key, idStr);
      if (route != null && _isAllowed(route)) {
        return _bareRouteCanonical[route] ?? route;
      }
    }
    return null;
  }

  static bool _isAllowed(String route) {
    if (!route.startsWith('/')) return false;
    // Reject path traversal / scheme-y junk.
    if (route.contains('..') || route.contains('//')) return false;
    for (final p in allowedPrefixes) {
      if (route == p || route.startsWith('$p/')) return true;
    }
    return false;
  }
}
