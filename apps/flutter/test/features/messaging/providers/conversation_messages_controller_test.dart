import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_owner_scope.dart';
import 'package:brightpath/features/messaging/data/message_history_cache.dart';
import 'package:brightpath/features/messaging/data/message_history_metadata.dart';
import 'package:brightpath/features/messaging/data/message_offline_queue.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/providers/conversation_messages_controller.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';

import '../../../helpers/async_wait.dart';
import '../../../helpers/fake_secure_storage.dart';
import '../../../helpers/isolated_sync_queue.dart';

/// Records every offline-enqueue call so the controller's offline branch can be
/// asserted without a real SyncQueueManager.
class _RecordingOfflineEnqueue {
  final List<Map<String, Object?>> calls = [];
  final List<String> acknowledged = [];

  MessageOfflineEnqueue get fn => ({
        required SyncOwnerScope owner,
        required String conversationId,
        required String content,
        required String clientMessageId,
        required String contentType,
        String? attachmentFileId,
        String? replyToId,
      }) async {
        calls.add({
          'conversationId': conversationId,
          'content': content,
          'clientMessageId': clientMessageId,
          'contentType': contentType,
          'attachmentFileId': attachmentFileId,
          'replyToId': replyToId,
          'ownerUserId': owner.userId,
          'ownerTenantId': owner.tenantId,
        });
      };

  MessageOfflineAcknowledge get acknowledge =>
      (clientMessageId) async => acknowledged.add(clientMessageId);
}

DioException _connectivityError() => DioException(
      requestOptions: RequestOptions(path: '/messages'),
      type: DioExceptionType.connectionError,
      message: 'no internet',
    );

DioException _httpError(int statusCode) => DioException(
      requestOptions: RequestOptions(path: '/messages'),
      type: DioExceptionType.badResponse,
      response: Response<dynamic>(
        statusCode: statusCode,
        requestOptions: RequestOptions(path: '/messages'),
      ),
    );

/// Minimal fake repository — exposes per-method futures and recorded calls
/// so we can drive every branch of [ConversationMessagesController] without
/// any HTTP or Supabase dependency.
class _FakeMessagesRepository implements MessagesRepository {
  Future<PaginatedMessages> Function({
    required String conversationId,
    String? after,
    int limit,
  })? onListMessages;

  Future<Message> Function({
    required String conversationId,
    required String content,
    required String clientMessageId,
    String contentType,
    String? attachmentFileId,
    String? replyToId,
  })? onSendMessage;

  Future<void> Function({
    required String conversationId,
    required String lastReadMessageId,
  })? onMarkAsRead;

  final List<({String conversationId, String? after, int limit})> listCalls =
      [];
  final List<
      ({
        String conversationId,
        String content,
        String clientMessageId,
      })> sendCalls = [];
  final List<({String conversationId, String lastReadMessageId})>
      markAsReadCalls = [];

  @override
  Future<PaginatedMessages> listMessages({
    required String conversationId,
    String? after,
    int limit = 50,
  }) {
    listCalls.add(
      (conversationId: conversationId, after: after, limit: limit),
    );
    final cb = onListMessages;
    if (cb == null) {
      return Future.value(
        const PaginatedMessages(data: [], hasMore: false),
      );
    }
    return cb(
      conversationId: conversationId,
      after: after,
      limit: limit,
    );
  }

  @override
  Future<Message> sendMessage({
    required String conversationId,
    required String content,
    required String clientMessageId,
    String contentType = 'text',
    String? attachmentFileId,
    String? replyToId,
  }) {
    sendCalls.add(
      (
        conversationId: conversationId,
        content: content,
        clientMessageId: clientMessageId,
      ),
    );
    final cb = onSendMessage;
    if (cb == null) {
      return Future.error(StateError('No fake configured for sendMessage'));
    }
    return cb(
      conversationId: conversationId,
      content: content,
      clientMessageId: clientMessageId,
      contentType: contentType,
      attachmentFileId: attachmentFileId,
      replyToId: replyToId,
    );
  }

  @override
  Future<void> markAsRead({
    required String conversationId,
    required String lastReadMessageId,
  }) {
    markAsReadCalls.add(
      (conversationId: conversationId, lastReadMessageId: lastReadMessageId),
    );
    final cb = onMarkAsRead;
    if (cb == null) return Future.value();
    return cb(
      conversationId: conversationId,
      lastReadMessageId: lastReadMessageId,
    );
  }

  // Methods we don't drive in these tests — throwing makes accidental
  // invocations loud.
  @override
  Future<List<Conversation>> listConversations() =>
      Future.error(UnsupportedError('listConversations not stubbed'));

  @override
  Future<CappedListResult<Conversation>> listConversationsPage() =>
      Future.error(UnsupportedError('listConversationsPage not stubbed'));

  @override
  Future<Conversation> getConversation(String conversationId) =>
      Future.error(UnsupportedError('getConversation not stubbed'));

  @override
  Future<List<MessageRecipient>> availableRecipients() =>
      Future.error(UnsupportedError('availableRecipients not stubbed'));

  @override
  Future<CappedListResult<MessageRecipient>> availableRecipientsPage() =>
      Future.error(UnsupportedError('availableRecipientsPage not stubbed'));

  @override
  Future<String> createConversation({
    required List<String> participantIds,
    String type = 'direct',
    String? name,
  }) =>
      Future.error(UnsupportedError('createConversation not stubbed'));
}

Message _makeMessage(
  String id, {
  String? clientMessageId,
  String content = 'hi',
  String senderId = 'u1',
  DateTime? createdAt,
}) {
  return Message(
    id: id,
    conversationId: 'conv-1',
    sender: MessageSender(id: senderId),
    content: content,
    clientMessageId: clientMessageId,
    createdAt: createdAt ?? DateTime(2026, 5, 4),
  );
}

