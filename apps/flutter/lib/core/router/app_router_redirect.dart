import 'package:flutter/foundation.dart';

import '../auth/auth_service.dart';
import '../auth/role_implications.dart';
import 'auth_compliance_routes.dart';

/// Routes that require specific roles. Routes not listed here are accessible
/// to any authenticated user.
const _roleGuards = <String, List<String>>{
  '/attendance': ['teacher', 'admin'],
  '/attendance/mark': ['teacher', 'admin'],
  '/grades/entry': ['teacher', 'admin'],
  '/payments': ['parent', 'student'],
  '/clinic': ['nurse', 'admin', 'principal'],
  '/security': ['security', 'admin', 'principal'],
  // Presentation only; the server's @Roles and release profile decide.
  '/transport': [
    'driver',
    'transport_officer',
    'admin',
    'school_admin',
    'principal',
  ],
};

/// Pure redirect decision shared by the router and offline cold-start tests.
String? redirectForAuthState(AuthState authState, String location) {
  const identityErrorRoute = '/account/identity-unavailable';
  if (authState.status == AuthStatus.identityUnavailable) {
    return location == identityErrorRoute ? null : identityErrorRoute;
  }
  if (location == identityErrorRoute) {
    // Retry transitions to `unknown` while preserving the live session. Keep
    // this surface mounted until hydration resolves; redirecting to Login here
    // falsely signs the user out midway through the retry.
    if (authState.status == AuthStatus.unknown && authState.user != null) {
      return null;
    }
    return authState.status == AuthStatus.authenticated ? '/home' : '/login';
  }
  final compliance = redirectForCompliance(authState, location);
  if (compliance.handled) return compliance.redirect;
  final isHydratingSession =
      authState.status == AuthStatus.unknown && authState.user != null;
  // R89 only needs to retain the deep link when a real session has no roles to
  // judge yet. A blanket `unknown` grant let signed-out users skip login and
  // let every token refresh bypass role guards for its hydration window.
  if (isHydratingSession && authState.roles.isEmpty) return null;

  final isLoggedIn =
      authState.status == AuthStatus.authenticated || isHydratingSession;
  final isLoginRoute = location == '/login';

  if (!isLoggedIn && !isLoginRoute) return '/login';
  if (isLoggedIn && isLoginRoute) return '/home';

  if (isLoggedIn) {
    for (final entry in _roleGuards.entries) {
      if (matchesRoute(location, entry.key)) {
        // Backend role guards authorize implications, not only assigned names.
        final hasRole = expandRoleImplications(
          authState.roles,
        ).any((role) => entry.value.contains(role));
        if (!hasRole) return '/home';
      }
    }
  }
  return null;
}

/// Returns true when [location] matches or is a child of [pattern].
@visibleForTesting
bool matchesRoute(String location, String pattern) {
  if (location == pattern) return true;
  return location.startsWith('$pattern/');
}

/// Public alias of [_roleGuards] for tests.
@visibleForTesting
Map<String, List<String>> get roleGuards => _roleGuards;
