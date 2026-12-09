import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import '../../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../../helpers/fake_secure_storage.dart';
import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/screens/conversation_detail_screen.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/core/auth/auth_service.dart';

// ---------------------------------------------------------------------------
// Stubs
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

/// Stub controller that extends ConversationMessagesController using the
/// test-only constructor (no Supabase, no API calls).
class _StubController extends ConversationMessagesController {
  final ConversationMessagesState _stubState;

  _StubController(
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
  Future<void> markAsRead() async {}

  @override
  Future<void> loadMore() async {}

  @override
  Future<void> sendMessage(
    String content, {
    String contentType = 'text',
    String? attachmentFileId,
    String? replyToId,
  }) async {}

  @override
  void dispose() {}
}

Widget _buildScreen({
  String conversationId = 'conv-1',
  bool embedded = false,
  List<Message> messages = const [],
  bool isLoading = false,
}) {
  final state = ConversationMessagesState(
    messages: messages,
    isLoading: isLoading,
    hasMore: false,
  );

  return ProviderScope(
    overrides: [
      syncQueueProvider.overrideWith((ref) {
        final queue = SyncQueueManager(
          storage: FakeSecureStorage(),
          lock: InMemorySyncQueueLock(),
        );
        ref.onDispose(queue.dispose);
        return queue;
      }),
      authProvider.overrideWith(() => _StubAuthNotifier()),
      conversationMessagesStateProvider(conversationId)
          .overrideWith((ref) => Stream.value(state)),
      conversationMessagesProvider(conversationId).overrideWith((ref) {
        final repo = ref.read(messagesRepositoryProvider);
        final ctrl = _StubController(repo, conversationId, state);
        ref.onDispose(() => ctrl.dispose());
        return ctrl;
      }),
    ],
    child: MaterialApp(
      home: embedded
          ? Material(
              child: ConversationDetailScreen(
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

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('ConversationDetailScreen — layout (non-embedded)', () {
    testWidgets('renders without error', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.byType(ConversationDetailScreen), findsOneWidget);
    });

    testWidgets('shows Scaffold in non-embedded mode', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.byType(Scaffold), findsOneWidget);
    });

    testWidgets('shows Conversation AppBar title', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.text('Conversation'), findsOneWidget);
    });

    testWidgets('has message input field', (tester) async {
      await tester.pumpWidget(_buildScreen());
      expect(find.byType(TextField), findsWidgets);
    });
  });

  group('ConversationDetailScreen — embedded mode', () {
    testWidgets('does not show AppBar when embedded', (tester) async {
      await tester.pumpWidget(_buildScreen(embedded: true));
      expect(find.byType(AppBar), findsNothing);
    });

    testWidgets('shows Conversation header text in embedded mode',
        (tester) async {
      await tester.pumpWidget(_buildScreen(embedded: true));
      expect(find.text('Conversation'), findsOneWidget);
    });
  });

  group('ConversationDetailScreen — message display', () {
    testWidgets('shows messages from state', (tester) async {
      final messages = [
        _makeMessage('msg-1', 'First message'),
        _makeMessage('msg-2', 'Second message'),
      ];
      await tester.pumpWidget(_buildScreen(messages: messages));
      await tester.pump();

      expect(find.text('First message'), findsOneWidget);
      expect(find.text('Second message'), findsOneWidget);
    });

    testWidgets('shows empty message list gracefully', (tester) async {
      await tester.pumpWidget(_buildScreen(messages: []));
      await tester.pump();
      expect(find.byType(ConversationDetailScreen), findsOneWidget);
    });
  });

  group('ConversationDetailScreen — message input', () {
    testWidgets('can enter text in message field', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();

      final textField = find.byType(TextField).last;
      await tester.enterText(textField, 'New test message');
      expect(find.text('New test message'), findsOneWidget);
    });

    testWidgets('send button is present', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pump();
      expect(find.byIcon(Icons.send), findsWidgets);
    });
  });
}
