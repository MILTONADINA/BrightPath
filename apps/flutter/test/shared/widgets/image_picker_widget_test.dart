import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/shared/widgets/image_picker_widget.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/services/file_upload_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import '../../helpers/fake_secure_storage.dart';

Widget _buildWidget({
  void Function(String)? onUploaded,
  String? uploadContext,
  double thumbnailSize = 72,
}) {
  final fakeStorage = FakeSecureStorage();
  final apiClient = ApiClient(storage: fakeStorage);

  return ProviderScope(
    overrides: [
      apiClientProvider.overrideWithValue(apiClient),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
    ],
    child: MaterialApp(
      home: Scaffold(
        body: ImagePickerWidget(
          onUploaded: onUploaded ?? (_) {},
          uploadContext: uploadContext,
          thumbnailSize: thumbnailSize,
        ),
      ),
    ),
  );
}

void main() {
  group('ImagePickerWidget — idle state', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(_buildWidget());
      expect(find.byType(ImagePickerWidget), findsOneWidget);
    });

    testWidgets('shows photo icon in idle state', (tester) async {
      await tester.pumpWidget(_buildWidget());
      expect(find.byIcon(Icons.add_photo_alternate_outlined), findsOneWidget);
    });

    testWidgets('shows Photo label in idle state', (tester) async {
      await tester.pumpWidget(_buildWidget());
      expect(find.text('Photo'), findsOneWidget);
    });

    testWidgets('wrapped in GestureDetector', (tester) async {
      await tester.pumpWidget(_buildWidget());
      expect(find.byType(GestureDetector), findsOneWidget);
    });

    testWidgets('has correct thumbnail size', (tester) async {
      await tester.pumpWidget(_buildWidget(thumbnailSize: 96));
      final sizedBox = tester.widget<SizedBox>(
        find.descendant(
          of: find.byType(ImagePickerWidget),
          matching: find.byType(SizedBox),
        ).first,
      );
      expect(sizedBox.width, 96);
      expect(sizedBox.height, 96);
    });

    testWidgets('default thumbnail size is 72', (tester) async {
      await tester.pumpWidget(_buildWidget());
      final sizedBox = tester.widget<SizedBox>(
        find.descendant(
          of: find.byType(ImagePickerWidget),
          matching: find.byType(SizedBox),
        ).first,
      );
      expect(sizedBox.width, 72);
      expect(sizedBox.height, 72);
    });
  });

  group('ImagePickerWidget — source sheet', () {
    testWidgets('tapping widget opens bottom sheet', (tester) async {
      await tester.pumpWidget(_buildWidget());
      await tester.tap(find.byType(GestureDetector));
      await tester.pumpAndSettle();
      // Bottom sheet should appear with source options
      expect(find.text('Camera'), findsOneWidget);
      expect(find.text('Photo library'), findsOneWidget);
    });

    testWidgets('source sheet shows Choose photo source header', (tester) async {
      await tester.pumpWidget(_buildWidget());
      await tester.tap(find.byType(GestureDetector));
      await tester.pumpAndSettle();
      expect(find.text('Choose photo source'), findsOneWidget);
    });

    testWidgets('source sheet shows camera icon', (tester) async {
      await tester.pumpWidget(_buildWidget());
      await tester.tap(find.byType(GestureDetector));
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.camera_alt_outlined), findsOneWidget);
    });

    testWidgets('source sheet shows gallery icon', (tester) async {
      await tester.pumpWidget(_buildWidget());
      await tester.tap(find.byType(GestureDetector));
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.photo_library_outlined), findsOneWidget);
    });
  });

  group('ImagePickerWidget — uploadContext', () {
    testWidgets('accepts uploadContext parameter', (tester) async {
      await tester.pumpWidget(_buildWidget(uploadContext: 'profile'));
      expect(find.byType(ImagePickerWidget), findsOneWidget);
    });

    testWidgets('works without uploadContext', (tester) async {
      await tester.pumpWidget(_buildWidget());
      expect(find.byType(ImagePickerWidget), findsOneWidget);
    });
  });
}
