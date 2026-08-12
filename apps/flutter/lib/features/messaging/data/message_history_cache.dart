import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/messages_dao.dart';
import '../models/message_models.dart';

typedef MessageHistoryRead = Future<CachedConversationHistory> Function();
typedef MessageHistoryWrite = Future<void> Function(Iterable<Message> messages);
typedef MessageHistoryReplace = Future<void> Function(
  Iterable<Message> messages,
);

class CachedConversationHistory {
  const CachedConversationHistory({
    required this.messages,
    required this.cachedAt,
  });

  final List<Message> messages;
  final DateTime? cachedAt;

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
    final markerId = '${prefix}#synced';
    final records = await _dao.getAllForTenant(tenantId);
    final messages = <Message>[];
    DateTime? cachedAt;
    for (final record in records) {
      if (!record.id.startsWith(prefix)) continue;
      final syncedAt = record.syncedAt;
      if (syncedAt != null &&
          (cachedAt == null || syncedAt.isAfter(cachedAt))) {
        cachedAt = syncedAt;
      }
      if (record.id == markerId) continue;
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
    return CachedConversationHistory(messages: messages, cachedAt: cachedAt);
  }

  Future<void> store({
    required String tenantId,
    required String userId,
    required String conversationId,
    required Iterable<Message> messages,
    bool replace = false,
  }) async {
    final prefix = _scopePrefix(tenantId, userId, conversationId);
    final syncedAt = DateTime.now().toUtc();
    final records = <CachedMessagesCompanion>[
      CachedMessagesCompanion(
        id: Value('${prefix}#synced'),
        data: const Value('{"_brightpath_message_sync":true}'),
        tenantId: Value(tenantId),
        syncedAt: Value(syncedAt),
      ),
    ];
    for (final message in messages) {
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
    } else {
      await _dao.upsertFromApi(records);
    }
  }
}

String _scopePrefix(String tenantId, String userId, String conversationId) =>
    '${Uri.encodeComponent(tenantId)}|${Uri.encodeComponent(userId)}|'
    '${Uri.encodeComponent(conversationId)}|';
