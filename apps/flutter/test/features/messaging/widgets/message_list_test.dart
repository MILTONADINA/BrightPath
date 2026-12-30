import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/widgets/message_list.dart';
import 'package:brightpath/features/messaging/widgets/message_bubble.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

void main() {
  final now = DateTime.now();

  Message makeMessage(String id,
      {String content = 'Hello', bool isMe = false,}) {
    return Message(
      id: id,
      conversationId: 'conv-1',
      sender: MessageSender(
        id: isMe ? 'me' : 'u1',
        displayName: isMe ? 'Me' : 'Alice',
      ),
      content: content,
      createdAt: now,
    );
  }

  Widget buildWidget({
    List<Message> messages = const [],
    String currentUserId = 'me',
    bool isLoading = false,
    String? error,
    VoidCallback? onRetry,
    ScrollController? scrollController,
  }) {
    return MaterialApp(
      home: Scaffold(
        body: MessageList(
          messages: messages,
          currentUserId: currentUserId,
          isLoading: isLoading,
          error: error,
          scrollController: scrollController ?? ScrollController(),
          onRetry: onRetry ?? () {},
        ),
      ),
    );
  }

  testWidgets('MessageList renders', (tester) async {
    await tester.pumpWidget(buildWidget());
    expect(find.byType(MessageList), findsOneWidget);
  });

  testWidgets('shows loading spinner when isLoading is true', (tester) async {
    await tester.pumpWidget(buildWidget(isLoading: true));
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('shows error message and retry button when error and no messages',
      (tester) async {
    await tester.pumpWidget(
      buildWidget(
        error: 'Network error',
        messages: [],
      ),
    );
    expect(
      find.text('Could not load messages. Check your connection.'),
      findsOneWidget,
    );
    expect(find.textContaining('Network error'), findsNothing);
    expect(find.text('Retry'), findsOneWidget);
  });

  testWidgets('shows empty state when no messages and not loading',
      (tester) async {
    await tester.pumpWidget(buildWidget());
    expect(find.textContaining('No messages yet'), findsOneWidget);
  });

  testWidgets('shows message bubbles for each message', (tester) async {
    final messages = [
      makeMessage('m1', content: 'First message'),
      makeMessage('m2', content: 'Second message'),
    ];
    await tester.pumpWidget(buildWidget(messages: messages));
    expect(find.text('First message'), findsOneWidget);
    expect(find.text('Second message'), findsOneWidget);
  });

  testWidgets('calls onRetry when retry button tapped', (tester) async {
    bool retried = false;
    await tester.pumpWidget(
      buildWidget(
        error: 'Server down',
        messages: [],
        onRetry: () => retried = true,
      ),
    );
    await tester.tap(find.text('Retry'));
    await tester.pump();
    expect(retried, isTrue);
  });

  testWidgets('shows date separator for first message', (tester) async {
    final messages = [
      makeMessage('m1', content: 'Hi there'),
    ];
    await tester.pumpWidget(buildWidget(messages: messages));
    // DateSeparator should appear before first message
    expect(find.byType(DateSeparator), findsOneWidget);
  });

  testWidgets('pending message id starting with pending_ shows spinner',
      (tester) async {
    final messages = [
      Message(
        id: 'pending_123',
        conversationId: 'conv-1',
        sender: const MessageSender(id: 'me'),
        content: 'Sending...',
        createdAt: now,
      ),
    ];
    await tester.pumpWidget(
      buildWidget(messages: messages, currentUserId: 'me'),
    );
    // CircularProgressIndicator from pending spinner in MessageBubble
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });
}
