// test/features/messaging/widgets/message_input_coverage_test.dart
//
// Coverage-focused widget tests for the AttachmentPanel half of
// lib/features/messaging/widgets/message_input.dart.
//
// The existing message_input_test.dart already exercises MessageInput
// (text field, send/attachment buttons, sending spinner). The second public
// widget in that file — AttachmentPanel — had no coverage, so this file drives
// its build() path: the "Send a photo" header, the helper copy, and the
// embedded ImagePickerWidget (configured with uploadContext 'message' and an
// 80px thumbnail).
//
// AttachmentPanel embeds an ImagePickerWidget, which is a ConsumerStatefulWidget
// that reads fileUploadServiceProvider — but only when the user taps it to pick
// an image. On first build it sits in the idle state and reads no providers, so
// a bare ProviderScope is enough to render it. We deliberately never tap the
// picker (that would reach into image_picker / file-upload platform code), so
// no network, Supabase, or platform channels are touched.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/features/messaging/widgets/message_input.dart';
import 'package:brightpath/shared/widgets/image_picker_widget.dart';

void main() {
  Widget buildPanel({
    String conversationId = 'conv-1',
    void Function(String fileUrl)? onImageUploaded,
    VoidCallback? onDismiss,
  }) {
    return ProviderScope(
      child: MaterialApp(
        home: Scaffold(
          body: AttachmentPanel(
            conversationId: conversationId,
            onImageUploaded: onImageUploaded ?? (_) {},
            onDismiss: onDismiss ?? () {},
          ),
        ),
      ),
    );
  }

  group('AttachmentPanel', () {
    testWidgets('renders the panel widget', (tester) async {
      await tester.pumpWidget(buildPanel());
      expect(find.byType(AttachmentPanel), findsOneWidget);
    });

    testWidgets('shows the "Send a photo" header', (tester) async {
      await tester.pumpWidget(buildPanel());
      expect(find.text('Send a photo'), findsOneWidget);
    });

    testWidgets('shows the helper instruction copy', (tester) async {
      await tester.pumpWidget(buildPanel());
      expect(
        find.text(
          'Tap the box to choose from your camera or photo library.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('embeds an ImagePickerWidget configured for messages',
        (tester) async {
      await tester.pumpWidget(buildPanel());

      final picker = tester.widget<ImagePickerWidget>(
        find.byType(ImagePickerWidget),
      );
      expect(picker.uploadContext, 'message');
      expect(picker.thumbnailSize, 80);
    });

    testWidgets('idle picker shows the "Photo" affordance', (tester) async {
      await tester.pumpWidget(buildPanel());
      // IdleBox renders the add-photo icon + "Photo" label when not picking.
      expect(find.byIcon(Icons.add_photo_alternate_outlined), findsOneWidget);
      expect(find.text('Photo'), findsOneWidget);
    });

    testWidgets('forwards onImageUploaded to the embedded picker',
        (tester) async {
      String? receivedUrl;
      await tester.pumpWidget(
        buildPanel(onImageUploaded: (url) => receivedUrl = url),
      );

      final picker = tester.widget<ImagePickerWidget>(
        find.byType(ImagePickerWidget),
      );
      // Invoke the wired-through callback directly (no platform pick needed).
      picker.onUploaded('https://cdn.example.com/files/photo.png');
      expect(receivedUrl, 'https://cdn.example.com/files/photo.png');
    });

    testWidgets('accepts a custom conversationId without error',
        (tester) async {
      await tester.pumpWidget(buildPanel(conversationId: 'conv-xyz-99'));

      final panel = tester.widget<AttachmentPanel>(
        find.byType(AttachmentPanel),
      );
      expect(panel.conversationId, 'conv-xyz-99');
    });

    testWidgets('exposes the onDismiss callback', (tester) async {
      var dismissed = false;
      await tester.pumpWidget(buildPanel(onDismiss: () => dismissed = true));

      final panel = tester.widget<AttachmentPanel>(
        find.byType(AttachmentPanel),
      );
      panel.onDismiss();
      expect(dismissed, isTrue);
    });
  });
}
