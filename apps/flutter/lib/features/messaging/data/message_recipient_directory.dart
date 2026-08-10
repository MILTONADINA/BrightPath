import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/messages_dao.dart';
import '../models/message_models.dart';

/// Owner-scoped recipient directory. A single marker row preserves an
/// authoritative empty list while keeping the existing messages cache schema.
class MessageRecipientDirectory {
  final MessagesDao _dao;

  const MessageRecipientDirectory(this._dao);

  Future<void> store({
    required String tenantId,
    required String userId,
    required List<MessageRecipient> recipients,
  }) =>
      _dao.upsertFromApi([
        CachedMessagesCompanion(
          id: Value(_cacheId(tenantId, userId)),
          data: Value(
            jsonEncode({
              '_brightpath_recipient_directory': true,
              'read': true,
              'recipients': [
                for (final recipient in recipients) recipient.toJson(),
              ],
            }),
          ),
          tenantId: Value(tenantId),
          syncedAt: Value(DateTime.now().toUtc()),
        ),
      ]);

  Future<List<MessageRecipient>?> read({
    required String tenantId,
    required String userId,
  }) async {
    final id = _cacheId(tenantId, userId);
    final records = await _dao.getAllForTenant(tenantId);
    final matches = records.where((record) => record.id == id);
    if (matches.isEmpty) return null;
    try {
      final envelope = jsonDecode(matches.single.data);
      if (envelope is! Map<String, dynamic> ||
          envelope['_brightpath_recipient_directory'] != true) {
        return null;
      }
      final raw = envelope['recipients'];
      if (raw is! List) return null;
      return raw
          .whereType<Map<String, dynamic>>()
          .map(MessageRecipient.fromJson)
          .toList();
    } catch (_) {
      return null;
    }
  }
}

String _cacheId(String tenantId, String userId) =>
    'recipient-directory|${Uri.encodeComponent(tenantId)}|'
    '${Uri.encodeComponent(userId)}';
