import 'package:brightpath/features/messaging/providers/conversation_messages_realtime.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

void main() {
  test('only a later subscribed status requests a reconnect backfill', () {
    var backfills = 0;
    final lifecycle = MessageSubscriptionLifecycle(() => backfills++);

    lifecycle.handle(RealtimeSubscribeStatus.subscribed, null);
    expect(backfills, 0);

    lifecycle.handle(RealtimeSubscribeStatus.channelError, StateError('gap'));
    lifecycle.handle(RealtimeSubscribeStatus.closed, null);
    expect(backfills, 0);

    lifecycle.handle(RealtimeSubscribeStatus.subscribed, null);
    expect(backfills, 1);
  });
}
