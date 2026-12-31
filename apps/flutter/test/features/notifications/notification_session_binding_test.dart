import 'dart:async';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/notifications/data/generated_notification_feed.dart';
import 'package:brightpath/features/notifications/domain/notification_feed.dart';
import 'package:brightpath/features/notifications/providers/notification_feed_provider.dart';
import 'package:brightpath/features/notifications/screens/notification_inbox_screen.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'notification_session_fixtures.dart';

/// features/feature-09 NI-5 and NI-7: one feed per signed-in user and tenant.
void main() {
  ProviderContainer container(TestSession session, StubTransport transport) {
    final result = ProviderContainer(
      overrides: [
        authProvider.overrideWith(() => session),
        apiClientProvider.overrideWithValue(StubApiClient(stubDio(transport))),
      ],
    );
    addTearDown(result.dispose);
    return result;
  }

  StubTransport silent() =>
      StubTransport((_) => Completer<ResponseBody>().future);

  NotificationFeed read(ProviderContainer c) =>
      c.read(notificationFeedProvider);

  test('a signed-in tenant session gets the generated feed', () {
    final c = container(TestSession(signedIn('u1', 't1')), silent());
    expect(read(c), isA<GeneratedNotificationFeed>());
    expect(read(c).isAvailable, isTrue);
  });

  for (final (name, state) in [
    ('signed out', signedOut),
    ('not yet hydrated', const AuthState()),
    (
      'signed in without a tenant',
      const AuthState(status: AuthStatus.authenticated),
    ),
  ]) {
    test('$name gets the unavailable feed and sends nothing', () async {
      final transport = silent();
      final c = container(TestSession(state), transport);
      final feed = read(c);
      expect(feed, isA<UnavailableNotificationFeed>());
      expect(await feed.page(limit: 25), isA<NotificationPageRefused>());
      expect(transport.requests, isEmpty);
    });
  }

  test('a refresh keeps the instance; another session replaces it', () {
    final session = TestSession(signedIn('u1', 't1'));
    final c = container(session, silent());
    c.listen(notificationFeedProvider, (_, __) {});
    final first = read(c);

    session.session = signedIn('u1', 't1').copyWith(roles: ['teacher']);
    expect(read(c), same(first));

    for (final next in [
      signedIn('u1', 't2'),
      signedIn('u2', 't2'),
      signedIn('u2', 't2', organizationId: 'school-2'),
    ]) {
      final before = read(c);
      session.session = next;
      expect(read(c), isNot(same(before)));
      expect(read(c), isA<GeneratedNotificationFeed>());
    }

    session.session = signedOut;
    expect(read(c), isA<UnavailableNotificationFeed>());
  });

  test('a token refresh passing through hydration keeps the instance', () {
    final session = TestSession(signedIn('u1', 't1'));
    final c = container(session, silent());
    c.listen(notificationFeedProvider, (_, __) {});
    final first = read(c);

    // What hydrateSession publishes for the same user while it refetches.
    session.session = signedIn('u1', 't1').copyWith(status: AuthStatus.unknown);
    expect(read(c), same(first));
    session.session = signedIn('u1', 't1');
    expect(read(c), same(first));
  });

  test('a restored session still without its tenant stays unavailable', () {
    final user = signedIn('u1', 't1').user;
    final c = container(TestSession(AuthState(user: user)), silent());
    expect(read(c), isA<UnavailableNotificationFeed>());
  });

  testWidgets('an answer for the earlier tenant never shows', (tester) async {
    final fixture = wireFixture()['list']! as Map<String, Object?>;
    final slow = Completer<ResponseBody>();
    var lists = 0;
    final transport = StubTransport((request) {
      if (request.path != '/notifications') {
        return Completer<ResponseBody>().future;
      }
      lists++;
      return lists == 1
          ? slow.future
          : Future.value(
              jsonBody({
                'success': true,
                'data': {
                  'data': <Object>[],
                  'meta': {
                    'total': 0,
                    'limit': 25,
                    'hasMore': false,
                    'nextCursor': null,
                  },
                  'pagination': 'LIVE_KEYSET',
                },
              }),
            );
    });
    final session = TestSession(signedIn('u1', 't1'));
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container(session, transport),
        child: const MaterialApp(home: NotificationInboxScreen()),
      ),
    );
    await tester.pump();
    session.session = signedIn('u1', 't2');
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 10));
    slow.complete(jsonBody(fixture));
    await tester.pumpAndSettle();
    expect(lists, 2);
    expect(find.text('No notifications'), findsOneWidget);
    expect(find.text('Subject 3'), findsNothing);
  });
}
