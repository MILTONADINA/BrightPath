// integration_test/messaging_flow_test.dart
//
// E2E-FLUTTER-MSG: Verifies the conversations list renders on mobile,
// displays items from the provider, and that the conversation detail
// screen composes with an input field + send affordance.
//
// Mirrors the stub patterns in
// test/features/messaging/screens/messages_screen_test_helpers.dart
// and conversation_detail_screen_test.dart. Exposes
// [runMessagingFlowTests] for reuse from test/integration/.

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:brightpath/features/messaging/screens/conversation_detail_screen.dart';
import 'package:brightpath/features/messaging/screens/messages_screen.dart';

import 'helpers/fake_secure_storage.dart';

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

class _StubConversationsNotifier extends ConversationsNotifier {
  final List<Conversation> _seed;
  _StubConversationsNotifier(this._seed);

  @override
  Future<List<Conversation>> build() => Future.value(_seed);
}

Conversation _makeConv(String id, String title) => Conversation(
      id: id,
      title: title,
      createdAt: _now,
    );

Message _makeMessage(String id, String content) => Message(
      id: id,
      conversationId: 'conv-1',
      sender: const MessageSender(id: 'user-other', displayName: 'Bob'),
      content: content,
      createdAt: _now,
    );

class _StubController extends ConversationMessagesController {
  final ConversationMessagesState _stubState;
  final List<String> sentMessages = [];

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
  }) async {
    sentMessages.add(content);
  }

  @override
  void dispose() {}
}

// ---------------------------------------------------------------------------
// Harness builders
// ---------------------------------------------------------------------------
Widget _buildListHarness(List<Conversation> conversations) {
  return ProviderScope(
    overrides: [
      authProvider.overrideWith(_StubAuthNotifier.new),
      conversationsProvider
          .overrideWith(() => _StubConversationsNotifier(conversations)),
    ],
    child: const MaterialApp(home: MessagesScreen()),
  );
}

Widget _buildDetailHarness({
  required List<Message> messages,
  _StubController? controllerRef,
}) {
  final state = ConversationMessagesState(
    messages: messages,
    isLoading: false,
    hasMore: false,
  );
  const conversationId = 'conv-1';

  return ProviderScope(
    overrides: [
      // The custody notice reads the retained-intent queue.
      syncQueueProvider.overrideWith((ref) {
        final queue = SyncQueueManager(storage: FakeSecureStorage());
        ref.onDispose(queue.dispose);
        return queue;
      }),
      authProvider.overrideWith(_StubAuthNotifier.new),
      conversationMessagesStateProvider(conversationId)
          .overrideWith((ref) => Stream.value(state)),
      conversationMessagesProvider(conversationId).overrideWith((ref) {
        final repo = ref.read(messagesRepositoryProvider);
        final ctrl = controllerRef ?? _StubController(repo, conversationId, state);
        ref.onDispose(() => ctrl.dispose());
        return ctrl;
      }),
    ],
    child: const MaterialApp(
      home: ConversationDetailScreen(conversationId: conversationId),
    ),
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
/// Registers the E2E-FLUTTER-MSG test groups (list + detail).
void runMessagingFlowTests() {
  group('E2E-FLUTTER-MSG — conversations list', () {
    testWidgets('list renders with AppBar and compose FAB on mobile',
        (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(_buildListHarness(const []));
      await tester.pumpAndSettle();

      expect(find.text('Messages'), findsOneWidget);
      expect(find.byType(FloatingActionButton), findsOneWidget);
    });

    testWidgets('list displays seeded conversations', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      final conversations = [
        _makeConv('c1', 'Parent — Alice'),
        _makeConv('c2', 'Staff Room'),
      ];

      await tester.pumpWidget(_buildListHarness(conversations));
      await tester.pumpAndSettle();

      expect(find.text('Parent — Alice'), findsOneWidget);
      expect(find.text('Staff Room'), findsOneWidget);
    });
  });

  group('E2E-FLUTTER-MSG — conversation detail', () {
    testWidgets('detail screen renders existing messages and input field',
        (tester) async {
      await tester.pumpWidget(_buildDetailHarness(messages: [
        _makeMessage('m1', 'Hello there'),
        _makeMessage('m2', 'How are you?'),
      ],),);
      await tester.pumpAndSettle();

      expect(find.text('Conversation'), findsOneWidget);
      expect(find.text('Hello there'), findsOneWidget);
      expect(find.text('How are you?'), findsOneWidget);
      expect(find.byType(TextField), findsWidgets);
      expect(find.byIcon(Icons.send), findsWidgets);
    });

    testWidgets('entering a message into the input updates the field',
        (tester) async {
      await tester.pumpWidget(_buildDetailHarness(messages: const []));
      await tester.pumpAndSettle();

      final input = find.byType(TextField).last;
      await tester.enterText(input, 'Morning, will be a bit late today');
      await tester.pump();

      expect(
        find.text('Morning, will be a bit late today'),
        findsOneWidget,
      );
    });
  });
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  runMessagingFlowTests();
}
