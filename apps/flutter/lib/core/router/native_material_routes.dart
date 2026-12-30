import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import '../offline/profile_unavailable_view.dart';

MaterialPage<void> nativeProfileUnavailablePage(
  BuildContext context,
  GoRouterState state,
) =>
    nativeMaterialPage(
      state,
      ProfileUnavailableView(
        onContactSupport: () =>
            GoRouter.of(context).go(profileUnavailableSupportRoute),
        onGoHome: () => GoRouter.of(context).go('/home'),
      ),
    );

/// go_router 17 detects only the deprecated Flutter MaterialApp type. Match
/// its Material adapter explicitly for the standalone MaterialApp, including
/// the shell page and every nested child. MaterialPage uses the active theme's
/// Android/iOS transitions, just as MaterialApp.router did on origin/dev.
List<RouteBase> nativeMaterialRoutes(List<RouteBase> routes) => [
      for (final route in routes) _nativeMaterialRoute(route),
    ];

RouteBase _nativeMaterialRoute(RouteBase route) {
  if (route is GoRoute) {
    final builder = route.builder;
    return GoRoute(
      path: route.path,
      name: route.name,
      parentNavigatorKey: route.parentNavigatorKey,
      redirect: route.redirect,
      onExit: route.onExit,
      caseSensitive: route.caseSensitive,
      routes: nativeMaterialRoutes(route.routes),
      builder: builder,
      // Preserve any deliberately custom page/transition. Redirect-only routes
      // must remain redirect-only; do not manufacture a page for them.
      pageBuilder: route.pageBuilder ??
          (builder == null
              ? null
              : (context, state) => nativeMaterialPage(
                    state,
                    Builder(builder: (context) => builder(context, state)),
                  )),
    );
  }
  if (route is ShellRoute) {
    final builder = route.builder;
    return ShellRoute(
      parentNavigatorKey: route.parentNavigatorKey,
      navigatorKey: route.navigatorKey,
      observers: route.observers,
      notifyRootObserver: route.notifyRootObserver,
      restorationScopeId: route.restorationScopeId,
      redirect: route.redirect,
      routes: nativeMaterialRoutes(route.routes),
      builder: builder,
      pageBuilder: route.pageBuilder ??
          (builder == null
              ? null
              : (context, state, child) => nativeMaterialPage(
                    state,
                    Builder(
                      builder: (context) => builder(context, state, child),
                    ),
                  )),
    );
  }
  throw UnsupportedError('Native Material adapter: ${route.runtimeType}');
}

/// Preserve go_router's default Material page identity and route metadata.
MaterialPage<void> nativeMaterialPage(GoRouterState state, Widget child) =>
    MaterialPage<void>(
      key: state.pageKey,
      name: state.name ?? state.path,
      arguments: <String, String>{
        ...state.pathParameters,
        ...state.uri.queryParameters,
      },
      restorationId: state.pageKey.value,
      child: child,
    );
