// ADR-012 F17 — push in test mode, app side.
//
// Proves, with a fake transport and no provider account or network:
//   * the app routes a received wake (ids only, as the backend sends it) to the
//     right screen without reading any content from the payload;
//   * device-token registration posts exactly the token and platform to the one
//     authenticated backend route (no other data leaves the device).
// Token de-registration on sign-out, and the gate that keeps it inert in builds
// without an admitted provider, are proved in
// test/core/notifications/push_provider_gate_test.dart.
library;

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/notifications/device_token_registration.dart';
import 'package:brightpath/core/notifications/notification_router.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

/// Wake payloads exactly as backend `minimumWakeData` builds them.
Map<String, dynamic> _wake(String category) => <String, dynamic>{
      'kind': 'wake',
      'category': category,
      'notificationId': 'n-7',
    };

void main() {
  group('ADR-012 F17 — a received wake routes to the right screen', () {
    test('ADR-012 F17: a grade wake opens grades and carries no id into the route', () {
      final route = NotificationRouter.resolve(_wake('grade'));
      expect(route, '/grades');
    });

    test('ADR-012 F17: a fee wake opens the current fee balance', () {
      expect(
        NotificationRouter.resolve(_wake('fee')),
        '/payments/fees/current',
      );
    });

    test('ADR-012 F17: an attendance wake opens attendance', () {
      expect(NotificationRouter.resolve(_wake('attendance')), '/attendance');
    });

    test('ADR-012 F17: a message wake opens the messages list, not a conversation id', () {
      // The wake carries `notificationId`, never a conversation `id`, so the
      // router cannot turn wake data into a /messages/<id> deep link.
      expect(NotificationRouter.resolve(_wake('message')), '/messages');
    });

    test('ADR-012 F17: a wake with no category is not routed on content', () {
      expect(
        NotificationRouter.resolve(<String, dynamic>{
          'kind': 'wake',
          'notificationId': 'n-7',
        }),
        isNull,
      );
    });
  });

  group('ADR-012 F17 — device-token registration sends only token and platform', () {
    test('ADR-012 F17: registration posts exactly token and platform to the authenticated route', () async {
      final api = ApiClient();
      RequestOptions? sent;
      // Reject the request before the auth interceptor runs: the fake
      // transport records what the device would send and nothing reaches the
      // network or the secure store.
      api.dio.interceptors.insert(
        0,
        InterceptorsWrapper(
          onRequest: (options, handler) {
            sent = options;
            handler.reject(
              DioException(requestOptions: options, message: 'test-mode'),
            );
          },
        ),
      );

      await expectLater(
        registerDeviceToken(api, token: 'tk-a', platform: 'android'),
        throwsA(isA<DioException>()),
      );

      expect(sent, isNotNull);
      expect(sent!.method, 'POST');
      expect(sent!.path, '/notifications/device-token');
      expect(sent!.data, <String, String>{
        'token': 'tk-a',
        'platform': 'android',
      });
    });
  });
}
