import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/monitoring/sentry_bootstrap.dart';
import 'package:brightpath/core/monitoring/sentry_service.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// INV-SEC-045: the app's navigation breadcrumbs. The root GoRouter observer
/// must see screens inside the ShellRoute (/home, /attendance, ...): checked
/// on a router of the same shape against go_router's real behaviour, and the
/// real routerProvider is pinned to that shape.
class _FakeAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(status: AuthStatus.authenticated);
}

void main() {
  testWidgets('root observer receives breadcrumbs for ShellRoute screens',
      (tester) async {
    final crumbs = <String?>[];
    final options = SentryFlutterOptions()
      ..dsn = 'https://k@o.ingest/1'
      ..beforeBreadcrumb = (Breadcrumb? b, Hint h) {
        crumbs.add(b?.data?['to']?.toString());
        return b;
      };
    final hub = Hub(options);
    final router = GoRouter(
      initialLocation: '/login',
      observers: [navigatorObserverFor(active: true, hub: hub)],
      routes: [
        GoRoute(path: '/login', builder: (c, _) => const Text('login')),
        ShellRoute(
          builder: (c, s, child) => child,
          routes: [
            GoRoute(path: '/home', builder: (c, _) => const Text('home')),
            GoRoute(path: '/attendance', builder: (c, _) => const Text('att')),
          ],
        ),
      ],
    );
    addTearDown(router.dispose);
    addTearDown(hub.close);
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    router.go('/home');
    await tester.pumpAndSettle();
    router.go('/attendance');
    await tester.pumpAndSettle();
    expect(crumbs, containsAll(['/home', '/attendance']));
  });

  test('real routerProvider: one root observer, none on the ShellRoute', () {
    // Active Sentry, so the observer is the real SentryNavigatorObserver
    // (a plain NavigatorObserver would silently drop every breadcrumb).
    SentryService.initialisedForTest = true;
    SentryService.navigatorHub =
        Hub(SentryOptions(dsn: 'https://k@o.ingest/1'));
    addTearDown(() {
      SentryService.initialisedForTest = false;
      SentryService.navigatorHub = null;
    });
    final container = ProviderContainer(
      overrides: [authProvider.overrideWith(_FakeAuth.new)],
    );
    addTearDown(container.dispose);
    final router = container.read(routerProvider);
    expect(router.observers, isNotNull);
    expect(router.observers, hasLength(1));
    expect(router.observers!.single, isA<SentryNavigatorObserver>());
    final shells = router.configuration.routes.whereType<ShellRoute>();
    expect(shells, isNotEmpty);
    // A second observer on the shell would double every shell breadcrumb.
    for (final shell in shells) {
      expect(shell.observers ?? const <NavigatorObserver>[], isEmpty);
    }
  });
}
