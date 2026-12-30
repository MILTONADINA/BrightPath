import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/widgets/message_input.dart';

void main() {
  Widget buildWidget({
    TextEditingController? controller,
    bool isSending = false,
    VoidCallback? onSend,
    VoidCallback? onAttachmentTap,
    bool attachmentActive = false,
  }) {
    return MaterialApp(
      home: Scaffold(
        body: MessageInput(
          controller: controller ?? TextEditingController(),
          isSending: isSending,
          onSend: onSend ?? () {},
          onAttachmentTap: onAttachmentTap ?? () {},
          attachmentActive: attachmentActive,
        ),
      ),
    );
  }

  testWidgets('MessageInput renders', (tester) async {
    await tester.pumpWidget(buildWidget());
    expect(find.byType(MessageInput), findsOneWidget);
  });

  testWidgets('shows text field with hint "Type a message..."', (tester) async {
    await tester.pumpWidget(buildWidget());
    expect(find.widgetWithText(TextField, 'Type a message...'), findsOneWidget);
  });

  testWidgets('shows send button', (tester) async {
    await tester.pumpWidget(buildWidget());
    expect(find.byType(IconButton), findsWidgets);
    expect(find.byIcon(Icons.send), findsOneWidget);
  });

  testWidgets('shows attachment icon when not active', (tester) async {
    await tester.pumpWidget(buildWidget(attachmentActive: false));
    expect(find.byIcon(Icons.attach_file), findsOneWidget);
  });

  testWidgets('shows close icon when attachment is active', (tester) async {
    await tester.pumpWidget(buildWidget(attachmentActive: true));
    expect(find.byIcon(Icons.close), findsOneWidget);
  });

  testWidgets('send button is disabled while sending', (tester) async {
    bool tapped = false;
    await tester.pumpWidget(
      buildWidget(
        isSending: true,
        onSend: () => tapped = true,
      ),
    );
    // The IconButton.filled with null onPressed is disabled
    final buttons = tester.widgetList<IconButton>(find.byType(IconButton));
    final sendBtn = buttons.last; // send button is last
    expect(sendBtn.onPressed, isNull);
    expect(tapped, isFalse);
  });

  testWidgets('shows spinner inside send button while sending', (tester) async {
    await tester.pumpWidget(buildWidget(isSending: true));
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('calls onSend when send button tapped', (tester) async {
    bool sent = false;
    await tester.pumpWidget(buildWidget(onSend: () => sent = true));
    // Tap the send icon button
    await tester.tap(find.byIcon(Icons.send));
    await tester.pump();
    expect(sent, isTrue);
  });

  testWidgets('calls onAttachmentTap when attachment button tapped',
      (tester) async {
    bool tapped = false;
    await tester.pumpWidget(
      buildWidget(onAttachmentTap: () => tapped = true),
    );
    await tester.tap(find.byIcon(Icons.attach_file));
    await tester.pump();
    expect(tapped, isTrue);
  });

  testWidgets('text field reflects controller value', (tester) async {
    final ctrl = TextEditingController(text: 'Draft message');
    await tester.pumpWidget(buildWidget(controller: ctrl));
    expect(find.text('Draft message'), findsOneWidget);
  });

  testWidgets('paste is capped at the backend 10000-character contract',
      (tester) async {
    final controller = TextEditingController();
    addTearDown(controller.dispose);
    await tester.pumpWidget(buildWidget(controller: controller));
    final field = tester.widget<TextField>(find.byType(TextField));
    expect(field.maxLength, 10000);
    expect(field.maxLengthEnforcement, MaxLengthEnforcement.enforced);

    final oversized = 'message-boundary:'.padRight(10001, 'x');
    await tester.enterText(find.byType(TextField), oversized);

    expect(controller.text, oversized.substring(0, 10000));
    expect(controller.text, hasLength(10000));
  });
}
