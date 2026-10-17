import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/messages_dao.dart';
import '../models/message_models.dart';
import 'message_history_metadata.dart';

typedef MessageHistoryRead = Future<CachedConversationHistory> Function();
typedef MessageHistoryWrite = Future<void> Function(Iterable<Message> messages);
typedef MessageHistoryReplace = Future<void> Function(
  Iterable<Message> messages,
);
typedef MessageHistoryStore = Future<void> Function(
  Iterable<Message> messages, {
  required bool replace,
  MessageHistoryMetadata? metadata,
});

class CachedConversationHistory {
  const CachedConversationHistory({
    required this.messages,
    required this.cachedAt,
    this.metadata = const MessageHistoryMetadata(),
  });

  final List<Message> messages;
  final DateTime? cachedAt;
  final MessageHistoryMetadata metadata;

  bool get isAvailable => cachedAt != null;
}

/// Owner- and conversation-scoped use of the existing SQLite messages table.
/// A marker row makes an authoritative empty page distinguishable from a
/// conversation that has never been cached.
class MessageHistoryCache {
  MessageHistoryCache(this._dao);

  final MessagesDao _dao;

  Future<CachedConversationHistory> read({
    required String tenantId,
    required String userId,
    required String conversationId,
  }) async {
    final prefix = _scopePrefix(tenantId, userId, conversationId);
    final markerId = '$prefix#synced';
    final records = await _dao.getAllForTenant(tenantId);
    final messages = <Message>[];
    DateTime? cachedAt;
    var metadata = const MessageHistoryMetadata();
    for (final record in records) {
      if (!record.id.startsWith(prefix)) continue;
      final syncedAt = record.syncedAt;
      if (syncedAt != null &&
          (cachedAt == null || syncedAt.isAfter(cachedAt))) {
        cachedAt = syncedAt;
      }
      if (record.id == markerId) {
        metadata = MessageHistoryMetadata.fromMarkerJson(record.data);
        continue;
      }
      try {
        messages.add(
          Message.fromJson(
            jsonDecode(record.data) as Map<String, dynamic>,
          ),
        );
      } catch (_) {
        // A corrupt row cannot make the rest of a conversation unavailable.
      }
    }
    messages.sort((a, b) => a.createdAt.compareTo(b.createdAt));
    return CachedConversationHistory(
      messages: messages,
      cachedAt: cachedAt,
      metadata: metadata,
    );
  }

  Future<void> store({
    required String tenantId,
    required String userId,
    required String conversationId,
    required Iterable<Message> messages,
    bool replace = false,
    MessageHistoryMetadata? metadata,
  }) async {
    final prefix = _scopePrefix(tenantId, userId, conversationId);
    final syncedAt = DateTime.now().toUtc();
    final messageList = messages.toList(growable: false);
    final records = <CachedMessagesCompanion>[];
    if (metadata != null || replace || messageList.isEmpty) {
      records.add(
        CachedMessagesCompanion(
          id: Value('$prefix#synced'),
          data: Value(
            (metadata ?? const MessageHistoryMetadata()).toMarkerJson(),
          ),
          tenantId: Value(tenantId),
          syncedAt: Value(syncedAt),
        ),
      );
    }
    for (final message in messageList) {
      if (message.conversationId != conversationId) continue;
      records.add(
        CachedMessagesCompanion(
          id: Value('$prefix${Uri.encodeComponent(message.id)}'),
          data: Value(jsonEncode(message.toJson())),
          tenantId: Value(tenantId),
          syncedAt: Value(syncedAt),
        ),
      );
    }
    if (replace) {
      await _dao.replaceHistoryScope(tenantId, prefix, records);
    } else if (records.isNotEmpty) {
      await _dao.upsertFromApi(records);
    }
  }
}

String _scopePrefix(String tenantId, String userId, String conversationId) =>
    '${Uri.encodeComponent(tenantId)}|${Uri.encodeComponent(userId)}|'
    '${Uri.encodeComponent(conversationId)}|';
