import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/shared/widgets/image_picker_widget_content_parts.dart';
import 'package:brightpath/shared/widgets/image_picker_widget_parts.dart';

/// Coverage tests for the pure presentational sub-widgets used by
/// [ImagePickerWidget]: UploadingStack, DoneStack, ErrorBox and IdleBox.
///
/// These are all StatelessWidgets that take a [ThemeData] (and, for some, a
/// [File]) and need only a Material context — no providers, network or
/// platform channels. A temp file backs the [File] params so [Image.file]
/// has a real path; its errorBuilder gracefully handles the non-image bytes.
void main() {
  late File tempFile;
  late ThemeData theme;

  setUpAll(() {
    theme = ThemeData(useMaterial3: true);
    tempFile = File(
      '${Directory.systemTemp.path}/ipwcp_coverage_${DateTime.now().microsecondsSinceEpoch}.png',
    )..writeAsBytesSync(const <int>[0, 1, 2, 3]);
  });

  tearDownAll(() {
    if (tempFile.existsSync()) {
      tempFile.deleteSync();
    }
  });

  Widget wrap(Widget child) {
    return MaterialApp(
      theme: theme,
      home: Scaffold(
        body: Center(
          child: SizedBox(width: 200, height: 200, child: child),
        ),
      ),
    );
  }

  group('UploadingStack', () {
    testWidgets('renders thumbnail, progress and percentage text', (
      tester,
    ) async {
      await tester.pumpWidget(
        wrap(
          UploadingStack(
            theme: theme,
            file: tempFile,
            size: 72,
            fraction: 0.5,
          ),
        ),
      );
      await tester.pump();

      expect(find.byType(UploadingStack), findsOneWidget);
      expect(find.byType(Thumbnail), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      // 0.5 * 100 = 50%
      expect(find.text('50%'), findsOneWidget);
    });

    testWidgets('uses determinate progress value when fraction > 0', (
      tester,
    ) async {
      await tester.pumpWidget(
        wrap(
          UploadingStack(
            theme: theme,
            file: tempFile,
            size: 72,
            fraction: 0.25,
          ),
        ),
      );
      await tester.pump();

      final indicator = tester.widget<CircularProgressIndicator>(
        find.byType(CircularProgressIndicator),
      );
      expect(indicator.value, 0.25);
      expect(find.text('25%'), findsOneWidget);
    });

    testWidgets('uses indeterminate progress (null value) when fraction is 0', (
      tester,
    ) async {
      await tester.pumpWidget(
        wrap(
          UploadingStack(
            theme: theme,
            file: tempFile,
            size: 72,
            fraction: 0,
          ),
        ),
      );
      await tester.pump();

      final indicator = tester.widget<CircularProgressIndicator>(
        find.byType(CircularProgressIndicator),
      );
      expect(indicator.value, isNull);
      expect(find.text('0%'), findsOneWidget);
    });
  });

  group('DoneStack', () {
    testWidgets('renders thumbnail with a check badge', (tester) async {
      await tester.pumpWidget(
        wrap(DoneStack(theme: theme, file: tempFile, size: 72)),
      );
      await tester.pump();

      expect(find.byType(DoneStack), findsOneWidget);
      expect(find.byType(Thumbnail), findsOneWidget);
      expect(find.byIcon(Icons.check), findsOneWidget);
    });
  });

  group('ErrorBox', () {
    testWidgets('renders error icon and Retry label', (tester) async {
      await tester.pumpWidget(wrap(ErrorBox(theme: theme)));

      expect(find.byType(ErrorBox), findsOneWidget);
      expect(find.byIcon(Icons.error_outline), findsOneWidget);
      expect(find.text('Retry'), findsOneWidget);
    });
  });

  group('IdleBox', () {
    testWidgets('non-picking shows add-photo icon and Photo label', (
      tester,
    ) async {
      await tester.pumpWidget(
        wrap(IdleBox(theme: theme, size: 72, isPicking: false)),
      );

      expect(find.byType(IdleBox), findsOneWidget);
      expect(find.byIcon(Icons.add_photo_alternate_outlined), findsOneWidget);
      expect(find.text('Photo'), findsOneWidget);
      // No spinner in the idle (non-picking) branch.
      expect(find.byType(CircularProgressIndicator), findsNothing);
    });

    testWidgets('picking shows a spinner and hides the idle content', (
      tester,
    ) async {
      await tester.pumpWidget(
        wrap(IdleBox(theme: theme, size: 72, isPicking: true)),
      );
      await tester.pump();

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      expect(
        find.byIcon(Icons.add_photo_alternate_outlined),
        findsNothing,
      );
      expect(find.text('Photo'), findsNothing);
    });
  });
}
