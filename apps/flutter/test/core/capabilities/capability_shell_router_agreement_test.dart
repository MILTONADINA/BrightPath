// F1: navigation and deep-link admission must read ONE rule source
// (`nativeCapabilityRulesProvider`). The shell renders the same destination
// list the router admits, so a bound rule can never produce a screen that the
// navigation claims does not exist — and revoking the rule must close both.
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_providers.dart';
import 'package:brightpath/core/capabilities/capability_unavailable_screen.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/features/timetable/data/timetable_feed.dart';
import 'package:brightpath/features/timetable/screens/timetable_screen.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

// Fixture ids only: this binds no production operation.
const _boundRules = [
  CapabilityRouteRule(
    routePrefix: '/timetable',
    operationId: 'TEST_ONLY_TIMETABLE',
  ),
];
const _principal = CapabilityPrincipal(userId: 'fixture', tenantId: 'fixture');

class _SignedIn extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['nurse'],
      );
}

void main() {
  testWidgets(
    'FR-009: shell navigation and router admission share the bound rule',
    (tester) async {
      // Tablet width: the shell renders a NavigationRail whose labels are the
      // destinations it admits.
      tester.view.physicalSize = const Size(800, 1200);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);

      final rulesOverride =
          nativeCapabilityRulesProvider.overrideWithValue(_boundRules);
      final overrides = [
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
        rulesOverride,
        timetableFeedProvider.overrideWith(
          (ref) async => const TimetableFeed.live([]),
        ),
      ];
      final container = ProviderContainer(overrides: overrides);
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
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
          ),
        ),
      );
      await tester.pumpAndSettle();
      router.go('/timetable?journey=fixture');
      await tester.pumpAndSettle();

      // Bound and admitted: the router renders the journey AND the shell
      // lists it. Reading different rule sources makes exactly one of these
      // fail, which is the divergence this test forbids.
      expect(router.routeInformationProvider.value.uri.path, '/timetable');
      expect(find.byType(TimetableScreen), findsOneWidget);
      expect(
        find.descendant(
          of: find.byType(NavigationRail),
          matching: find.text('Timetable'),
        ),
        findsOneWidget,
      );

      // Revoked (the effective rules carry no bound operation): both refuse.
      // Located by identity, not by position, so a reordered fixture cannot
      // retarget the revocation at another provider.
      final index = overrides.indexWhere((o) => identical(o, rulesOverride));
      expect(
        index,
        greaterThanOrEqualTo(0),
        reason: 'the capability-rules override is absent from the fixture',
      );
      overrides[index] =
          nativeCapabilityRulesProvider.overrideWithValue(nativeCapabilityRules);
      container.updateOverrides(overrides);
      await tester.pumpAndSettle();

      expect(
        router.routeInformationProvider.value.uri.path,
        capabilityUnavailableRoute,
      );
      expect(find.byType(CapabilityUnavailableScreen), findsOneWidget);
      expect(find.byType(TimetableScreen), findsNothing);
      expect(find.text('Timetable'), findsNothing);
    },
  );
}
