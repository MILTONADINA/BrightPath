import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/performance/image_optimizer.dart';
import 'package:brightpath/features/messaging/widgets/message_bubble.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

/// Second coverage pass for [MessageBubble].
///
/// The sibling `message_bubble_test.dart` and `message_bubble_coverage_test.dart`
/// already exercise: alignment (both directions), bubble colours (both isMe
/// states), the text/image/empty content branches, the pending spinner (both
/// colour paths), the edited label (incoming) and the OptimizedNetworkImage
/// prop passthrough (size/fit/radius/errorIcon).
///
/// This file targets the runtime behaviour of the image attachment now that
/// it renders through [OptimizedNetworkImage] (FLT-8):
///   * the shimmer placeholder shown while the lazy image is pending,
///   * the 200x200 layout box being preserved by the placeholder,
///   * the broken-image fallback icon after the network load fails (the test
///     binding's HTTP client 400s every request, driving the error path),
///   * the outgoing (`isMe: true`) edited-label colour path.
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

  Message imageMessage({String url = 'https://example.test/photo.png'}) =>
      makeMessage(content: '', contentType: 'image', attachmentUrl: url);

  group('MessageBubble image placeholder', () {
    testWidgets('shows the shimmer placeholder while the image is pending',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        wrap(imageMessage(url: 'https://example.test/pending.png')),
      );

      // First frame: the lazy-load branch renders the shimmer placeholder
      // before any network request is issued.
      expect(find.byType(ShimmerBox), findsOneWidget);
      expect(find.byType(OptimizedNetworkImage), findsOneWidget);
    });

    testWidgets('placeholder preserves the 200x200 attachment box',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        wrap(imageMessage(url: 'https://example.test/sized.png')),
      );

      final size = tester.getSize(find.byType(OptimizedNetworkImage));
      expect(size, const Size(200, 200));
    });
  });

  group('MessageBubble image error fallback', () {
    testWidgets('failed load falls back to the broken-image icon',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        wrap(imageMessage(url: 'https://example.test/broken.png')),
      );

      // Frame 2: visibility flips, the NetworkImage starts resolving (the
      // test HTTP client 400s it). Frames 3-4: the error reaches the
      // errorBuilder, the deferred setState lands, the fallback renders.
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      await tester.pump();

      expect(find.byIcon(Icons.broken_image_outlined), findsOneWidget);
      // The fallback keeps the bubble's image footprint.
      expect(
        tester.getSize(find.byType(OptimizedNetworkImage)),
        const Size(200, 200),
      );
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
