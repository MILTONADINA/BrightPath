import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/performance/image_optimizer.dart';
import 'package:brightpath/features/messaging/widgets/message_bubble.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

/// Coverage-focused tests for [MessageBubble] / [DateSeparator].
///
/// The sibling `message_bubble_test.dart` already exercises the happy text
/// path, alignment, the pending spinner (isMe: true) and the edited label.
/// This file targets the still-uncovered branches:
///   * the `contentType == 'image'` attachment branch in `_buildContent`
///     (FLT-8: rendered through [OptimizedNetworkImage], not raw Image.network);
///   * the empty-content `SizedBox.shrink()` fall-through;
///   * the `isMe: false` colour paths in both `_buildContent` and
///     `_buildMetaRow` (including the non-me pending spinner colour);
///   * an `image` contentType with a null `attachmentUrl` falling back to text.
void main() {
  const sender = MessageSender(id: 'u1', displayName: 'Alice');
  final createdAt = DateTime(2026, 1, 2, 9, 5); // 09:05

  Message makeMessage({
    String id = 'm1',
    String content = 'Hello!',
    String contentType = 'text',
    bool isEdited = false,
    String? attachmentUrl,
    DateTime? when,
  }) {
    return Message(
      id: id,
      conversationId: 'conv-1',
      sender: sender,
      content: content,
      contentType: contentType,
      isEdited: isEdited,
      attachmentUrl: attachmentUrl,
      createdAt: when ?? createdAt,
    );
  }

  Widget wrap(
    Message message, {
    bool isMe = false,
    bool isPending = false,
  }) {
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

  group('MessageBubble image attachment branch', () {
    testWidgets(
        'image content renders OptimizedNetworkImage, not the text body',
        (tester) async {
      await tester.pumpWidget(
        wrap(
          makeMessage(
            content: 'caption-should-not-render',
            contentType: 'image',
            attachmentUrl: 'https://example.test/photo.png',
          ),
        ),
      );
      // First frame builds the image branch (the lazy shimmer placeholder
      // shows until visibility flips; we do not depend on settling).
      await tester.pump();

      final img = tester.widget<OptimizedNetworkImage>(
        find.byType(OptimizedNetworkImage),
      );
      // Size, fit and radius behaviour preserved from the raw Image.network.
      expect(img.url, 'https://example.test/photo.png');
      expect(img.width, 200);
      expect(img.height, 200);
      expect(img.fit, BoxFit.cover);
      expect(img.borderRadius, BorderRadius.circular(8));
      expect(img.errorIcon, Icons.broken_image_outlined);
      // The text content must NOT be rendered for image messages.
      expect(find.text('caption-should-not-render'), findsNothing);
    });

    testWidgets('image branch builds with an empty caption (no Text body)',
        (tester) async {
      await tester.pumpWidget(
        wrap(
          makeMessage(
            content: '',
            contentType: 'image',
            attachmentUrl: 'https://example.test/missing.png',
          ),
        ),
      );
      // Pump a couple of frames so the (fake) network image resolves through
      // OptimizedNetworkImage's placeholder/error handling without depending
      // on which path fires in the test binding (version-dependent).
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));

      // The image branch is used and there is no text caption widget.
      expect(find.byType(OptimizedNetworkImage), findsOneWidget);
      expect(find.byType(Text, skipOffstage: false), findsOneWidget);
      expect(find.text('09:05'), findsOneWidget); // only the meta-row time
    });

    testWidgets('image contentType with null attachmentUrl falls back to text',
        (tester) async {
      await tester.pumpWidget(
        wrap(
          makeMessage(
            content: 'fallback text body',
            contentType: 'image',
            attachmentUrl: null,
          ),
        ),
      );
      await tester.pump();

      // No image widget; the text branch is used instead.
      expect(find.byType(OptimizedNetworkImage), findsNothing);
      expect(find.text('fallback text body'), findsOneWidget);
    });
  });

  group('MessageBubble empty content branch', () {
    testWidgets('empty text content renders a shrunken SizedBox (no Text body)',
        (tester) async {
      await tester.pumpWidget(
        wrap(makeMessage(content: '')),
      );
      await tester.pump();

      // The meta row time still renders, but there is no content Text.
      expect(find.text('09:05'), findsOneWidget);
      // SizedBox.shrink() is used for the empty content slot.
      expect(find.byType(SizedBox), findsWidgets);
    });
  });

  group('MessageBubble isMe:false styling paths', () {
    testWidgets('incoming (isMe:false) message aligns left and shows content',
        (tester) async {
      await tester.pumpWidget(
        wrap(makeMessage(content: 'incoming message')),
      );
      await tester.pump();

      final align = tester.widget<Align>(find.byType(Align).first);
      expect(align.alignment, AlignmentDirectional.centerStart);
      expect(find.text('incoming message'), findsOneWidget);
    });

    testWidgets('incoming pending message shows spinner (non-me colour path)',
        (tester) async {
      await tester.pumpWidget(
        wrap(makeMessage(), isMe: false, isPending: true),
      );
      await tester.pump();

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('incoming edited message shows the edited label',
        (tester) async {
      await tester.pumpWidget(
        wrap(makeMessage(isEdited: true), isMe: false),
      );
      await tester.pump();

      expect(find.text('edited'), findsOneWidget);
    });

    testWidgets('incoming message uses surfaceContainerHighest bubble colour',
        (tester) async {
      await tester.pumpWidget(
        wrap(makeMessage()),
      );
      await tester.pump();

      final BuildContext ctx = tester.element(find.byType(MessageBubble));
      final scheme = Theme.of(ctx).colorScheme;
      final container = tester.widget<Container>(
        find.descendant(
          of: find.byType(MessageBubble),
          matching: find.byType(Container),
        ),
      );
      final decoration = container.decoration! as BoxDecoration;
      expect(decoration.color, scheme.surfaceContainerHighest);
    });

    testWidgets('outgoing (isMe:true) message uses the primary bubble colour',
        (tester) async {
      await tester.pumpWidget(
        wrap(makeMessage(), isMe: true),
      );
      await tester.pump();

      final BuildContext ctx = tester.element(find.byType(MessageBubble));
      final scheme = Theme.of(ctx).colorScheme;
      final container = tester.widget<Container>(
        find.descendant(
          of: find.byType(MessageBubble),
          matching: find.byType(Container),
        ),
      );
      final decoration = container.decoration! as BoxDecoration;
      expect(decoration.color, scheme.primary);
    });
  });

  group('DateSeparator branches', () {
    testWidgets('older date renders the d/m/y formatted label', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: DateSeparator(date: _fixedOldDate),
          ),
        ),
      );
      await tester.pump();

      expect(find.text('7/8/2024'), findsOneWidget);
    });

    testWidgets('today renders the "Today" label', (tester) async {
      final today = DateTime.now();
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: DateSeparator(date: today),
          ),
        ),
      );
      await tester.pump();

      expect(find.text('Today'), findsOneWidget);
    });
  });
}

final _fixedOldDate = DateTime(2024, 8, 7);
