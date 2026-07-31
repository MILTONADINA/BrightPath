import 'package:supabase_flutter/supabase_flutter.dart';

RealtimeChannel subscribeMessages(
  String conversationId,
  void Function(Map<String, dynamic>) onInsert,
) {
  final channel = Supabase.instance.client.channel('messages:$conversationId');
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
      .subscribe();
  return channel;
}
