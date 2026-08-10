import 'package:supabase_flutter/supabase_flutter.dart';

typedef MessageRealtimeCancel = Future<void> Function();
typedef MessageRealtimeSubscribe = MessageRealtimeCancel Function(
  String conversationId,
  void Function(Map<String, dynamic>) onInsert,
  void Function() onReconnect,
);

/// Converts Supabase's repeated `subscribed` statuses into reconnect events.
/// The first status belongs to initial setup and must not duplicate the
/// controller's initial HTTP load; every later status follows a channel rejoin.
class MessageSubscriptionLifecycle {
  MessageSubscriptionLifecycle(this.onReconnect);

  final void Function() onReconnect;
  bool _hasSubscribed = false;

  void handle(RealtimeSubscribeStatus status, Object? _) {
    if (status != RealtimeSubscribeStatus.subscribed) return;
    if (_hasSubscribed) {
      onReconnect();
    } else {
      _hasSubscribed = true;
    }
  }
}

MessageRealtimeCancel subscribeMessages(
  String conversationId,
  void Function(Map<String, dynamic>) onInsert,
  void Function() onReconnect,
) {
  final channel = Supabase.instance.client.channel('messages:$conversationId');
  final lifecycle = MessageSubscriptionLifecycle(onReconnect);
  channel
      .onPostgresChanges(
        event: PostgresChangeEvent.insert,
        schema: 'public',
        table: 'conversation_messages',
        filter: PostgresChangeFilter(
          type: PostgresChangeFilterType.eq,
          column: 'conversation_id',
          value: conversationId,
        ),
        callback: (payload) => onInsert(payload.newRecord),
      )
      .subscribe(lifecycle.handle);
  return () async {
    await channel.unsubscribe();
  };
}
