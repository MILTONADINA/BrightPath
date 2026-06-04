import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/screens/conversation_detail_screen.dart';
import 'package:brightpath/features/messaging/screens/conversation_detail_body.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/core/auth/auth_service.dart';

// ---------------------------------------------------------------------------
// Stubs
//
// This file targets the branches NOT already exercised by
// conversation_detail_screen_test.dart and
// conversation_detail_screen_coverage_test.dart:
//   * _onScroll -> loadMore() when scrolled near the top
//   * _sendMessage early-return via the _isSending re-entrancy guard
//   * _sendImageMessage early-return via the _isSending re-entrancy guard
//   * the `asyncMessagesState.value ?? const ConversationMessagesState()`
//     fallback when the state stream has not emitted a value yet
// ---------------------------------------------------------------------------

final _now = DateTime.now();

class _StubAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
      );
}

Message _makeMessage(String id, String content) => Message(
      id: id,
      conversationId: 'conv-1',
      sender: const MessageSender(id: 'user-other', displayName: 'Bob'),
      content: content,
      createdAt: _now,
    );

/// Controller stub whose [sendMessage] blocks on a [Completer] so the screen
/// stays in its `_isSending == true` state. This lets the re-entrancy guards in
/// `_sendMessage` and `_sendImageMessage` be exercised: a second invocation
/// while the first send is still in flight must return early without calling
/// the controller again.
class _BlockingController extends ConversationMessagesController {
  final ConversationMessagesState _stubState;
  final Completer<void> gate = Completer<void>();

  int sendCount = 0;
  int loadMoreCount = 0;
  int markAsReadCount = 0;
  final List<String?> sentContentTypes = [];

  _BlockingController(
    MessagesRepository repo,
    String conversationId,
    this._stubState,
  ) : super.forTesting(
          repo: repo,
          conversationId: conversationId,
          currentUserId: 'user-self',
        );

  @override
  ConversationMessagesState get state => _stubState;

  @override
  Future<void> markAsRead() async {
    markAsReadCount++;
  }

  @override
  Future<void> loadMore() async {
    loadMoreCount++;
  }

  @override
  Future<void> sendMessage(
    String content, {
    String contentType = 'text',
    String? attachmentUrl,
    String? replyToId,
  }) async {
    sendCount++;
    sentContentTypes.add(contentType);
    // Block forever (until the gate is completed by the test) so the screen
    // keeps _isSending == true while we attempt a second send.
    await gate.future;
  }

  @override
  void dispose() {}
}

class _Harness {
  late _BlockingController controller;
}

/// Build a screen wired to a [_BlockingController]. [stateStream] is what the
/// reactive state provider emits; pass a never-emitting stream to exercise the
/// `?? const ConversationMessagesState()` fallback.
Widget _buildScreen(
  _Harness harness, {
  String conversationId = 'conv-1',
  bool embedded = false,
  List<Message> messages = const [],
  bool hasMore = true,
  Stream<ConversationMessagesState>? stateStream,
}) {
  final state = ConversationMessagesState(
    messages: messages,
    isLoading: false,
    hasMore: hasMore,
  );

  return ProviderScope(
    overrides: [
      authProvider.overrideWith(() => _StubAuthNotifier()),
      conversationMessagesStateProvider(conversationId)
          .overrideWith((ref) => stateStream ?? Stream.value(state)),
      conversationMessagesProvider(conversationId).overrideWith((ref) {
        final repo = ref.read(messagesRepositoryProvider);
        final ctrl = _BlockingController(repo, conversationId, state);
        harness.controller = ctrl;
        ref.onDispose(() => ctrl.dispose());
        return ctrl;
      }),
    ],
    child: MaterialApp(
      home: embedded
          ? Scaffold(
              body: ConversationDetailScreen(
                conversationId: conversationId,
                embedded: embedded,
              ),
            )
          : ConversationDetailScreen(
              conversationId: conversationId,
              embedded: embedded,
            ),
    ),
  );
}

