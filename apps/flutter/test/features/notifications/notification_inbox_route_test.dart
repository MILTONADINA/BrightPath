import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_providers.dart';
import 'package:brightpath/core/capabilities/capability_unavailable_screen.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/features/auth/screens/login_screen.dart';
import 'package:brightpath/features/notifications/providers/notification_feed_provider.dart';
import 'package:brightpath/features/notifications/screens/notification_inbox_screen.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'notification_inbox_fake.dart';
import 'notification_session_fixtures.dart';

/// features/feature-09 NI-10: the route sits behind the app's own session
/// redirect and capability admission, with the app's own capability rules.
///
/// 'an admitted session reaches the inbox' stays red until the `/notifications`
/// rule in capability_destination_rules.dart binds the requirement below: with
/// the rule's operation id null the route is refused for everyone.
const _requirement = 'BP-COMMS-READ-ACK-001';
const _mine = CapabilityPrincipal(userId: 'u1', tenantId: 't1');
const _other = CapabilityPrincipal(userId: 'u1', tenantId: 't2');

CapabilityProjection _projection(List<String> admitted) =>
    CapabilityProjection.fetched(
      releaseState: CapabilityReleaseState.admitted,
      reasonCode: 'admitted',
      admittedOperationIds: admitted,
      complete: true,
      principal: _mine,
      fetchedAtMs: 1000,
    );

void main() {
  Future<String> open(
    WidgetTester tester,
    FakeFeed feed, {
    required AuthState auth,
    CapabilityPrincipal? principal,
    List<String> admitted = const [_requirement],
  }) async {
    final container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(() => TestSession(auth)),
        capabilityPrincipalProvider.overrideWithValue(principal),
        capabilityClockProvider.overrideWithValue(() => 1000),
        capabilityProjectionProvider
            .overrideWith((ref) async => _projection(admitted)),
        notificationFeedProvider.overrideWithValue(feed),
      ],
    );
    await container.read(capabilityProjectionProvider.future);
    final router = container.read(routerProvider);
    router.go('/notifications');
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
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 500));
    return router.routeInformationProvider.value.uri.path;
  }

  Future<void> close(WidgetTester tester) =>
      tester.pumpWidget(const SizedBox.shrink());

  testWidgets('an admitted session reaches the inbox', (tester) async {
    final feed = FakeFeed(items: [note('a')]);
    final path = await open(
      tester,
      feed,
      auth: signedIn('u1', 't1'),
      principal: _mine,
    );
    expect(path, '/notifications');
    expect(find.byType(NotificationInboxScreen), findsOneWidget);
    expect(find.text('Title a'), findsOneWidget);
    await close(tester);
  });

  testWidgets('a signed-out session is sent to sign in', (tester) async {
    final feed = FakeFeed(items: [note('a')]);
    final path = await open(tester, feed, auth: signedOut);
    expect(path, '/login');
    expect(find.byType(LoginScreen), findsOneWidget);
    expect(find.byType(NotificationInboxScreen), findsNothing);
    expect(feed.requests, isEmpty);
    await close(tester);
  });

  for (final (name, principal, admitted) in [
    ('another tenant than the projection', _other, const [_requirement]),
    ('a projection without the requirement', _mine, const <String>[]),
  ]) {
    testWidgets('$name reaches nothing', (tester) async {
      final feed = FakeFeed(items: [note('a')]);
      final path = await open(
        tester,
        feed,
        auth: signedIn('u1', principal.tenantId),
        principal: principal,
        admitted: admitted,
      );
      expect(path, '/capability-unavailable');
      expect(find.byType(CapabilityUnavailableScreen), findsOneWidget);
      expect(find.byType(NotificationInboxScreen), findsNothing);
      expect(find.text('Title a'), findsNothing);
      expect(feed.requests, isEmpty);
      await close(tester);
    });
  }
}
