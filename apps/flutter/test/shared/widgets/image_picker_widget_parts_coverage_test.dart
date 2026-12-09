import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';

import 'package:brightpath/shared/widgets/image_picker_widget_parts.dart';

void main() {
  group('Thumbnail', () {
    testWidgets('renders a ClipRRect wrapping an Image.file', (tester) async {
      final file = File('does_not_exist_thumbnail.png');

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Thumbnail(file: file, size: 64),
          ),
        ),
      );
      await tester.pump();

      expect(find.byType(Thumbnail), findsOneWidget);
      expect(find.byType(ClipRRect), findsOneWidget);
      expect(find.byType(Image), findsOneWidget);
    });

    testWidgets('applies the supplied size to the Image', (tester) async {
      final file = File('does_not_exist_sized.png');

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Thumbnail(file: file, size: 120),
          ),
        ),
      );
      await tester.pump();

      final image = tester.widget<Image>(find.byType(Image));
      expect(image.width, 120);
      expect(image.height, 120);
      expect(image.fit, BoxFit.cover);
    });

    // NOTE: The Image.file errorBuilder branch cannot be reliably exercised in
    // a headless widget test. Image.file resolves its bytes through a real
    // FileImage stream on a background-driven schedule; a missing file does not
    // deterministically surface an error within the synchronous pump window, so
    // the errorBuilder (broken-image fallback) does not render here. This path
    // is covered by manual/integration testing instead. Deliberately omitted to
    // keep this suite hermetic and deterministic.
  });

  group('SourceSheet', () {
    testWidgets('renders header and both source options', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: SourceSheet(),
          ),
        ),
      );

      expect(find.text('Choose photo source'), findsOneWidget);
      expect(find.text('Camera'), findsOneWidget);
      expect(find.text('Photo library'), findsOneWidget);
      expect(find.byIcon(Icons.camera_alt_outlined), findsOneWidget);
      expect(find.byIcon(Icons.photo_library_outlined), findsOneWidget);
    });

    testWidgets('tapping Camera pops with ImageSource.camera', (tester) async {
      ImageSource? popped;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => ElevatedButton(
                onPressed: () async {
                  popped = await showModalBottomSheet<ImageSource>(
                    context: context,
                    builder: (_) => const SourceSheet(),
                  );
                },
                child: const Text('open'),
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Camera'));
      await tester.pumpAndSettle();

      expect(popped, ImageSource.camera);
    });

    testWidgets('tapping Photo library pops with ImageSource.gallery',
        (tester) async {
      ImageSource? popped;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => ElevatedButton(
                onPressed: () async {
                  popped = await showModalBottomSheet<ImageSource>(
                    context: context,
                    builder: (_) => const SourceSheet(),
                  );
                },
                child: const Text('open'),
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Photo library'));
      await tester.pumpAndSettle();

      expect(popped, ImageSource.gallery);
    });

    testWidgets('shows a Divider between header and options', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: SourceSheet(),
          ),
        ),
      );

      expect(find.byType(Divider), findsOneWidget);
      expect(find.byType(ListTile), findsNWidgets(2));
    });
  });
}