ConversationDetailBody _body(WidgetTester tester) =>
    tester.widget<ConversationDetailBody>(find.byType(ConversationDetailBody));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('ConversationDetailScreen — scroll-driven loadMore', () {
    testWidgets('scrolling near the top triggers loadMore()', (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final harness = _Harness();
      // Enough messages to make the ListView genuinely scrollable.
      final messages = List.generate(
        40,
        (i) => _makeMessage('m$i', 'Message number $i'),
      );
      await tester.pumpWidget(_buildScreen(harness, messages: messages));
      await tester.pump();

      final scrollController = _body(tester).scrollController;
      expect(scrollController.hasClients, isTrue);

      // Move away from the top, then back near it so a scroll notification
      // fires while pixels <= minScrollExtent + 100 (the loadMore trigger).
      scrollController.jumpTo(300);
      await tester.pump();
      final before = harness.controller.loadMoreCount;

      scrollController.jumpTo(40); // 40 <= 0 + 100 -> near top
      await tester.pump();

      expect(harness.controller.loadMoreCount, greaterThan(before));
    });
  });

  group('ConversationDetailScreen — send re-entrancy guard', () {
    testWidgets(
        'second _sendMessage while first is in flight returns early '
        '(guarded by _isSending)', (tester) async {
      final harness = _Harness();
      await tester.pumpWidget(_buildScreen(harness));
      await tester.pump();

      // First send: enter text and tap. sendMessage blocks on the gate, so the
      // screen stays in _isSending == true.
      await tester.enterText(find.byType(TextField).last, 'first message');
      await tester.tap(find.byIcon(Icons.send));
      await tester.pump();
      expect(harness.controller.sendCount, 1);

      // The send button is now disabled + shows a spinner, so we re-enter text
      // and invoke onSend directly to reach _sendMessage with non-empty text.
      // The _isSending guard must short-circuit before calling the controller.
      await tester.enterText(find.byType(TextField).last, 'second message');
      _body(tester).onSend();
      await tester.pump();
      expect(harness.controller.sendCount, 1);

      // Let the blocked first send complete so teardown is clean.
      harness.controller.gate.complete();
      await tester.pump();
    });
  });

  group('ConversationDetailScreen — image send re-entrancy guard', () {
    testWidgets(
        'second onImageUploaded while first is in flight returns early '
        '(guarded by _isSending)', (tester) async {
      final harness = _Harness();
      await tester.pumpWidget(_buildScreen(harness));
      await tester.pump();

      // First image upload: starts a send that blocks on the gate.
      _body(tester).onImageUploaded('https://cdn.example/a.png');
      await tester.pump();
      expect(harness.controller.sendCount, 1);
      expect(harness.controller.sentContentTypes.single, 'image');

      // Second image upload while the first is still sending — must be guarded.
      _body(tester).onImageUploaded('https://cdn.example/b.png');
      await tester.pump();
      expect(harness.controller.sendCount, 1);

      harness.controller.gate.complete();
      await tester.pump();
    });
  });

  group('ConversationDetailScreen — async state fallback', () {
    testWidgets(
        'uses const ConversationMessagesState() when the state stream has '
        'not emitted yet', (tester) async {
      final harness = _Harness();
      // A StreamController whose stream never emits keeps asyncMessagesState in
      // the loading state with a null .value, forcing the `?? const
      // ConversationMessagesState()` fallback (which has isLoading == true).
      final sc = StreamController<ConversationMessagesState>();
      addTearDown(sc.close);

      await tester.pumpWidget(
        _buildScreen(harness, stateStream: sc.stream),
      );
      await tester.pump();

      // Fallback state has isLoading == true -> MessageList shows a spinner,
      // and the body still renders with an empty messages fallback.
      final body = _body(tester);
      expect(body.messagesState.messages, isEmpty);
      expect(body.messagesState.isLoading, isTrue);
      expect(find.byType(CircularProgressIndicator), findsWidgets);
    });
  });
}
