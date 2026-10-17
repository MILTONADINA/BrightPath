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
    bool mayBeTruncated = false,
    String? organizationId,
  }) =>
      _dao.upsertFromApi([
        CachedMessagesCompanion(
          id: Value(_cacheId(tenantId, userId, organizationId)),
          data: Value(
            jsonEncode({
              '_brightpath_recipient_directory': true,
              'read': true,
              'may_be_truncated': mayBeTruncated,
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
    String? organizationId,
  }) async =>
      (await readSnapshot(
        tenantId: tenantId,
        userId: userId,
        organizationId: organizationId,
      ))
          ?.recipients;

  Future<RecipientDirectorySnapshot?> readSnapshot({
    required String tenantId,
    required String userId,
    String? organizationId,
  }) async {
    final id = _cacheId(tenantId, userId, organizationId);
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
      final recipients = raw
          .whereType<Map<String, dynamic>>()
          .map(MessageRecipient.fromJson)
          .toList();
      return RecipientDirectorySnapshot(
        recipients: recipients,
        mayBeTruncated: envelope['may_be_truncated'] == true,
      );
    } catch (_) {
      return null;
    }
  }
}

class RecipientDirectorySnapshot {
  const RecipientDirectorySnapshot({
    required this.recipients,
    required this.mayBeTruncated,
  });

  final List<MessageRecipient> recipients;
  final bool mayBeTruncated;
}

String _cacheId(String tenantId, String userId, String? organizationId) =>
    'recipient-directory|${Uri.encodeComponent(tenantId)}|'
    '${Uri.encodeComponent(userId)}|'
    '${Uri.encodeComponent(organizationId ?? 'no-organization')}';
