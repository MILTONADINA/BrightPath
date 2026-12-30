import 'package:flutter/foundation.dart';

import '../auth/auth_service.dart';
import 'auth_compliance_routes.dart';

/// Compatibility seam for consumers inspecting the former role table.
/// Authentication never grants or denies a business route by role label.
/// The router applies capabilityRedirect after this identity/ceremony check.
const _roleGuards = <String, List<String>>{};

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
  final isLoggedIn =
      authState.status == AuthStatus.authenticated || isHydratingSession;
  final isLoginRoute = location == '/login';

  if (!isLoggedIn && !isLoginRoute) return '/login';
  if (isLoggedIn && isLoginRoute) return '/home';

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
