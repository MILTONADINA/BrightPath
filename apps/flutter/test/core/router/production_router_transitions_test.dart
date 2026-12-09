import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/capabilities/capability_app_shell.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_providers.dart';
import 'package:brightpath/core/capabilities/capability_unavailable_screen.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/core/theme/brightpath_theme.dart';
import 'package:brightpath/features/timetable/data/timetable_feed.dart';
import 'package:brightpath/features/timetable/screens/timetable_screen.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:cupertino_ui/cupertino_ui.dart'
    show CupertinoPageTransitionsBuilder;
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

const _principal = CapabilityPrincipal(userId: 'fixture', tenantId: 'fixture');

class _SignedIn extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['nurse'],
      );
}

// origin/dev uses MaterialApp on BOTH platforms: MaterialPage delegates to
// the platform's PageTransitionsTheme, not a CupertinoPage on iOS.
void _expectNativeRoute(BuildContext context, TargetPlatform platform) {
  final route = ModalRoute.of(context)!;
  final page = route.settings;
  debugPrint('PRODUCTION ROUTER PROBE: platform=${platform.name}; '
      'page=${page.runtimeType}; '
      'transition=${route.transitionDuration.inMilliseconds}ms');
  expect(page, isA<MaterialPage<void>>());
  expect(route.transitionDuration, greaterThan(Duration.zero));
  expect(route.reverseTransitionDuration, greaterThan(Duration.zero));
  expect(Theme.of(context).platform, platform);
  final transitions =
      Theme.of(context).pageTransitionsTheme.builders[platform]!;
  expect(
    transitions,
    platform == TargetPlatform.android
        ? isA<PredictiveBackPageTransitionsBuilder>()
        : isA<CupertinoPageTransitionsBuilder>(),
  );
  expect(route.transitionDuration, transitions.transitionDuration);
  expect(
    route.reverseTransitionDuration,
    transitions.reverseTransitionDuration,
  );
}

void main() {
  for (final platform in [TargetPlatform.android, TargetPlatform.iOS]) {
    for (final shell in [false, true]) {
      testWidgets(
          '${platform.name}: production ${shell ? 'ShellRoute child' : 'root push'} '
          'retains MaterialPage and native transitions', (tester) async {
        debugDefaultTargetPlatformOverride = platform;
        addTearDown(() => debugDefaultTargetPlatformOverride = null);
        final container = ProviderContainer(
          overrides: [
            authProvider.overrideWith(_SignedIn.new),
            capabilityPrincipalProvider.overrideWithValue(_principal),
            capabilityClockProvider.overrideWithValue(() => 1000),
            capabilityProjectionProvider.overrideWith((ref) async {
              return CapabilityProjection.fetched(
                releaseState: CapabilityReleaseState.admitted,
                reasonCode: 'fixture',
                admittedOperationIds: {'TEST_ONLY_TIMETABLE'},
                complete: true,
                principal: _principal,
                fetchedAtMs: 1000,
              );
            }),
            nativeCapabilityRulesProvider.overrideWithValue(const [
              CapabilityRouteRule(
                routePrefix: '/timetable',
                operationId: 'TEST_ONLY_TIMETABLE',
              ),
            ]),
            timetableFeedProvider.overrideWith(
              (ref) async => const TimetableFeed.live([]),
            ),
          ],
        );
        final router = container.read(routerProvider);
        addTearDown(() {
          router.dispose();
          container.dispose();
        });
        await tester.pumpWidget(
          UncontrolledProviderScope(
            container: container,
            child: MaterialApp.router(
              routerConfig: router,
              theme: BrightPathTheme.light,
              localizationsDelegates: AppLocalizations.localizationsDelegates,
              supportedLocales: AppLocalizations.supportedLocales,
            ),
          ),
        );
        await tester.pumpAndSettle();
        final initialShell = tester.element(find.byType(CapabilityAppShell));
        final destination = shell
            ? '/timetable?journey=fixture'
            : '$capabilityUnavailableRoute?reason=fixture';
        final popped = router.push<void>(destination);
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 50));
        final screen = find.byType(
          shell ? TimetableScreen : CapabilityUnavailableScreen,
        );
        expect(screen, findsOneWidget);
        final context = tester.element(screen);
        _expectNativeRoute(context, platform);
        final route = ModalRoute.of(context)!;
        final page = route.settings as MaterialPage<void>;
        expect(page.name, shell ? '/timetable' : capabilityUnavailableRoute);
        expect(
          page.arguments,
          shell ? {'journey': 'fixture'} : {'reason': 'fixture'},
        );
        expect(page.restorationId, (page.key! as ValueKey<String>).value);
        expect(route.animation!.status, AnimationStatus.forward);
        expect(route.animation!.value, inExclusiveRange(0.0, 1.0));
        if (shell) {
          // The shell itself must also be a native MaterialPage, and the
          // pushed child belongs to its nested navigator, not the root one.
          final shellContext = tester.element(find.byType(CapabilityAppShell));
          expect(shellContext, same(initialShell));
          _expectNativeRoute(shellContext, platform);
          expect(
            Navigator.of(context),
            isNot(same(Navigator.of(context, rootNavigator: true))),
          );
        }
        await tester.pumpAndSettle();
        router.pop();
        await tester.pumpAndSettle();
        await popped;
        expect(router.routerDelegate.currentConfiguration.uri.path, '/home');
        expect(screen, findsNothing);
        await tester.pumpWidget(const SizedBox.shrink());
      });
    }
  }
}
