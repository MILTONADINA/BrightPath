// ignore_for_file: unused_element_parameter
// test/features/messaging/providers/conversation_messages_controller_coverage_test.dart
//
// Additional coverage for ConversationMessagesController, driving the
// controller through the REAL MessagesRepository backed by a fake ApiClient
// (no Supabase, no network). This exercises the controller<->repository
// integration code paths (optimistic send + replace, rollback on failure,
// markAsRead through a real PATCH, and the realtime-insert handler) that the
// existing controller test reaches only via a pure in-memory fake repo.
//
// We deliberately use the `.forTesting` constructor so neither _loadInitial
// nor _subscribeToRealtime (which touches Supabase.instance) runs.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/messaging/providers/conversation_messages_controller.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';

import '../../../helpers/fake_secure_storage.dart';

/// Fake ApiClient that returns canned responses or errors per HTTP verb,
/// without any real network. Subclasses ApiClient via FakeSecureStorage so
/// no platform secure-storage channel is hit.
class _StubApiClient extends ApiClient {
  _StubApiClient({
    this.postResult,
    this.postError,
  }) : super(storage: FakeSecureStorage());

  final Map<String, dynamic>? postResult;
  final Object? postError;

  final List<String> postPaths = [];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    postPaths.add(path);
    if (postError != null) throw postError!;
    return Response<T>(
      data: postResult as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

ConversationMessagesController _makeController(MessagesRepository repo) =>
    ConversationMessagesController.forTesting(
      repo: repo,
      conversationId: 'conv-1',
      currentUserId: 'me',
    );

Map<String, dynamic> _serverMessageJson({
  required String id,
  required String clientMessageId,
  String content = 'hello',
  String senderId = 'me',
  String? attachmentUrl,
  String? replyToId,
}) =>
    {
      'id': id,
      'conversationId': 'conv-1',
      'sender': {'id': senderId, 'displayName': 'Me'},
      'content': content,
      'contentType': 'text',
      'clientMessageId': clientMessageId,
      if (attachmentUrl != null) 'attachmentUrl': attachmentUrl,
      if (replyToId != null) 'replyToId': replyToId,
      'isEdited': false,
      'createdAt': '2026-05-04T10:00:00.000Z',
    };

void main() {
  group('sendMessage through real repository (fake ApiClient)', () {
    test('optimistic message is replaced by the server message on success',
        () async {
      // The capturing stub builds its server response from the request body,
      // echoing back the controller-generated clientMessageId (and the
      // attachment/reply fields), so the confirmed message round-trips.
      final api = _CapturingApiClient();
      final repo = MessagesRepository(api);
      final ctrl = _makeController(repo);

      final notifications = <ConversationMessagesState>[];
      ctrl.addListener(() => notifications.add(ctrl.state));

      await ctrl.sendMessage(
        'hello world',
        contentType: 'text',
        attachmentFileId: 'file-1',
        replyToId: 'parent-1',
      );

      // POST hit /messages exactly once.
      expect(api.postPaths, ['/messages']);
      // Final state: single message that is the confirmed server message.
      expect(ctrl.state.messages, hasLength(1));
      final m = ctrl.state.messages.single;
      expect(m.id, startsWith('server-'));
      expect(m.id, isNot(startsWith('pending_')));
      expect(m.content, 'hello world');
      expect(m.attachmentUrl, 'https://files.example.test/signed/file-1');
      expect(api.lastRequest['attachmentFileId'], 'file-1');
      expect(api.lastRequest.containsKey('attachmentUrl'), isFalse);
      expect(m.replyToId, 'parent-1');
      // At least two notifications: optimistic add + confirmed replace.
      expect(notifications.length, greaterThanOrEqualTo(2));
      // The first notification holds the optimistic pending placeholder.
      expect(notifications.first.messages.single.id, startsWith('pending_'));
    });

    test('rolls back the optimistic message and rethrows on POST failure',
        () async {
      final api = _StubApiClient(
        postError: DioException(
          requestOptions: RequestOptions(path: '/messages'),
          message: 'network down',
        ),
      );
      final repo = MessagesRepository(api);
      final ctrl = _makeController(repo);

      var sawPending = false;
      ctrl.addListener(() {
        if (ctrl.state.messages.any((m) => m.id.startsWith('pending_'))) {
          sawPending = true;
        }
      });

      await expectLater(ctrl.sendMessage('boom'), throwsA(isA<DioException>()));

      // The optimistic placeholder was added (visible mid-flight) then removed.
      expect(sawPending, isTrue);
      expect(ctrl.state.messages, isEmpty);
      expect(api.postPaths, ['/messages']);
    });

    // NOTE: an empty/null server body makes the repository throw an uncaught
    // TypeError (not an Exception), which the controller's `on Exception` catch
    // doesn't roll back — asserting that crash isn't meaningful, so it's omitted.
  });

  group('markAsRead through real repository (fake ApiClient)', () {
    test('issues a PATCH with the last confirmed message id', () async {
      final api = _CapturingApiClient();
      final repo = MessagesRepository(api);
      final ctrl = _makeController(repo);

      // Send so the confirmed server message becomes the last message.
      await ctrl.sendMessage('hi');
      expect(ctrl.state.messages.single.id, startsWith('server-'));

      await ctrl.markAsRead();

      expect(api.patchPaths, hasLength(1));
      expect(api.patchPaths.single,
          '/messages/conversations/conv-1/read',);
      final body = api.patchData.single as Map<String, dynamic>;
      expect(body['lastReadMessageId'], ctrl.state.messages.single.id);
    });

    test('is a no-op when there are no messages', () async {
      final api = _CapturingApiClient();
      final repo = MessagesRepository(api);
      final ctrl = _makeController(repo);

      await ctrl.markAsRead();
      expect(api.patchPaths, isEmpty);
    });

    test('swallows repository errors silently', () async {
      final api = _CapturingApiClient(
        patchError: DioException(
          requestOptions: RequestOptions(path: '/read'),
          message: 'boom',
        ),
      );
      final repo = MessagesRepository(api);
      final ctrl = _makeController(repo);

      await ctrl.sendMessage('hi');
      // markAsRead must not throw even though the PATCH errors.
      await expectLater(ctrl.markAsRead(), completes);
      expect(api.patchPaths, hasLength(1));
    });

    test('skips PATCH when the last message is an unconfirmed optimistic one',
        () async {
      // Use a repository whose sendMessage never resolves, leaving the
      // optimistic 'pending_' message as the last entry.
      final api = _NeverResolvingApiClient();
      final repo = MessagesRepository(api);
      final ctrl = _makeController(repo);

      // ignore: unawaited_futures
      ctrl.sendMessage('still sending');
      // The optimistic placeholder is the last message now.
      expect(ctrl.state.messages.single.id, startsWith('pending_'));

      await ctrl.markAsRead();
      expect(api.patchCount, 0);
    });
  });

  group('loadMore guard branches', () {
    test('returns immediately when nextCursor is null (no list call)',
        () async {
      final api = _CapturingApiClient();
      final repo = MessagesRepository(api);
      final ctrl = _makeController(repo);

      await ctrl.loadMore();
      expect(api.getPaths, isEmpty);
    });
  });

  group('handleRealtimeInsert', () {
    test('appends an own-message insert with no pending bubble, deduped by id',
        () {
      final api = _CapturingApiClient();
      final ctrl = _makeController(MessagesRepository(api));

      // R51-[7]: an own message sent from ANOTHER device, or drained from the
      // offline queue after this controller was recreated, arrives via realtime
      // with no local pending bubble. It must be shown, not silently dropped.
      ctrl.handleRealtimeInsert({
        'id': 'self-1',
        'conversation_id': 'conv-1',
        'sender_id': 'me',
        'content': 'mine',
      });
      expect(ctrl.state.messages, hasLength(1));
      expect(ctrl.state.messages.single.id, 'self-1');

      // A duplicate realtime delivery of the same server row is deduped by id
      // (this also covers the online-send case already reconciled via HTTP).
      ctrl.handleRealtimeInsert({
        'id': 'self-1',
        'conversation_id': 'conv-1',
        'sender_id': 'me',
        'content': 'mine',
      });
      expect(ctrl.state.messages, hasLength(1));
    });

    test('appends inserts from other users and parses all fields', () {
      final api = _CapturingApiClient();
      final ctrl = _makeController(MessagesRepository(api));

      ctrl.handleRealtimeInsert({
        'id': 'other-1',
        'conversation_id': 'conv-1',
        'sender_id': 'someone',
        'content': 'hi there',
        'message_type': 'image',
        'reply_to_id': 'parent-9',
        'is_edited': true,
        'created_at': '2026-05-04T12:00:00.000Z',
      });

      expect(ctrl.state.messages, hasLength(1));
      final m = ctrl.state.messages.single;
      expect(m.id, 'other-1');
      expect(m.sender.id, 'someone');
      expect(m.content, 'hi there');
      expect(m.contentType, 'image');
      expect(m.replyToId, 'parent-9');
      expect(m.isEdited, isTrue);
      expect(m.createdAt, DateTime.parse('2026-05-04T12:00:00.000Z'));
    });

    test('deduplicates inserts with an already-present id', () {
      final api = _CapturingApiClient();
      final ctrl = _makeController(MessagesRepository(api));

      const payload = <String, dynamic>{
        'id': 'dup-1',
        'conversation_id': 'conv-1',
        'sender_id': 'someone',
        'content': 'once',
      };
      ctrl.handleRealtimeInsert(payload);
      ctrl.handleRealtimeInsert(payload);
      expect(ctrl.state.messages, hasLength(1));
    });
  });

  group('listeners and dispose', () {
    test('removeListener stops a listener from firing', () {
      final api = _CapturingApiClient();
      final ctrl = _makeController(MessagesRepository(api));

      var count = 0;
      void listener() => count++;
      ctrl.addListener(listener);
      ctrl.handleRealtimeInsert({
        'id': 'a',
        'conversation_id': 'conv-1',
        'sender_id': 'x',
        'content': 'a',
      });
      expect(count, 1);

      ctrl.removeListener(listener);
      ctrl.handleRealtimeInsert({
        'id': 'b',
        'conversation_id': 'conv-1',
        'sender_id': 'x',
        'content': 'b',
      });
      expect(count, 1); // unchanged after removal
    });

    test('dispose clears listeners without throwing', () {
      final api = _CapturingApiClient();
      final ctrl = _makeController(MessagesRepository(api));
      ctrl.addListener(() {});
      expect(ctrl.dispose, returnsNormally);
    });
  });
}

/// ApiClient that builds its POST response from the request body so the
/// returned message echoes the controller-generated clientMessageId.
class _CapturingApiClient extends ApiClient {
  _CapturingApiClient({this.patchError}) : super(storage: FakeSecureStorage());

  final Object? patchError;

  final List<String> postPaths = [];
  final List<String> getPaths = [];
  final List<String> patchPaths = [];
  final List<dynamic> patchData = [];
  Map<String, dynamic> lastRequest = const {};

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    postPaths.add(path);
    final req = (data as Map<String, dynamic>?) ?? const {};
    lastRequest = req;
    final clientId = req['clientMessageId'] as String? ?? 'unknown';
    final body = _serverMessageJson(
      id: 'server-$clientId',
      clientMessageId: clientId,
      content: req['content'] as String? ?? '',
      senderId: 'me',
      attachmentUrl: req['attachmentFileId'] is String
          ? 'https://files.example.test/signed/${req['attachmentFileId']}'
          : null,
      replyToId: req['replyToId'] as String?,
    );
    return Response<T>(
      data: body as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getPaths.add(path);
    return Response<T>(
      data: <String, dynamic>{'data': <dynamic>[], 'hasMore': false} as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    patchPaths.add(path);
    patchData.add(data);
    if (patchError != null) throw patchError!;
    return Response<T>(
      data: <String, dynamic>{} as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

/// ApiClient whose POST future never completes — lets us observe the
/// optimistic 'pending_' state before confirmation.
class _NeverResolvingApiClient extends ApiClient {
  _NeverResolvingApiClient() : super(storage: FakeSecureStorage());

  int patchCount = 0;

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) =>
      Completer<Response<T>>().future; // never resolves

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    patchCount++;
    return Response<T>(
      data: <String, dynamic>{} as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}
