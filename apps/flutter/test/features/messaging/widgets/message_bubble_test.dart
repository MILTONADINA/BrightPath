import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/widgets/message_bubble.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

void main() {
  const sender = MessageSender(id: 'u1', displayName: 'Alice');
  final now = DateTime(2026, 4, 15, 14, 30);

  Message makeMessage({
    String id = 'm1',
    String content = 'Hello!',
    String contentType = 'text',
    bool isEdited = false,
    String? attachmentUrl,
    DateTime? createdAt,
  }) {
    return Message(
      id: id,
      conversationId: 'conv-1',
      sender: sender,
      content: content,
      contentType: contentType,
      isEdited: isEdited,
      attachmentUrl: attachmentUrl,
      createdAt: createdAt ?? now,
    );
  }

  Widget buildWidget(Message message,
      {bool isMe = false, bool isPending = false,}) {
    return MaterialApp(
      home: Scaffold(
        body: MessageBubble(
          message: message,
          isMe: isMe,
          isPending: isPending,
        ),
      ),
    );
  }

  testWidgets('MessageBubble renders', (tester) async {
    await tester.pumpWidget(buildWidget(makeMessage()));
    expect(find.byType(MessageBubble), findsOneWidget);
  });

  testWidgets('shows message content text', (tester) async {
    await tester.pumpWidget(buildWidget(makeMessage(content: 'Good morning')));
    expect(find.text('Good morning'), findsOneWidget);
  });

  testWidgets('shows formatted time', (tester) async {
    await tester
        .pumpWidget(buildWidget(makeMessage(createdAt: now)));
    // 14:30
    expect(find.text('14:30'), findsOneWidget);
  });

  testWidgets('aligns right when isMe is true', (tester) async {
    await tester.pumpWidget(buildWidget(makeMessage(), isMe: true));
    final align = tester.widget<Align>(find.byType(Align).first);
    expect(align.alignment, AlignmentDirectional.centerEnd);
  });

  testWidgets('aligns left when isMe is false', (tester) async {
    await tester.pumpWidget(buildWidget(makeMessage(), isMe: false));
    final align = tester.widget<Align>(find.byType(Align).first);
    expect(align.alignment, AlignmentDirectional.centerStart);
  });

  testWidgets('shows pending spinner when isPending is true', (tester) async {
    await tester.pumpWidget(
        buildWidget(makeMessage(), isMe: true, isPending: true),);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('does not show spinner when isPending is false', (tester) async {
    await tester
        .pumpWidget(buildWidget(makeMessage(), isMe: true, isPending: false));
    expect(find.byType(CircularProgressIndicator), findsNothing);
  });

  testWidgets('shows "edited" label for edited messages', (tester) async {
    await tester.pumpWidget(buildWidget(makeMessage(isEdited: true)));
    expect(find.text('edited'), findsOneWidget);
  });

  testWidgets('does not show "edited" for non-edited messages', (tester) async {
    await tester.pumpWidget(buildWidget(makeMessage(isEdited: false)));
    expect(find.text('edited'), findsNothing);
  });

  group('DateSeparator', () {
    testWidgets('renders with date label', (tester) async {
      final someDate = DateTime(2025, 6, 10);
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: DateSeparator(date: someDate),
          ),
        ),
      );
      expect(find.byType(DateSeparator), findsOneWidget);
    });

    testWidgets('shows "Today" for current date', (tester) async {
      final today = DateTime.now();
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: DateSeparator(date: today),
          ),
        ),
      );
      expect(find.text('Today'), findsOneWidget);
    });

    testWidgets('shows "Yesterday" for previous day', (tester) async {
      final yesterday = DateTime.now().subtract(const Duration(days: 1));
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: DateSeparator(date: yesterday),
          ),
        ),
      );
      expect(find.text('Yesterday'), findsOneWidget);
    });

    testWidgets('shows formatted date for older dates', (tester) async {
      final old = DateTime(2025, 3, 5);
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: DateSeparator(date: old),
          ),
        ),
      );
      expect(find.text('5/3/2025'), findsOneWidget);
    });
  });
}
