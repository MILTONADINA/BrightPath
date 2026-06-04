import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/widgets/message_bubble.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

/// Second coverage pass for [MessageBubble].
///
/// The sibling `message_bubble_test.dart` and `message_bubble_coverage_test.dart`
/// already exercise: alignment (both directions), bubble colours (both isMe
/// states), the text/image/empty content branches, the pending spinner (both
/// colour paths) and the edited label (incoming). They also build the image
/// branch but deliberately do NOT assert on its loading/error builders.
///
/// This file targets the remaining uncovered branches, which all live inside
/// the `Image.network` callbacks of `_buildContent` and a couple of less-common
/// isMe combinations:
///   * `loadingBuilder` early-return (`progress == null` → returns the raw
///     child),
///   * `loadingBuilder` in-progress path with a known total
///     (`expectedTotalBytes != null` → determinate progress value),
///   * `loadingBuilder` in-progress path with an unknown total
///     (`expectedTotalBytes == null` → indeterminate, `value == null`),
///   * `errorBuilder` (broken-image icon fallback),
///   * the outgoing (`isMe: true`) edited-label colour path.
///
/// The image callbacks are driven by pulling them off the built [Image] widget
/// and invoking them directly with controlled [ImageChunkEvent]s, which keeps
/// every test fully deterministic (no reliance on fake network-image resolution
/// timing, which is binding/version dependent).
void main() {
  const sender = MessageSender(id: 'u1', displayName: 'Alice');
  final createdAt = DateTime(2026, 1, 2, 9, 5);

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

  Message imageMessage() => makeMessage(
        content: '',
        contentType: 'image',
        attachmentUrl: 'https://example.test/photo.png',
      );

  group('MessageBubble image loadingBuilder', () {
    testWidgets('returns the raw child unchanged when progress is null',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(wrap(imageMessage()));
      await tester.pump();

      final image = tester.widget<Image>(find.byType(Image));
      final loadingBuilder = image.loadingBuilder!;
      final ctx = tester.element(find.byType(Image));

      const child = SizedBox(key: ValueKey('raw-child'));
      // progress == null → early return of the supplied child.
      final result = loadingBuilder(ctx, child, null);

      expect(identical(result, child), isTrue);
    });

    testWidgets('shows a determinate spinner when total bytes are known',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(wrap(imageMessage()));
      await tester.pump();

      final image = tester.widget<Image>(find.byType(Image));
      final loadingBuilder = image.loadingBuilder!;
      final ctx = tester.element(find.byType(Image));

      const child = SizedBox(key: ValueKey('raw-child'));
      const event = ImageChunkEvent(
        cumulativeBytesLoaded: 50,
        expectedTotalBytes: 200,
      );
      final placeholder = loadingBuilder(ctx, child, event);

      // Render the returned placeholder so the determinate value is realised.
      await tester.pumpWidget(MaterialApp(home: Scaffold(body: placeholder)));
      await tester.pump();

      final indicator = tester.widget<CircularProgressIndicator>(
        find.byType(CircularProgressIndicator),
      );
      // expectedTotalBytes != null → value = loaded / total = 50/200 = 0.25.
      expect(indicator.value, closeTo(0.25, 1e-9));
    });

    testWidgets('shows an indeterminate spinner when total bytes are unknown',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(wrap(imageMessage()));
      await tester.pump();

      final image = tester.widget<Image>(find.byType(Image));
      final loadingBuilder = image.loadingBuilder!;
      final ctx = tester.element(find.byType(Image));

      const child = SizedBox(key: ValueKey('raw-child'));
      const event = ImageChunkEvent(
        cumulativeBytesLoaded: 50,
        expectedTotalBytes: null,
      );
      final placeholder = loadingBuilder(ctx, child, event);

      await tester.pumpWidget(MaterialApp(home: Scaffold(body: placeholder)));
      // Indeterminate spinner animates → use pump(Duration), not pumpAndSettle.
      await tester.pump(const Duration(milliseconds: 50));

      final indicator = tester.widget<CircularProgressIndicator>(
        find.byType(CircularProgressIndicator),
      );
      // expectedTotalBytes == null → value is null (indeterminate).
      expect(indicator.value, isNull);
    });
  });

  group('MessageBubble image errorBuilder', () {
    testWidgets('renders the broken-image icon fallback on load error',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(wrap(imageMessage()));
      await tester.pump();

      final image = tester.widget<Image>(find.byType(Image));
      final errorBuilder = image.errorBuilder!;
      final ctx = tester.element(find.byType(Image));

      final fallback = errorBuilder(
        ctx,
        Exception('boom'),
        StackTrace.current,
      );

      await tester.pumpWidget(MaterialApp(home: Scaffold(body: fallback)));
      await tester.pump();

      expect(find.byIcon(Icons.broken_image_outlined), findsOneWidget);
    });
  });

  group('MessageBubble outgoing edited label', () {
    testWidgets('outgoing (isMe:true) edited message shows the edited label',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        wrap(makeMessage(isEdited: true), isMe: true),
      );
      await tester.pump();

      expect(find.text('edited'), findsOneWidget);
      // Time label still renders alongside the edited label.
      expect(find.text('09:05'), findsOneWidget);
    });
  });
}
