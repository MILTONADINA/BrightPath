// R47: the router used to ref.watch(authProvider) and build a BRAND-NEW GoRouter
// on every auth emission — including the routine ~hourly background
// TOKEN_REFRESHED — which reset navigation to /login → /home and discarded
// unsaved offline form state. It now builds ONCE and re-evaluates redirect via a
// refreshListenable, so the GoRouter instance must be STABLE across auth changes.

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

class _FakeAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(status: AuthStatus.authenticated);

  void bumpTokenRefresh() =>
      state = state.copyWith(status: AuthStatus.authenticated);
}

void main() {
  test('routerProvider returns a STABLE GoRouter across auth-state changes', () {
    final container = ProviderContainer(
      overrides: [authProvider.overrideWith(_FakeAuth.new)],
    );
    addTearDown(container.dispose);

    final router1 = container.read(routerProvider);
    // Simulate a background token refresh (new AuthState instance).
    (container.read(authProvider.notifier) as _FakeAuth).bumpTokenRefresh();
    final router2 = container.read(routerProvider);

    // Same instance → MaterialApp.router is NOT handed a fresh GoRouter, so the
    // navigation stack and mounted screen (with unsaved form state) survive.
    expect(identical(router1, router2), isTrue);
  });
}
