// Regression tests for Finding F-022:
//   Push-notification taps previously did nothing (_handleNotificationOpen and
//   _onNotificationTapped were empty). The fix routes a validated payload to a
//   real in-app route. These tests cover the pure payload→route parser and the
//   route allow-list guard (no Firebase needed).
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/notifications/notification_router.dart';
import 'package:brightpath/core/notifications/push_notification_service.dart';

void main() {
  group('F-022 — explicit {route} payloads', () {
    test('a message route resolves to /messages/<id>', () {
      expect(
        NotificationRouter.resolve({'route': '/messages/abc-123'}),
        '/messages/abc-123',
      );
    });

    test('a known top-level route resolves', () {
      expect(NotificationRouter.resolve({'route': '/grades'}), '/grades');
      expect(NotificationRouter.resolve({'route': '/timetable'}), '/timetable');
    });
  });

  group('F-022 — structured {type, id} payloads', () {
    test('message type → /messages/<id>', () {
      expect(
        NotificationRouter.resolve({'type': 'message', 'id': 'conv-9'}),
        '/messages/conv-9',
      );
    });

    test('message type without id → /messages', () {
      expect(NotificationRouter.resolve({'type': 'message'}), '/messages');
    });

    test('payment type → /payments/fees/<id> (current when no id)', () {
      expect(
        NotificationRouter.resolve({'type': 'payment', 'id': 'inv-1'}),
        '/payments/fees/inv-1',
      );
      expect(
        NotificationRouter.resolve({'type': 'payment'}),
        '/payments/fees/current',
      );
    });

    test('grade type → /grades', () {
      expect(NotificationRouter.resolve({'type': 'grade'}), '/grades');
    });
  });

  group('bare feature prefixes canonicalize to real screens', () {
    // '/clinic', '/security' and '/payments' are allowed prefixes but have no
    // GoRoute of their own — resolving them verbatim navigated to an
    // unmatched (error) route on notification tap.
    test('/clinic → /clinic/visits', () {
      expect(
        NotificationRouter.resolve({'route': '/clinic'}),
        '/clinic/visits',
      );
    });

    test('/security → /security/log', () {
      expect(
        NotificationRouter.resolve({'route': '/security'}),
        '/security/log',
      );
    });

    test('/payments → /payments/fees/current', () {
      expect(
        NotificationRouter.resolve({'route': '/payments'}),
        '/payments/fees/current',
      );
    });

    test('deep feature routes still pass through untouched', () {
      expect(
        NotificationRouter.resolve({'route': '/clinic/visit/new'}),
        '/clinic/visit/new',
      );
    });
  });

  group('F-022 — malformed / hostile payloads are ignored', () {
    test('null payload → null', () {
      expect(NotificationRouter.resolve(null), isNull);
    });

    test('unknown type → null', () {
      expect(NotificationRouter.resolve({'type': 'wat'}), isNull);
    });

    test('route outside the allow-list → null', () {
      expect(NotificationRouter.resolve({'route': '/platform/secrets'}), isNull);
    });

    test('path traversal / absolute URL is rejected', () {
      expect(NotificationRouter.resolve({'route': '/messages/../platform'}),
          isNull,);
      expect(NotificationRouter.resolve({'route': 'https://evil.example'}),
          isNull,);
      expect(NotificationRouter.resolve({'route': '//evil'}), isNull);
    });

    test('empty map → null', () {
      expect(NotificationRouter.resolve({}), isNull);
    });
  });

  group('F-022 — service exposes the parser (handlers are no longer empty)', () {
    test('routeFromData delegates to NotificationRouter', () {
      expect(
        PushNotificationService.routeFromData({'route': '/messages/x'}),
        '/messages/x',
      );
      expect(
        PushNotificationService.routeFromData({'type': 'unknown'}),
        isNull,
      );
    });
  });
}
