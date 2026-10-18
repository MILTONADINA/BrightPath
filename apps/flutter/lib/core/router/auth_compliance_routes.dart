import 'package:go_router/go_router.dart';

import '../../features/auth/screens/mfa_required_screen.dart';
import '../../features/auth/screens/password_change_required_screen.dart';
import '../auth/auth_state.dart';

const passwordChangeRequiredRoute = '/account/password-change-required';
const mfaRequiredRoute = '/account/mfa-required';

typedef ComplianceRedirect = ({bool handled, String? redirect});

ComplianceRedirect redirectForCompliance(
  AuthState authState,
  String location,
) {
  final requiredRoute = switch (authState.status) {
    AuthStatus.passwordChangeRequired => passwordChangeRequiredRoute,
    AuthStatus.mfaRequired => mfaRequiredRoute,
    _ => null,
  };
  if (requiredRoute != null) {
    return (
      handled: true,
      redirect: location == requiredRoute ? null : requiredRoute
    );
  }
  if (location == passwordChangeRequiredRoute || location == mfaRequiredRoute) {
    return (
      handled: true,
      redirect:
          authState.status == AuthStatus.authenticated ? '/home' : '/login',
    );
  }
  return (handled: false, redirect: null);
}

final authComplianceRoutes = <GoRoute>[
  GoRoute(
    path: passwordChangeRequiredRoute,
    builder: (context, state) => const PasswordChangeRequiredScreen(),
  ),
  GoRoute(
    path: mfaRequiredRoute,
    builder: (context, state) => const MfaRequiredScreen(),
  ),
];