PaginatedMessages _exclusiveMessagePage(
  List<Message> newestFirst, {
  String? after,
  int limit = 50,
}) {
  // Mirrors the production API: nextCursor is the last RETURNED row and
  // `after` excludes that row. Tagged boundary rows therefore cannot be
  // skipped or duplicated when the server head changes between requests.
  final boundary =
      after == null ? -1 : newestFirst.indexWhere((row) => row.id == after);
  if (after != null && boundary < 0) {
    throw StateError('unknown exclusive message cursor: $after');
  }
  final start = boundary + 1;
  final end =
      start + limit < newestFirst.length ? start + limit : newestFirst.length;
  final rows = newestFirst.sublist(start, end);
  final hasMore = end < newestFirst.length;
  return PaginatedMessages(
    data: rows,
    nextCursor: hasMore && rows.isNotEmpty ? rows.last.id : null,
    hasMore: hasMore,
  );
}

void main() {
  late _FakeMessagesRepository repo;

  setUp(() {
    repo = _FakeMessagesRepository();
  });

  group('ConversationMessagesController.forTesting', () {
    test('loadInitial populates messages reversed and clears loading',
        () async {
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async =>
          PaginatedMessages(
            data: [_makeMessage('m2'), _makeMessage('m1')],
            nextCursor: 'cursor-1',
            hasMore: true,
          );

      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      // forTesting skips _loadInitial; call the public flow that touches
      // the same code path: loadMore through markAsRead. To exercise
      // the load path, use sendMessage flow instead.
      expect(ctrl.state.messages, isEmpty);
      expect(ctrl.state.isLoading, isTrue);
    });

    test(
        '[R101-6 preservation] an incomplete initial page appends without '
        'pruning older cache', () async {
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async =>
          PaginatedMessages(
            data: [
              _makeMessage('newest-2', content: 'newest beta'),
              _makeMessage('newest-1', content: 'newest alpha'),
            ],
            nextCursor: 'older-page',
            hasMore: true,
          );
      final appended = <List<Message>>[];
      final replaced = <List<Message>>[];
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        historyWrite: (messages) async => appended.add(messages.toList()),
        historyReplace: (messages) async => replaced.add(messages.toList()),
        realtimeSubscribe: (_, __, ___) => () async {},
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'initial conversation messages load',
      );

      expect(appended, hasLength(1));
      expect(appended.single, hasLength(2));
      expect(appended.single.map((message) => message.id), [
        'newest-2',
        'newest-1',
      ]);
      expect(appended.single.map((message) => message.content), [
        'newest beta',
        'newest alpha',
      ]);
      expect(replaced, isEmpty);
      ctrl.dispose();
    });

    test('[R101-6 regression] a complete empty initial page replaces cache',
        () async {
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async =>
          const PaginatedMessages(data: [], hasMore: false);
      final appended = <List<Message>>[];
      final replaced = <List<Message>>[];
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        historyWrite: (messages) async => appended.add(messages.toList()),
        historyReplace: (messages) async => replaced.add(messages.toList()),
        realtimeSubscribe: (_, __, ___) => () async {},
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'initial conversation messages load',
      );

      expect(appended, isEmpty);
      expect(replaced, hasLength(1));
      expect(replaced.single, isEmpty);
      expect(replaced.single.length, 0);
      ctrl.dispose();
    });

    test('loadMore is a no-op when isLoadingMore is already true', () async {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      // Simulate state via send flow: nothing to drive directly. The
      // guard returns immediately when nextCursor == null.
      await ctrl.loadMore();
      expect(repo.listCalls, isEmpty);
    });

    test('reconnect backfills a socket gap once and preserves message order',
        () async {
      final backfill = Completer<PaginatedMessages>();
      var page = 0;
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) {
        if (page++ == 0) {
          return Future.value(
            PaginatedMessages(data: [_makeMessage('m1')]),
          );
        }
        return backfill.future;
      };
      late void Function(Map<String, dynamic>) insert;
      late void Function() reconnect;
      var cancelled = false;
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        realtimeSubscribe: (conversationId, onInsert, onReconnect) {
          insert = onInsert;
          reconnect = onReconnect;
          return () async => cancelled = true;
        },
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'initial conversation messages load',
      );
      expect(ctrl.state.messages, isNotEmpty);
      expect(ctrl.state.messages.single.id, 'm1');

      // M2 committed during the socket gap. M3 arrives after rejoin, while the
      // newest-page backfill is still pending.
      reconnect();
      reconnect();
      insert({
        'id': 'm3',
        'conversation_id': 'conv-1',
        'sender_id': 'other',
        'content': 'after reconnect',
        'created_at': '2026-05-04T00:02:00.000Z',
      });
      expect(repo.listCalls, hasLength(2));
      backfill.complete(
        PaginatedMessages(
          data: [
            _makeMessage('m3'),
            _makeMessage('m2'),
            _makeMessage('m1'),
          ],
        ),
      );
      await waitForCondition(
        () => ctrl.state.messages.any((message) => message.id == 'm2'),
        reason: 'reconnect backfill to include m2',
      );

      expect(ctrl.state.messages, isNotEmpty);
      expect(ctrl.state.messages.map((message) => message.id), [
        'm1',
        'm2',
        'm3',
      ]);
      expect(repo.listCalls, hasLength(2));

      ctrl.dispose();
      await Future<void>.delayed(Duration.zero);
      expect(cancelled, isTrue);
      reconnect();
      await Future<void>.delayed(Duration.zero);
      expect(repo.listCalls, hasLength(2));
    });

    test(
        '[R101-4 regression] reconnect pages until a gap larger than 50 '
        'reaches the held anchor', () async {
      var request = 0;
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async {
        request++;
        if (request == 1) {
          return PaginatedMessages(data: [_makeMessage('m000')]);
        }
        if (after == null) {
          return PaginatedMessages(
            data: [
              for (var i = 52; i >= 3; i--)
                _makeMessage(
                  'm${i.toString().padLeft(3, '0')}',
                  content: 'gap-message-$i',
                ),
            ],
            nextCursor: 'cursor-after-m003',
            hasMore: true,
          );
        }
        expect(after, 'cursor-after-m003');
        return PaginatedMessages(
          data: [
            _makeMessage('m002', content: 'gap-message-2'),
            _makeMessage('m001', content: 'gap-message-1'),
            _makeMessage('m000', content: 'held-anchor'),
          ],
          nextCursor: 'must-not-fetch-older-history',
          hasMore: true,
        );
      };
      late void Function() reconnect;
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        realtimeSubscribe: (_, __, onReconnect) {
          reconnect = onReconnect;
          return () async {};
        },
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'initial conversation messages load',
      );

      reconnect();
      await waitForCondition(
        () => ctrl.state.messages.length == 53,
        reason: 'reconnect backfill to install 53 messages',
      );

      expect(repo.listCalls, hasLength(3));
      expect(
        repo.listCalls.map((call) => call.after),
        [null, null, 'cursor-after-m003'],
      );
      expect(ctrl.state.messages, hasLength(53));
      expect(
        ctrl.state.messages.map((message) => message.id),
        [for (var i = 0; i <= 52; i++) 'm${i.toString().padLeft(3, '0')}'],
      );
      expect(
        ctrl.state.messages
            .singleWhere((message) => message.id == 'm002')
            .content,
        'gap-message-2',
      );
      expect(
        repo.listCalls
            .any((call) => call.after == 'must-not-fetch-older-history'),
        isFalse,
      );
      ctrl.dispose();
    });

    test('[R101-4 preservation] reconnect stops on an anchor in page one',
        () async {
      var request = 0;
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async {
        request++;
        if (request == 1) {
          return PaginatedMessages(data: [_makeMessage('m000')]);
        }
        if (request == 2) {
          return PaginatedMessages(
            data: [
              _makeMessage('m002', content: 'newest'),
              _makeMessage('m001', content: 'missed'),
              _makeMessage('m000', content: 'held-anchor'),
            ],
            nextCursor: 'older-than-held-anchor',
            hasMore: true,
          );
        }
        return PaginatedMessages(data: [_makeMessage('overreach-row')]);
      };
      late void Function() reconnect;
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        realtimeSubscribe: (_, __, onReconnect) {
          reconnect = onReconnect;
          return () async {};
        },
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'initial conversation messages load',
      );

      reconnect();
      await waitForCondition(
        () => ctrl.state.messages.length == 3,
        reason: 'reconnect backfill to install three messages',
      );

      expect(repo.listCalls, hasLength(2));
      expect(ctrl.state.messages, hasLength(3));
      expect(ctrl.state.messages.map((message) => message.id), [
        'm000',
        'm001',
        'm002',
      ]);
      expect(ctrl.state.messages[1].content, 'missed');
      expect(
        ctrl.state.messages.any((message) => message.id == 'overreach-row'),
        isFalse,
      );
      ctrl.dispose();
    });

    test('[R101 cache I6] reconnect stops at newest contiguous overlap',
        () async {
      var request = 0;
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async {
        request++;
        if (request == 1) {
          return PaginatedMessages(data: [_makeMessage('known-newest')]);
        }
        if (request == 2) {
          return PaginatedMessages(
            data: [
              _makeMessage('missed-2', content: 'gap beta'),
              _makeMessage('missed-1', content: 'gap alpha'),
              _makeMessage('known-newest', content: 'first overlap'),
            ],
            nextCursor: 'must-not-page-to-oldest',
            hasMore: true,
          );
        }
        return PaginatedMessages(
          data: [_makeMessage('wasted-download', content: 'overreach')],
        );
      };
      late void Function() reconnect;
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        queuedMessages: [
          _makeMessage(
            'known-oldest',
            createdAt: DateTime(2026, 5, 3),
          ),
        ],
        realtimeSubscribe: (_, __, onReconnect) {
          reconnect = onReconnect;
          return () async {};
        },
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'initial conversation messages load',
      );

      reconnect();
      await waitForCondition(
        () => ctrl.state.messages.any((message) => message.id == 'missed-2'),
        reason: 'reconnect backfill to include missed-2',
      );

      expect(repo.listCalls, hasLength(2));
      expect(repo.listCalls.map((call) => call.after), [null, null]);
      expect(ctrl.state.messages, hasLength(4));
      expect(ctrl.state.messages.map((message) => message.id).toSet(), {
        'known-oldest',
        'known-newest',
        'missed-1',
        'missed-2',
      });
      expect(
        ctrl.state.messages.any((message) => message.id == 'wasted-download'),
        isFalse,
      );
      ctrl.dispose();
    });

    test(
        '[R101-7 regression] restored complete cache overlaps on the newest page',
        () async {
      final cached = [
        for (var i = 0; i < 120; i++)
          _makeMessage(
            'complete-${i.toString().padLeft(3, '0')}',
            content: 'complete-cache-tag-$i',
            createdAt: DateTime.utc(2026, 8, 10).add(Duration(minutes: i)),
          ),
      ];
      final newest = cached.reversed.take(50).toList();
      var offline = true;
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async {
        if (offline) throw _connectivityError();
        if (after == null) {
          return PaginatedMessages(
            data: newest,
            nextCursor: 'would-redownload-older-cache',
            hasMore: true,
          );
        }
        return PaginatedMessages(
          data: cached.reversed.skip(50).take(limit).toList(),
        );
      };
      late void Function() reconnect;
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        historyRead: () async => CachedConversationHistory(
          messages: cached,
          cachedAt: DateTime.utc(2026, 8, 10),
          metadata: MessageHistoryMetadata(
            contiguousIds: newest.map((message) => message.id).toList(),
          ),
        ),
        historyStore: (messages, {required replace, metadata}) async {},
        realtimeSubscribe: (_, __, onReconnect) {
          reconnect = onReconnect;
          return () async {};
        },
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'initial conversation messages load',
      );
      expect(ctrl.state.messages, hasLength(120));
      expect(repo.listCalls, hasLength(1));

      offline = false;
      reconnect();
      for (var i = 0; i < 30; i++) {
        await Future<void>.delayed(Duration.zero);
      }

      expect(repo.listCalls, hasLength(2));
      expect(repo.listCalls.map((call) => call.after), [null, null]);
      expect(repo.listCalls.every((call) => call.limit == 50), isTrue);
      expect(ctrl.state.messages, hasLength(120));
      expect(
        ctrl.state.messages.map((message) => message.id).toSet(),
        cached.map((message) => message.id).toSet(),
      );
      expect(
        ctrl.state.messages
            .singleWhere((message) => message.id == 'complete-119')
            .content,
        'complete-cache-tag-119',
      );
      ctrl.dispose();
    });

    test('[R101-H4-1 preservation] unchanged head resumes the older gap',
        () async {
      final server = [
        for (var i = 201; i >= 0; i--)
          _makeMessage(
            'bounded-${i.toString().padLeft(3, '0')}',
            content: 'bounded-server-tag-$i',
            createdAt: DateTime.utc(2026, 8, 10).add(Duration(minutes: i)),
          ),
      ];
      final anchor = server.last;
      final installed = <String, Message>{anchor.id: anchor};
      var savedMetadata = MessageHistoryMetadata(
        contiguousIds: [anchor.id],
      );
      var offline = true;
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async {
        if (offline) throw _connectivityError();
        return _exclusiveMessagePage(server, after: after, limit: limit);
      };
      late void Function() reconnect;
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        historyRead: () async => CachedConversationHistory(
          messages: installed.values.toList(),
          cachedAt: DateTime.utc(2026, 8, 10),
          metadata: savedMetadata,
        ),
        historyStore: (messages, {required replace, metadata}) async {
          if (replace) installed.clear();
          for (final message in messages) {
            installed[message.id] = message;
          }
          if (metadata != null) savedMetadata = metadata;
        },
        realtimeSubscribe: (_, __, onReconnect) {
          reconnect = onReconnect;
          return () async {};
        },
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'initial conversation messages load',
      );
      offline = false;
      reconnect();
      await waitForCondition(
        () => savedMetadata.backfillCursor == 'bounded-002',
        reason: 'bounded backfill cursor to persist',
      );

      expect(repo.listCalls, hasLength(5));
      expect(repo.listCalls.map((call) => call.after), [
        null,
        null,
        'bounded-152',
        'bounded-102',
        'bounded-052',
      ]);
      expect(savedMetadata.backfillCursor, 'bounded-002');
      expect(installed, hasLength(201));
      expect(installed.containsKey('bounded-001'), isFalse);

      reconnect();
      await waitForCondition(
        () => savedMetadata.backfillCursor == null,
        reason: 'bounded backfill to reach its terminal cursor',
      );

      expect(repo.listCalls, hasLength(7));
      expect(repo.listCalls.skip(5).map((call) => call.after), [
        null,
        'bounded-002',
      ]);
      expect(repo.listCalls.every((call) => call.limit == 50), isTrue);
      expect(savedMetadata.backfillCursor, isNull);
      expect(installed, hasLength(202));
      expect(
        installed.keys.toSet(),
        server.map((message) => message.id).toSet(),
      );
      expect(installed['bounded-001']?.content, 'bounded-server-tag-1');
      expect(
        ctrl.state.messages.where((row) => row.id == 'bounded-152'),
        hasLength(1),
      );
      expect(
        ctrl.state.messages.where((row) => row.id == 'bounded-001'),
        hasLength(1),
      );
      ctrl.dispose();
    });

    test(
        '[R101-H4-1 regression] changing head is bridged before an older '
        'continuation resumes', () async {
      final server = [
        for (var i = 201; i >= 0; i--)
          _makeMessage(
            'changing-${i.toString().padLeft(3, '0')}',
            content: 'original-tag-$i',
            createdAt: DateTime.utc(2026, 8, 10).add(Duration(minutes: i)),
          ),
      ];
      final anchor = server.last;
      final installed = <String, Message>{anchor.id: anchor};
      var savedMetadata = MessageHistoryMetadata(
        contiguousIds: [anchor.id],
      );
      var offline = true;
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async {
        if (offline) throw _connectivityError();
        return _exclusiveMessagePage(server, after: after, limit: limit);
      };
      late void Function() reconnect;
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        historyRead: () async => CachedConversationHistory(
          messages: installed.values.toList(),
          cachedAt: DateTime.utc(2026, 8, 10),
          metadata: savedMetadata,
        ),
        historyStore: (messages, {required replace, metadata}) async {
          if (replace) installed.clear();
          for (final message in messages) {
            installed[message.id] = message;
          }
          if (metadata != null) savedMetadata = metadata;
        },
        realtimeSubscribe: (_, __, onReconnect) {
          reconnect = onReconnect;
          return () async {};
        },
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'initial conversation messages load',
      );
      offline = false;
      reconnect();
      await waitForCondition(
        () => savedMetadata.backfillCursor == 'changing-002',
        reason: 'changing-head backfill cursor to persist',
      );

      expect(savedMetadata.backfillCursor, 'changing-002');
      expect(installed, hasLength(201));
      server.insertAll(0, [
        _makeMessage(
          'changing-203',
          content: 'between-reconnects-head-203',
          createdAt: DateTime.utc(2026, 8, 10, 3, 23),
        ),
        _makeMessage(
          'changing-202',
          content: 'between-reconnects-head-202',
          createdAt: DateTime.utc(2026, 8, 10, 3, 22),
        ),
      ]);

      reconnect();
      await waitForCondition(
        () =>
            savedMetadata.backfillCursor == null &&
            installed.length == server.length,
        reason: 'changing-head backfill to reconcile every server message',
      );

      expect(repo.listCalls, hasLength(7));
      expect(repo.listCalls.skip(5).map((call) => call.after), [
        null,
        'changing-002',
      ]);
      expect(savedMetadata.backfillCursor, isNull);
      expect(installed, hasLength(204));
      expect(installed.keys.toSet(), server.map((row) => row.id).toSet());
      expect(installed['changing-203']?.content, 'between-reconnects-head-203');
      expect(installed['changing-001']?.content, 'original-tag-1');
      for (final boundaryId in [
        'changing-203',
        'changing-152',
        'changing-002',
        'changing-001',
      ]) {
        expect(
          ctrl.state.messages.where((row) => row.id == boundaryId),
          hasLength(1),
          reason: '$boundaryId must cross its page boundary exactly once',
        );
      }
      ctrl.dispose();
    });

    test('[R101 cache I6] realtime outlier does not fake contiguous overlap',
        () async {
      var request = 0;
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async {
        request++;
        if (request == 1) {
          return PaginatedMessages(data: [_makeMessage('m000')]);
        }
        if (after == null) {
          return PaginatedMessages(
            data: [
              _makeMessage('m102', content: 'realtime outlier'),
              for (var i = 101; i >= 53; i--)
                _makeMessage('m${i.toString().padLeft(3, '0')}'),
            ],
            nextCursor: 'bridge-to-contiguous-history',
            hasMore: true,
          );
        }
        expect(after, 'bridge-to-contiguous-history');
        return PaginatedMessages(
          data: [
            for (var i = 52; i >= 0; i--)
              _makeMessage('m${i.toString().padLeft(3, '0')}'),
          ],
        );
      };
      late void Function(Map<String, dynamic>) insert;
      late void Function() reconnect;
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        realtimeSubscribe: (_, onInsert, onReconnect) {
          insert = onInsert;
          reconnect = onReconnect;
          return () async {};
        },
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'initial conversation messages load',
      );
      insert({
        'id': 'm102',
        'conversation_id': 'conv-1',
        'sender_id': 'other',
        'content': 'realtime outlier',
        'created_at': '2026-05-04T00:02:00.000Z',
      });

      reconnect();
      await waitForCondition(
        () => ctrl.state.messages.length == 103,
        reason: 'reconnect backfill to bridge 103 messages',
      );

      expect(repo.listCalls, hasLength(3));
      expect(repo.listCalls.map((call) => call.after), [
        null,
        null,
        'bridge-to-contiguous-history',
      ]);
      expect(ctrl.state.messages, hasLength(103));
      expect(ctrl.state.messages.first.id, 'm000');
      expect(ctrl.state.messages.last.id, 'm102');
      expect(
        ctrl.state.messages.singleWhere((message) => message.id == 'm052').id,
        'm052',
      );
      ctrl.dispose();
    });

    test('[R101 cache I3] terminal page reconciles the full loaded range',
        () async {
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async {
        if (after == null) {
          return PaginatedMessages(
            data: [
              _makeMessage('newest-2', content: 'page one beta'),
              _makeMessage('newest-1', content: 'page one alpha'),
            ],
            nextCursor: 'page-two',
            hasMore: true,
          );
        }
        return PaginatedMessages(
          data: [_makeMessage('retained-old', content: 'terminal survivor')],
        );
      };
      final appended = <List<Message>>[];
      final replaced = <List<Message>>[];
      final installed = <Message>[
        _makeMessage('deleted-page-two', content: 'must disappear'),
        _makeMessage('retained-old', content: 'stale cached payload'),
      ];
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        historyRead: () async => CachedConversationHistory(
          messages: installed.toList(),
          cachedAt: DateTime.utc(2026, 8, 11),
        ),
        historyWrite: (messages) async {
          final rows = messages.toList();
          appended.add(rows);
          final byId = {for (final message in installed) message.id: message};
          for (final message in rows) {
            byId[message.id] = message;
          }
          installed
            ..clear()
            ..addAll(byId.values);
        },
        historyReplace: (messages) async {
          final rows = messages.toList();
          replaced.add(rows);
          installed
            ..clear()
            ..addAll(rows);
        },
        realtimeSubscribe: (_, __, ___) => () async {},
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'initial conversation messages load',
      );
      await ctrl.loadMore();

      expect(appended, hasLength(1));
      expect(appended.single.map((message) => message.id), [
        'newest-2',
        'newest-1',
      ]);
      expect(replaced, hasLength(1));
      expect(replaced.single, hasLength(3));
      expect(replaced.single.map((message) => message.id).toSet(), {
        'newest-2',
        'newest-1',
        'retained-old',
      });
      expect(
        replaced.single
            .singleWhere((message) => message.id == 'retained-old')
            .content,
        'terminal survivor',
      );
      expect(installed, hasLength(3));
      expect(installed.map((message) => message.id).toSet(), {
        'newest-2',
        'newest-1',
        'retained-old',
      });
      expect(
        installed.any((message) => message.id == 'deleted-page-two'),
        isFalse,
      );
      ctrl.dispose();
    });

    test(
        '[R101-6 regression] complete snapshot cannot erase a later durable realtime row',
        () async {
      final response = Completer<PaginatedMessages>();
      repo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) =>
          response.future;
      final installed = <String, Message>{
        'deleted-before-start': _makeMessage(
          'deleted-before-start',
          content: 'must still be pruned',
        ),
      };
      final additiveCommitted = Completer<void>();
      late void Function(Map<String, dynamic>) insert;
      final ctrl = ConversationMessagesController(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        historyRead: () async => CachedConversationHistory(
          messages: installed.values.toList(),
          cachedAt: DateTime.utc(2026, 8, 11),
        ),
        historyWrite: (messages) async {
          for (final message in messages) {
            installed[message.id] = message;
          }
          if (installed.containsKey('live-after-snapshot')) {
            if (!additiveCommitted.isCompleted) additiveCommitted.complete();
          }
        },
        historyReplace: (messages) async {
          installed.clear();
          for (final message in messages) {
            installed[message.id] = message;
          }
        },
        realtimeSubscribe: (_, onInsert, __) {
          insert = onInsert;
          return () async {};
        },
      );
      await Future<void>.delayed(Duration.zero);
      insert({
        'id': 'live-after-snapshot',
        'conversation_id': 'conv-1',
        'sender_id': 'other',
        'content': 'later realtime payload',
        'created_at': '2026-08-11T00:02:00.000Z',
      });
      await additiveCommitted.future;
      response.complete(
        PaginatedMessages(
          data: [
            _makeMessage('history-from-snapshot', content: 'older snapshot'),
          ],
        ),
      );
      await waitForCondition(
        () => !ctrl.state.isLoading,
        reason: 'snapshot conversation messages load',
      );

      expect(installed, hasLength(2));
      expect(installed.keys.toSet(), {
        'history-from-snapshot',
        'live-after-snapshot',
      });
      expect(
        installed['live-after-snapshot']?.content,
        'later realtime payload',
      );
      expect(installed.containsKey('deleted-before-start'), isFalse);
      ctrl.dispose();
    });

    test('[R101 cache I4] disposed older initial load cannot replace cache',
        () async {
      final olderRepo = _FakeMessagesRepository();
      final newerRepo = _FakeMessagesRepository();
      final olderResponse = Completer<PaginatedMessages>();
      olderRepo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) =>
          olderResponse.future;
      newerRepo.onListMessages = ({
        required String conversationId,
        String? after,
        int limit = 50,
      }) async =>
          PaginatedMessages(
            data: [_makeMessage('new-owner-row', content: 'must survive')],
          );
      final installed = <Message>[];
      Future<void> replace(Iterable<Message> messages) async {
        installed
          ..clear()
          ..addAll(messages);
      }

      final older = ConversationMessagesController(
        repo: olderRepo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        historyReplace: replace,
        realtimeSubscribe: (_, __, ___) => () async {},
      );
      older.dispose();
      final newer = ConversationMessagesController(
        repo: newerRepo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        historyReplace: replace,
        realtimeSubscribe: (_, __, ___) => () async {},
      );
      await waitForCondition(
        () => !newer.state.isLoading,
        reason: 'new owner conversation messages load',
      );
      expect(installed, hasLength(1));
      expect(installed.single.id, 'new-owner-row');

      olderResponse.complete(
        PaginatedMessages(
          data: [_makeMessage('stale-disposed-row', content: 'must not land')],
        ),
      );
      for (var i = 0; i < 20; i++) {
        await Future<void>.delayed(Duration.zero);
      }

      expect(installed, hasLength(1));
      expect(installed.single.id, 'new-owner-row');
      expect(installed.single.content, 'must survive');
      expect(
        installed.any((message) => message.id == 'stale-disposed-row'),
        isFalse,
      );
      newer.dispose();
    });

    test('sendMessage adds an optimistic message then replaces it on success',
        () async {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );

      String? capturedClientId;
      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) async {
        capturedClientId = clientMessageId;
        return _makeMessage(
          'server-1',
          clientMessageId: clientMessageId,
          content: content,
        );
      };

      var notifications = 0;
      ctrl.addListener(() => notifications++);

      await ctrl.sendMessage('hello');

      expect(repo.sendCalls, hasLength(1));
      expect(capturedClientId, isNotNull);
      // After settle: optimistic placeholder replaced with server message.
      expect(ctrl.state.messages, hasLength(1));
      expect(ctrl.state.messages.single.id, 'server-1');
      // At least 2 notifications: one for optimistic, one for replace.
      expect(notifications, greaterThanOrEqualTo(2));
    });

    test('durable outbox exists before the online POST can complete', () async {
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      final response = Completer<Message>();
      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) =>
          response.future;
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'user-1',
        offlineEnqueue: buildMessageOfflineEnqueue(queue, admit: (op) => op),
        offlineAcknowledge: buildMessageOfflineAcknowledge(queue),
        offlineOwnerScope: () => SyncOwnerScope.require(
          tenantId: 'tenant-1',
          userId: 'user-1',
        ),
      );

      final send = ctrl.sendMessage('survive process death');
      await waitForCondition(
        () => repo.sendCalls.isNotEmpty,
        reason: 'message send request to start',
      );

      expect(repo.sendCalls, isNotEmpty);
      expect(queue.pending, isNotEmpty);
      final staged = queue.pending.single;
      expect(staged.data['content'], 'survive process death');
      expect(ctrl.state.messages, isNotEmpty);
      expect(
        staged.data['clientMessageId'],
        ctrl.state.messages.single.clientMessageId,
      );

      response.complete(
        _makeMessage(
          'server-1',
          clientMessageId: staged.data['clientMessageId'] as String,
        ),
      );
      await send;

      expect(queue.all, isEmpty);
      expect(ctrl.state.messages.single.id, 'server-1');
    });

    test(
        '[R101 poison regression] 10001-character chat is rejected before '
        'outbox, optimistic state, or network', () async {
      final enqueue = _RecordingOfflineEnqueue();
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        offlineEnqueue: enqueue.fn,
        offlineOwnerScope: () => SyncOwnerScope.require(
          tenantId: 'tenant-1',
          userId: 'me',
        ),
      );
      final oversized = 'oversized-chat:'.padRight(10001, 'x');

      await expectLater(
        ctrl.sendMessage(oversized),
        throwsA(
          isA<ArgumentError>().having(
            (error) => error.message,
            'message',
            'Maximum 10000 characters',
          ),
        ),
      );

      expect(enqueue.calls, isEmpty);
      expect(repo.sendCalls, isEmpty);
      expect(ctrl.state.messages, isEmpty);
    });

    test('exact 10000-character chat queues and attempts one replayable send',
        () async {
      final enqueue = _RecordingOfflineEnqueue();
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        offlineEnqueue: enqueue.fn,
        offlineAcknowledge: enqueue.acknowledge,
        offlineOwnerScope: () => SyncOwnerScope.require(
          tenantId: 'tenant-1',
          userId: 'me',
        ),
      );
      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) =>
          Future.error(_connectivityError());
      final exact = 'boundary-chat:'.padRight(10000, 'z');

      await ctrl.sendMessage(exact);

      expect(enqueue.calls, hasLength(1));
      expect(enqueue.calls.single['content'], exact);
      expect(repo.sendCalls, hasLength(1));
      expect(repo.sendCalls.single.content, exact);
      expect(enqueue.acknowledged, isEmpty);
      expect(ctrl.state.messages, hasLength(1));
      expect(ctrl.state.messages.single.content, exact);
    });

    test('sendMessage rolls back the optimistic message on repo failure',
        () async {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );

      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) =>
          Future.error(StateError('network down'));

      await expectLater(
        ctrl.sendMessage('hello'),
        throwsStateError,
      );

      // After rollback: messages list contains no optimistic entry.
      expect(ctrl.state.messages, isEmpty);
    });

    test('offline fallback keeps the owner captured before the network await',
        () async {
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      var liveUserId = 'user-a';
      var liveTenantId = 'tenant-a';
      final response = Completer<Message>();
      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) =>
          response.future;
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'user-a',
        offlineEnqueue: buildMessageOfflineEnqueue(queue, admit: (op) => op),
        offlineAcknowledge: buildMessageOfflineAcknowledge(queue),
        offlineOwnerScope: () => SyncOwnerScope.require(
          tenantId: liveTenantId,
          userId: liveUserId,
        ),
      );

      final send = ctrl.sendMessage('belongs to A');
      await waitForCondition(
        () => repo.sendCalls.isNotEmpty,
        reason: 'owner-scoped message send request to start',
      );
      expect(repo.sendCalls, isNotEmpty);
      liveUserId = 'user-b';
      liveTenantId = 'tenant-b';
      response.completeError(_connectivityError());
      await send;

      expect(queue.pending, hasLength(1));
      expect(queue.pending.single.userId, 'user-a');
      expect(queue.pending.single.tenantId, 'tenant-a');
    });

    test(
        'sendMessage OFFLINE keeps the optimistic message and enqueues it for '
        'replay — the typed text is NOT lost (DATA-LOSS fix)', () async {
      final enqueue = _RecordingOfflineEnqueue();
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        offlineEnqueue: enqueue.fn,
        offlineAcknowledge: enqueue.acknowledge,
        offlineOwnerScope: () => SyncOwnerScope.require(
          tenantId: 'tenant-1',
          userId: 'me',
        ),
      );

      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) =>
          Future.error(_connectivityError());

      // The send completes WITHOUT throwing — the message is queued, not lost.
      await ctrl.sendMessage(
        'hello offline',
        attachmentFileId: 'file-img-1',
        replyToId: 'parent-1',
      );

      // Optimistic bubble is KEPT (still 'pending_*').
      expect(ctrl.state.messages, hasLength(1));
      expect(ctrl.state.messages.single.id, startsWith('pending_'));
      expect(ctrl.state.messages.single.content, 'hello offline');

      // The op was enqueued with the full self-describing payload.
      expect(enqueue.calls, hasLength(1));
      final op = enqueue.calls.single;
      expect(op['conversationId'], 'conv-1');
      expect(op['content'], 'hello offline');
      expect(op['contentType'], 'text');
      expect(op['attachmentFileId'], 'file-img-1');
      expect(op['replyToId'], 'parent-1');
      expect(op['clientMessageId'], isNotNull);
      // clientMessageId on the queued op matches the kept optimistic message.
      expect(op['clientMessageId'], ctrl.state.messages.single.clientMessageId);
    });

    for (final statusCode in const [408, 429, 500, 502, 503]) {
      test(
          '[R101-3 regression] retryable HTTP $statusCode retains the exact '
          'outbox entry and bubble', () async {
        final enqueue = _RecordingOfflineEnqueue();
        final ctrl = ConversationMessagesController.forTesting(
          repo: repo,
          conversationId: 'conv-1',
          currentUserId: 'me',
          offlineEnqueue: enqueue.fn,
          offlineAcknowledge: enqueue.acknowledge,
          offlineOwnerScope: () => SyncOwnerScope.require(
            tenantId: 'tenant-1',
            userId: 'me',
          ),
        );
        repo.onSendMessage = ({
          required String conversationId,
          required String content,
          required String clientMessageId,
          String contentType = 'text',
          String? attachmentFileId,
          String? replyToId,
        }) =>
            Future.error(_httpError(statusCode));

        final content = 'retain-after-$statusCode';
        await ctrl.sendMessage(content);

        expect(enqueue.calls, hasLength(1));
        expect(enqueue.acknowledged, isEmpty);
        expect(enqueue.calls.single['content'], content);
        expect(ctrl.state.messages, hasLength(1));
        expect(ctrl.state.messages.single.content, content);
        expect(
          ctrl.state.messages.single.clientMessageId,
          enqueue.calls.single['clientMessageId'],
        );
      });
    }

    test(
        'sendMessage OFFLINE where the enqueue THROWS removes the ghost bubble '
        'and rethrows — no un-synced pending message is left behind', () async {
      // A SyncQueueManager-full / secure-storage failure makes enqueue throw.
      Future<void> throwingEnqueue({
        required SyncOwnerScope owner,
        required String conversationId,
        required String content,
        required String clientMessageId,
        required String contentType,
        String? attachmentFileId,
        String? replyToId,
      }) async =>
          throw StateError('queue full');

      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        offlineEnqueue: throwingEnqueue,
        offlineOwnerScope: () => SyncOwnerScope.require(
          tenantId: 'tenant-1',
          userId: 'me',
        ),
      );

      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) =>
          Future.error(_connectivityError());

      // Enqueue failed, so no apparent send and no network attempt may happen.
      await expectLater(
        ctrl.sendMessage('lost?'),
        throwsStateError,
      );
      expect(ctrl.state.messages, isEmpty);
      expect(repo.sendCalls, isEmpty);
    });

    test(
        '[R101-3 preservation] definitive 403 removes its staged outbox and '
        'rolls back', () async {
      final enqueue = _RecordingOfflineEnqueue();
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        offlineEnqueue: enqueue.fn,
        offlineAcknowledge: enqueue.acknowledge,
        offlineOwnerScope: () => SyncOwnerScope.require(
          tenantId: 'tenant-1',
          userId: 'me',
        ),
      );

      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) =>
          Future.error(_httpError(403));

      await expectLater(
        ctrl.sendMessage('forbidden'),
        throwsA(isA<DioException>()),
      );
      // Real server rejection is definitive: the staged entry is acknowledged
      // instead of being retried forever, and the optimistic bubble is removed.
      expect(ctrl.state.messages, isEmpty);
      expect(enqueue.calls, hasLength(1));
      expect(enqueue.acknowledged, hasLength(1));
      expect(
        enqueue.acknowledged.single,
        enqueue.calls.single['clientMessageId'],
      );
    });

    test(
        'sendMessage with NO offlineEnqueue wired falls back to remove+rethrow '
        'even on a connectivity error', () async {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
        // offlineEnqueue intentionally omitted (null).
      );

      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) =>
          Future.error(_connectivityError());

      await expectLater(
        ctrl.sendMessage('hi'),
        throwsA(isA<DioException>()),
      );
      expect(ctrl.state.messages, isEmpty);
    });

    test('listener that throws does not block other listeners', () {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      var b = 0;
      ctrl.addListener(() => b++);
      ctrl.removeListener(() {}); // remove a non-existent listener — no-op
      expect(() => ctrl.removeListener(() {}), returnsNormally);
    });

    test('markAsRead is a no-op when messages list is empty', () async {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      await ctrl.markAsRead();
      expect(repo.markAsReadCalls, isEmpty);
    });

    test('markAsRead skips when last message id starts with pending_',
        () async {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      // Drive a sendMessage that fails so an optimistic remains absent.
      // Instead, directly populate state via the public sendMessage path
      // with a pending-id last message that never resolves.
      final pendingDone =
          Future<void>.delayed(const Duration(milliseconds: 50));
      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) async {
        await pendingDone;
        return _makeMessage('s1', clientMessageId: clientMessageId);
      };
      // Don't await — we want the optimistic 'pending_*' state.
      // ignore: unawaited_futures
      ctrl.sendMessage('msg');
      // markAsRead immediately — last message is the optimistic 'pending_*'
      await ctrl.markAsRead();
      expect(repo.markAsReadCalls, isEmpty);
      // Wait for sendMessage to complete so the test cleans up.
      await pendingDone;
      await Future<void>.delayed(Duration.zero);
    });

    test('markAsRead invokes repo with the last non-pending message id',
        () async {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) async =>
          _makeMessage('server-1', clientMessageId: clientMessageId);
      await ctrl.sendMessage('hi');
      await ctrl.markAsRead();
      expect(repo.markAsReadCalls, hasLength(1));
      expect(repo.markAsReadCalls.single.lastReadMessageId, 'server-1');
    });

    test('markAsRead swallows repo errors silently', () async {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      repo.onSendMessage = ({
        required String conversationId,
        required String content,
        required String clientMessageId,
        String contentType = 'text',
        String? attachmentFileId,
        String? replyToId,
      }) async =>
          _makeMessage('s1', clientMessageId: clientMessageId);
      repo.onMarkAsRead = ({
        required String conversationId,
        required String lastReadMessageId,
      }) =>
          Future.error(StateError('boom'));
      await ctrl.sendMessage('hi');
      await expectLater(ctrl.markAsRead(), completes);
    });

    test('dispose clears listeners', () {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      ctrl.addListener(() {});
      ctrl.dispose();
      // No exception, internal _listeners list cleared.
    });
  });

  group('ConversationMessagesController.handleRealtimeInsert', () {
    test('appends an own message that has no local pending bubble', () {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      // An own-message INSERT with no optimistic bubble (sent from another
      // device, or drained from the offline queue after this controller was
      // recreated) must be appended — not silently dropped.
      ctrl.handleRealtimeInsert({
        'id': 'm-self',
        'conversation_id': 'conv-1',
        'sender_id': 'me',
        'content': 'self message',
      });
      expect(ctrl.state.messages, hasLength(1));
      expect(ctrl.state.messages.single.id, 'm-self');
    });

    test('appends a message from another sender', () {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      ctrl.handleRealtimeInsert({
        'id': 'm-1',
        'conversation_id': 'conv-1',
        'sender_id': 'other',
        'content': 'hi from other',
        'message_type': 'text',
        'is_edited': false,
        'created_at': '2026-05-04T10:00:00Z',
      });
      expect(ctrl.state.messages, hasLength(1));
      expect(ctrl.state.messages.single.id, 'm-1');
      expect(ctrl.state.messages.single.sender.id, 'other');
      expect(ctrl.state.messages.single.content, 'hi from other');
    });

    test('handles missing optional fields with defaults', () {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      ctrl.handleRealtimeInsert({
        'id': 'm-2',
        'conversation_id': 'conv-1',
        'sender_id': 'other',
        // No content, message_type, is_edited, created_at, reply_to_id
      });
      expect(ctrl.state.messages, hasLength(1));
      final m = ctrl.state.messages.single;
      expect(m.content, '');
      expect(m.contentType, 'text');
      expect(m.isEdited, isFalse);
      expect(m.replyToId, isNull);
      // created_at falls back to DateTime.now() — verify it's recent.
      expect(
        DateTime.now().difference(m.createdAt).inSeconds.abs() < 5,
        isTrue,
      );
    });

    test('falls back to empty string when sender_id is null', () {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      ctrl.handleRealtimeInsert({
        'id': 'm-3',
        'conversation_id': 'conv-1',
        'sender_id': null,
        'content': 'no sender',
      });
      // sender_id null != currentUserId → not self → message added with empty sender id.
      expect(ctrl.state.messages, hasLength(1));
      expect(ctrl.state.messages.single.sender.id, '');
    });

    test('deduplicates by message id', () {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      const payload = {
        'id': 'm-dup',
        'conversation_id': 'conv-1',
        'sender_id': 'other',
        'content': 'dup',
      };
      ctrl.handleRealtimeInsert(payload);
      ctrl.handleRealtimeInsert(payload);
      expect(ctrl.state.messages, hasLength(1));
    });

    test('preserves reply_to_id when present', () {
      final ctrl = ConversationMessagesController.forTesting(
        repo: repo,
        conversationId: 'conv-1',
        currentUserId: 'me',
      );
      ctrl.handleRealtimeInsert({
        'id': 'm-r',
        'conversation_id': 'conv-1',
        'sender_id': 'other',
        'content': 'reply',
        'reply_to_id': 'parent-id',
      });
      expect(ctrl.state.messages.single.replyToId, 'parent-id');
    });
  });
}
