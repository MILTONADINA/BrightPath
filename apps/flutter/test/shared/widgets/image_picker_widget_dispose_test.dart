import 'dart:async';
import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker_platform_interface/image_picker_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/services/file_upload_service.dart';
import 'package:brightpath/shared/widgets/image_picker_widget.dart';

import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../helpers/fake_secure_storage.dart';

/// Locking tests for the mounted guards in `_ImagePickerWidgetState`.
///
/// The OS image picker (and the upload) are long async gaps during which the
/// user can navigate away and dispose the widget. Every post-await state
/// update must be guarded with `mounted`, otherwise Flutter throws
/// 'setState() called after dispose()'. These tests gate each await with a
/// Completer, dispose the widget mid-flight, then complete the future and
/// assert nothing threw.

// ── Completer-gated fake image_picker platform ──────────────────────────────

class _GatedImagePickerPlatform extends ImagePickerPlatform
    with MockPlatformInterfaceMixin {
  final Completer<XFile?> gate = Completer<XFile?>();

  @override
  Future<XFile?> getImageFromSource({
    required ImageSource source,
    ImagePickerOptions options = const ImagePickerOptions(),
  }) =>
      gate.future;
}

// ── Completer-gated fake FileUploadService ──────────────────────────────────

class _GatedFileUploadService extends FileUploadService {
  _GatedFileUploadService()
      : super(
          apiClient: ApiClient(storage: FakeSecureStorage()),
          isOnline: () => true,
          syncQueue: SyncQueueManager(
            storage: FakeSecureStorage(),
            lock: InMemorySyncQueueLock(),
          ),
        );

  final Completer<UploadResult> gate = Completer<UploadResult>();

  @override
  Future<UploadResult> upload(
    File file, {
    void Function(UploadProgress)? onProgress,
    String? context,
    Map<String, dynamic>? reconcileContext,
  }) =>
      gate.future;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

File _tempFile(String name) {
  final file = File(
    '${Directory.systemTemp.path}${Platform.pathSeparator}$name',
  );
  file.writeAsBytesSync(<int>[0, 1, 2, 3, 4]);
  addTearDown(() {
    if (file.existsSync()) file.deleteSync();
  });
  return file;
}

Widget _buildWidget({
  required FileUploadService uploadService,
  void Function(String)? onUploaded,
}) {
  return ProviderScope(
    overrides: [
      apiClientProvider
          .overrideWithValue(ApiClient(storage: FakeSecureStorage())),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
      fileUploadServiceProvider.overrideWithValue(uploadService),
    ],
    child: MaterialApp(
      home: Scaffold(
        body: ImagePickerWidget(onUploaded: onUploaded ?? (_) {}),
      ),
    ),
  );
}

/// Opens the source sheet and taps "Photo library", starting `_pickAndUpload`.
/// Uses fixed pumps after the tap: the gated pick keeps a spinner animating,
/// so pumpAndSettle would time out.
Future<void> _pickFromGallery(WidgetTester tester) async {
  await tester.tap(find.byType(GestureDetector));
  await tester.pumpAndSettle();
  await tester.tap(find.text('Photo library'));
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
}

void main() {
  late ImagePickerPlatform originalImagePicker;
  setUp(() => originalImagePicker = ImagePickerPlatform.instance);
  tearDown(() => ImagePickerPlatform.instance = originalImagePicker);

  group('ImagePickerWidget — dispose mid-async (mounted guards)', () {
    testWidgets('disposing mid-pick then resolving the pick does not throw',
        (tester) async {
      final platform = _GatedImagePickerPlatform();
      ImagePickerPlatform.instance = platform;
      final upload = _GatedFileUploadService();
      final picked = _tempFile('dispose_mid_pick.png');

      await tester.pumpWidget(_buildWidget(uploadService: upload));
      await _pickFromGallery(tester); // now awaiting the gated pickImage

      // User navigates away while the OS picker is open → widget disposed.
      await tester.pumpWidget(const SizedBox.shrink());

      // Picker resolves AFTER dispose; the post-await setState must be guarded.
      platform.gate.complete(XFile(picked.path));
      await tester.pump();

      expect(tester.takeException(), isNull);
    });

    testWidgets('disposing mid-pick then a cancelled pick does not throw',
        (tester) async {
      final platform = _GatedImagePickerPlatform();
      ImagePickerPlatform.instance = platform;

      await tester
          .pumpWidget(_buildWidget(uploadService: _GatedFileUploadService()));
      await _pickFromGallery(tester);

      await tester.pumpWidget(const SizedBox.shrink());

      platform.gate.complete(null); // user cancelled after widget was gone
      await tester.pump();

      expect(tester.takeException(), isNull);
    });

    testWidgets(
        'disposing mid-upload does not throw and does not fire onUploaded',
        (tester) async {
      final platform = _GatedImagePickerPlatform();
      ImagePickerPlatform.instance = platform;
      final upload = _GatedFileUploadService();
      final picked = _tempFile('dispose_mid_upload.png');

      String? uploadedUrl;
      await tester.pumpWidget(
        _buildWidget(
          uploadService: upload,
          onUploaded: (url) => uploadedUrl = url,
        ),
      );
      await _pickFromGallery(tester);

      // Let the pick complete while mounted so the upload await starts.
      platform.gate.complete(XFile(picked.path));
      await tester.pump();

      // Navigate away mid-upload, then let the upload resolve.
      await tester.pumpWidget(const SizedBox.shrink());
      upload.gate.complete(
        const UploadResult(
          fileUrl: 'https://cdn.example.com/late.png',
          fileId: 'file-late',
        ),
      );
      await tester.pump();

      expect(tester.takeException(), isNull);
      expect(uploadedUrl, isNull);
    });
  });
}
