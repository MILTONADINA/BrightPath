import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_providers.dart';
import 'package:brightpath/core/capabilities/capability_unavailable_screen.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/features/timetable/data/timetable_feed.dart';
import 'package:brightpath/features/timetable/screens/timetable_screen.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

const _principal = CapabilityPrincipal(userId: 'user-1', tenantId: 'tenant-1');

class _SignedIn extends AuthNotifier {
  @override
  AuthState build() => const AuthState(status: AuthStatus.authenticated);
}

CapabilityProjection _projection({bool admitted = false, int fetched = 1000}) =>
    CapabilityProjection.fetched(
      releaseState: CapabilityReleaseState.admitted,
      reasonCode: 'admitted',
      admittedOperationIds: admitted ? ['BP-TIMETABLE-VIEW-001'] : [],
      complete: true,
      principal: _principal,
      fetchedAtMs: fetched,
    );

void main() {
  for (final rule in nativeCapabilityRules) {
    final path =
        rule.routePrefix.replaceAll(':conversationId', 'conversation-1');
    for (final reason in [
      'not_admitted',
      'projection_unavailable',
      'projection_stale',
    ]) {
      testWidgets('$path renders refusal for $reason without role authority',
          (tester) async {
        var dataLoads = 0;
        final projection = switch (reason) {
          'not_admitted' => _projection(),
          'projection_stale' => _projection(admitted: true, fetched: 1),
          _ => const CapabilityProjection.unavailable('fixture-unavailable'),
        };
        final container = ProviderContainer(
          overrides: [
            authProvider.overrideWith(_SignedIn.new),
            capabilityPrincipalProvider.overrideWithValue(_principal),
            capabilityClockProvider.overrideWithValue(() => 1000),
            capabilityMaxAgeProvider
                .overrideWithValue(const Duration(milliseconds: 100)),
            capabilityProjectionProvider
                .overrideWith((ref) async => projection),
            timetableFeedProvider.overrideWith((ref) async {
              dataLoads++;
              return const TimetableFeed.live([]);
            }),
          ],
        );
        await container.read(capabilityProjectionProvider.future);
        final router = container.read(routerProvider);
        // Start at the deep link, not the unrelated dashboard and its adapters.
        router.go('$path?journey=fixture');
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
        expect(
          router.routeInformationProvider.value.uri.path,
          capabilityUnavailableRoute,
        );
        expect(
          router.routeInformationProvider.value.uri.queryParameters['reason'],
          reason,
        );
        expect(find.byType(CapabilityUnavailableScreen), findsOneWidget);
        expect(find.text('Go to Home'), findsOneWidget);
        expect(find.byType(TimetableScreen), findsNothing);
        expect(dataLoads, 0);
        await tester.pumpWidget(const SizedBox.shrink());
      });
    }
  }

  testWidgets('production timetable rule opens only while admitted and resumes',
      (tester) async {
    var admitted = false;
    final container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(_SignedIn.new),
        capabilityPrincipalProvider.overrideWithValue(_principal),
        capabilityClockProvider.overrideWithValue(() => 1000),
        capabilityProjectionProvider
            .overrideWith((ref) async => _projection(admitted: admitted)),
        timetableFeedProvider
            .overrideWith((ref) async => const TimetableFeed.live([])),
      ],
    );
    await container.read(capabilityProjectionProvider.future);
    final router = container.read(routerProvider);
    router.go('/timetable?day=1');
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
    expect(find.byType(CapabilityUnavailableScreen), findsOneWidget);
    admitted = true;
    container.invalidate(capabilityProjectionProvider);
    await container.read(capabilityProjectionProvider.future);
    await tester.pumpAndSettle();
    expect(
      router.routeInformationProvider.value.uri.toString(),
      '/timetable?day=1',
    );
    expect(find.byType(TimetableScreen), findsOneWidget);
    expect(find.byType(CapabilityUnavailableScreen), findsNothing);
    admitted = false;
    container.invalidate(capabilityProjectionProvider);
    await container.read(capabilityProjectionProvider.future);
    await tester.pumpAndSettle();
    expect(find.byType(CapabilityUnavailableScreen), findsOneWidget);
    expect(find.byType(TimetableScreen), findsNothing);
    await tester.pumpWidget(const SizedBox.shrink());
  });
}
