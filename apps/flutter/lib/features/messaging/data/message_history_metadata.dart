import 'dart:convert';

import '../../../core/offline/cache_refresh_contract.dart';
import '../models/message_models.dart';

const _messageHistoryMetadataVersion = 2;
const messageContiguousAnchorLimit = 50;

class MessageHistoryMetadata {
  const MessageHistoryMetadata({
    this.contiguousIds = const [],
    this.backfillCursor,
    this.pendingNewestIds = const [],
  });

  final List<String> contiguousIds;
  final String? backfillCursor;
  final List<String> pendingNewestIds;

  MessageHistoryMetadata withContiguous(Iterable<String> ids) =>
      MessageHistoryMetadata(
        contiguousIds: _boundedUnique(ids, messageContiguousAnchorLimit),
      );

  MessageHistoryMetadata withContinuation({
    required String cursor,
    required Iterable<String> pendingNewestIds,
  }) =>
      MessageHistoryMetadata(
        contiguousIds: contiguousIds,
        backfillCursor: cursor,
        pendingNewestIds: _boundedUnique(
          pendingNewestIds,
          messageContiguousAnchorLimit,
        ),
      );

  MessageHistoryMetadata clearContinuation() => MessageHistoryMetadata(
        contiguousIds: contiguousIds,
      );

  String toMarkerJson() => jsonEncode(
        encodeVersionedCachePayload(
          version: _messageHistoryMetadataVersion,
          payload: {
            'kind': 'conversation_history',
            'contiguous_ids': _boundedUnique(
              contiguousIds,
              messageContiguousAnchorLimit,
            ),
            if (backfillCursor != null) 'backfill_cursor': backfillCursor,
            'pending_newest_ids': _boundedUnique(
              pendingNewestIds,
              messageContiguousAnchorLimit,
            ),
          },
        ),
      );

  static MessageHistoryMetadata fromMarkerJson(String encoded) {
    try {
      final record = jsonDecode(encoded) as Map<String, dynamic>;
      final payload = decodeVersionedCachePayload(
        record: record,
        currentVersion: _messageHistoryMetadataVersion,
        migrateLegacy: (legacy) =>
            legacy['_brightpath_message_sync'] == true ? const {} : null,
      );
      if (payload == null) return const MessageHistoryMetadata();
      return MessageHistoryMetadata(
        contiguousIds: _stringList(payload['contiguous_ids']),
        backfillCursor: _nonEmptyString(payload['backfill_cursor']),
        pendingNewestIds: _stringList(payload['pending_newest_ids']),
      );
    } catch (_) {
      return const MessageHistoryMetadata();
    }
  }
}

List<String> newestContiguousMessageIds(Iterable<Message> messages) {
  final ordered =
      messages.where((message) => !message.id.startsWith('pending_')).toList()
        ..sort((left, right) {
          final byTime = right.createdAt.compareTo(left.createdAt);
          return byTime != 0 ? byTime : right.id.compareTo(left.id);
        });
  return _boundedUnique(
    ordered.map((message) => message.id),
    messageContiguousAnchorLimit,
  );
}

List<String> _stringList(Object? value) => value is List
    ? _boundedUnique(value.whereType<String>(), messageContiguousAnchorLimit)
    : const [];

String? _nonEmptyString(Object? value) =>
    value is String && value.isNotEmpty ? value : null;

List<String> _boundedUnique(Iterable<String> values, int limit) {
  final result = <String>[];
  final seen = <String>{};
  for (final value in values) {
    if (value.isEmpty || !seen.add(value)) continue;
    result.add(value);
    if (result.length == limit) break;
  }
  return List.unmodifiable(result);
}
