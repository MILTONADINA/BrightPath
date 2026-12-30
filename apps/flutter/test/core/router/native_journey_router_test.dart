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

// Fixture ids only: these do not bind or approve any production operation.
const _fixtureRules = [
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
  for (final injected in [false, true]) {
    testWidgets(
      'NATIVE-NAV-AC-001..003 feature-41 FR-009/FR-010: real router '
      '${injected ? 'renders injected admitted journey and revokes it' : 'denies production defaults'}',
      (tester) async {
        // Held in a variable so revocation can find it by identity, never by
        // position: a reordered fixture must fail instead of silently
        // retargeting the revocation at another provider.
        final rulesOverride = injected
            ? nativeCapabilityRulesProvider.overrideWithValue(_fixtureRules)
            : null;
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
          if (rulesOverride != null) rulesOverride,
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
        if (injected) {
          expect(router.routeInformationProvider.value.uri.path, '/timetable');
          expect(find.byType(TimetableScreen), findsOneWidget);
          expect(find.byType(CapabilityUnavailableScreen), findsNothing);
          final rulesIndex =
              overrides.indexWhere((o) => identical(o, rulesOverride));
          expect(
            rulesIndex,
            greaterThanOrEqualTo(0),
            reason: 'the capability-rules override is absent from the fixture',
          );
          overrides[rulesIndex] = nativeCapabilityRulesProvider
              .overrideWithValue(nativeCapabilityRules);
          container.updateOverrides(overrides);
          await tester.pumpAndSettle();
        }
        final denied = router.routeInformationProvider.value.uri;
        expect(denied.path, capabilityUnavailableRoute);
        expect(denied.queryParameters['from'], '/timetable?journey=fixture');
        expect(find.byType(CapabilityUnavailableScreen), findsOneWidget);
        expect(find.byType(TimetableScreen), findsNothing);
        await tester.pumpWidget(const SizedBox.shrink());
      },
    );
  }
}
