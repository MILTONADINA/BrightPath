import 'dart:ui';

import 'package:brightpath/core/notifications/push_background_handler.dart';
import 'package:brightpath/core/notifications/push_event_feed_wake.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('background handler has a resolvable engine callback identity',
      () async {
    final handle = PluginUtilities.getCallbackHandle(handleBackgroundMessage);
    expect(handle, isNotNull);
    final callback = PluginUtilities.getCallbackFromHandle(handle!);
    expect(callback, handleBackgroundMessage);
    await expectLater(
      (callback! as Future<void> Function(RemoteMessage))(
        const RemoteMessage(data: {'type': 'payment', 'id': 'untrusted'}),
      ),
      completes,
    );
  });

  test('background payload does not dispatch foreground reconciliation',
      () async {
    var wakes = 0;
    configurePushEventFeedWake(() => wakes++);
    addTearDown(() => configurePushEventFeedWake(() {}));
    await handleBackgroundMessage(
      const RemoteMessage(
        data: {
          'type': 'payment',
          'route': '/payments/fees/untrusted',
          'tenant_id': 'untrusted',
          'status': 'paid',
        },
      ),
    );
    expect(wakes, 0);
    wakeEventFeedFromPush();
    expect(wakes, 1);
  });
}
