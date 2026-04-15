import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/widgets/conversation_tile.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

void main() {
  final _now = DateTime.now();

  Conversation _makeConversation({
    String id = 'conv-1',
    String? title,
    int unreadCount = 0,
    Message? lastMessage,
    List<ConversationParticipant> participants = const [],
  }) {
    return Conversation(
      id: id,
      title: title,
      unreadCount: unreadCount,
      participants: participants,
      lastMessage: lastMessage,
      lastMessageAt: lastMessage != null ? _now : null,
      createdAt: _now,
    );
  }

  Message _makeMessage(String content) => Message(
        id: 'm1',
        conversationId: 'conv-1',
        sender: const MessageSender(id: 'u1', displayName: 'Alice'),
        content: content,
        createdAt: _now,
      );

  Widget _buildWidget(
    Conversation conv, {
    String currentUserId = 'u2',
    bool isSelected = false,
    VoidCallback? onTap,
  }) {
    return MaterialApp(
      home: Scaffold(
        body: ConversationTile(
          conversation: conv,
          currentUserId: currentUserId,
          isSelected: isSelected,
          onTap: onTap ?? () {},
        ),
      ),
    );
  }

  testWidgets('ConversationTile renders', (tester) async {
    await tester.pumpWidget(_buildWidget(_makeConversation(title: 'Team Chat')));
    expect(find.byType(ConversationTile), findsOneWidget);
  });

  testWidgets('shows conversation title when set', (tester) async {
    await tester.pumpWidget(
        _buildWidget(_makeConversation(title: 'Parent Group')));
    expect(find.text('Parent Group'), findsOneWidget);
  });

  testWidgets('shows other participant name for direct conversation',
      (tester) async {
    final participants = [
      ConversationParticipant(
          userId: 'u1', displayName: 'Alice Mwangi', joinedAt: _now),
      ConversationParticipant(
          userId: 'u2', displayName: 'Bob Teacher', joinedAt: _now),
    ];
    final conv = _makeConversation(participants: participants);
    await tester.pumpWidget(_buildWidget(conv, currentUserId: 'u2'));
    expect(find.text('Alice Mwangi'), findsOneWidget);
  });

  testWidgets('shows last message content when present', (tester) async {
    final conv = _makeConversation(lastMessage: _makeMessage('Hello there!'));
    await tester.pumpWidget(_buildWidget(conv));
    expect(find.text('Hello there!'), findsOneWidget);
  });

  testWidgets('shows "No messages yet" when no last message', (tester) async {
    await tester.pumpWidget(_buildWidget(_makeConversation(title: 'New Chat')));
    expect(find.text('No messages yet'), findsOneWidget);
  });

  testWidgets('shows unread badge when unreadCount > 0', (tester) async {
    final conv = _makeConversation(
        title: 'Chat', unreadCount: 3, lastMessage: _makeMessage('Hi'));
    await tester.pumpWidget(_buildWidget(conv));
    expect(find.text('3'), findsOneWidget);
  });

  testWidgets('does not show unread badge when unreadCount is 0',
      (tester) async {
    final conv = _makeConversation(
        title: 'Chat', unreadCount: 0, lastMessage: _makeMessage('Hi'));
    await tester.pumpWidget(_buildWidget(conv));
    expect(find.text('0'), findsNothing);
  });

  testWidgets('calls onTap when tapped', (tester) async {
    bool tapped = false;
    final conv = _makeConversation(title: 'Chat');
    await tester.pumpWidget(_buildWidget(conv, onTap: () => tapped = true));
    await tester.tap(find.byType(ListTile));
    await tester.pump();
    expect(tapped, isTrue);
  });

  testWidgets('shows CircleAvatar with initials', (tester) async {
    await tester.pumpWidget(
        _buildWidget(_makeConversation(title: 'Parent Meeting')));
    expect(find.byType(CircleAvatar), findsOneWidget);
    // Title "Parent Meeting" → initials "PM"
    expect(find.text('PM'), findsOneWidget);
  });
}
