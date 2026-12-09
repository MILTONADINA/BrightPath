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
import 'package:brightpath/shared/widgets/image_picker_widget_content_parts.dart';
import 'package:brightpath/shared/widgets/image_picker_widget_queued_box.dart';

import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../helpers/fake_secure_storage.dart';

/// Round 2 coverage for `image_picker_widget.dart`.
///
/// The sibling `image_picker_widget_coverage_test.dart` drives the *visual*
/// branches via the extracted `ImagePickerContent`/part widgets and the idle /
/// source-sheet flows. What remained UNcovered were the runtime code paths
/// inside the stateful `_ImagePickerWidgetState` itself:
///
///   * `_pickAndUpload` catch branch (pickImage throws) -> error state + snackbar
///   * `_pickAndUpload` `picked == null` branch -> reset to idle
///   * `_uploadFile` success branch -> done state + `onUploaded` callback
///   * `_uploadFile` `on FileUploadOfflineException` -> error + 5s snackbar
///   * `_uploadFile` `on FileUploadException` -> error + retry snackbar
///   * `_uploadFile` `onProgress` callback -> uploadFraction state update
///   * `build` GestureDetector onTap == null while uploading
///   * `build` GestureDetector `_reset` while done (tap clears back to idle)
///
/// These are driven deterministically by:
///   * swapping `ImagePickerPlatform.instance` with a fake (no platform channel)
///   * overriding `fileUploadServiceProvider` with a fake `FileUploadService`.

// ── Fake image_picker platform ──────────────────────────────────────────────

/// Controllable fake for [ImagePickerPlatform]. Uses [MockPlatformInterfaceMixin]
/// so `ImagePickerPlatform.instance = ...` passes the token verification.
class _FakeImagePickerPlatform extends ImagePickerPlatform
    with MockPlatformInterfaceMixin {
  _FakeImagePickerPlatform({this.returnFile, this.throwError = false});

  /// File returned from `getImageFromSource`; null simulates a cancelled pick.
  final XFile? returnFile;

  /// When true, `getImageFromSource` throws to drive the catch branch.
  final bool throwError;

  @override
  Future<XFile?> getImageFromSource({
    required ImageSource source,
    ImagePickerOptions options = const ImagePickerOptions(),
  }) async {
    if (throwError) {
      throw Exception('camera unavailable');
    }
    return returnFile;
  }
}

// ── Fake FileUploadService ──────────────────────────────────────────────────

enum _UploadOutcome { success, offline, failure, unexpected }

/// Subclasses the real [FileUploadService] but overrides [upload] so no real
/// HTTP / sync-queue work happens. `super(...)` is fed inert fakes that perform
/// no I/O in their constructors.
class _FakeFileUploadService extends FileUploadService {
  _FakeFileUploadService(this.outcome)
      : super(
          apiClient: ApiClient(storage: FakeSecureStorage()),
          isOnline: () => true,
          syncQueue: SyncQueueManager(
            storage: FakeSecureStorage(),
            lock: InMemorySyncQueueLock(),
          ),
        );

  final _UploadOutcome outcome;

  @override
  Future<UploadResult> upload(
    File file, {
    void Function(UploadProgress)? onProgress,
    String? context,
    Map<String, dynamic>? reconcileContext,
  }) async {
    switch (outcome) {
      case _UploadOutcome.offline:
        throw const FileUploadOfflineException('offline');
      case _UploadOutcome.failure:
        throw const FileUploadException('server exploded');
      case _UploadOutcome.unexpected:
        throw StateError('owner unavailable');
      case _UploadOutcome.success:
        // Drive the onProgress callback so the uploadFraction copyWith branch
        // in `_uploadFile` is exercised, then resolve with a URL.
        onProgress?.call(
          const UploadProgress(fraction: 0.5, sent: 50, total: 100),
        );
        return const UploadResult(
          fileUrl: 'https://cdn.example.com/pic.png',
          fileId: 'file-123',
        );
    }
  }
}

// ── Helpers ─────────────────────────────────────────────────────────────────

/// Writes a tiny temp file so `File(picked.path)` resolves to a real path.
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
  required _UploadOutcome outcome,
  void Function(String)? onUploaded,
  String? uploadContext,
}) {
  return ProviderScope(
    overrides: [
      apiClientProvider
          .overrideWithValue(ApiClient(storage: FakeSecureStorage())),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
      fileUploadServiceProvider
          .overrideWithValue(_FakeFileUploadService(outcome)),
    ],
    child: MaterialApp(
      home: Scaffold(
        body: ImagePickerWidget(
          onUploaded: onUploaded ?? (_) {},
          uploadContext: uploadContext,
        ),
      ),
    ),
  );
}

/// Opens the source sheet and taps "Photo library" to choose a source, which
/// triggers `_pickAndUpload(ImageSource.gallery)`.
Future<void> _pickFromGallery(WidgetTester tester) async {
  await tester.tap(find.byType(GestureDetector));
  await tester.pumpAndSettle();
  await tester.tap(find.text('Photo library'));
  await tester.pumpAndSettle();
}

/// The pickImage flow opens a floating snackbar inside a 72x72 widget; give the
/// surface room so SnackBar layout never overflows the headless canvas. Must run
/// INSIDE a test body (setSurfaceSize asserts `inTest`), so each test calls this
/// as its first line and registers the reset via addTearDown.
Future<void> _enlargeSurface(WidgetTester tester) async {
  await tester.binding.setSurfaceSize(const Size(1200, 2000));
  addTearDown(() => tester.binding.setSurfaceSize(null));
}

void main() {
  // Capture the real platform instance before each test and RESTORE it after,
  // so the fakes set inside tests don't leak into the rest of the suite.
  late ImagePickerPlatform originalImagePicker;
  setUp(() => originalImagePicker = ImagePickerPlatform.instance);
  tearDown(() => ImagePickerPlatform.instance = originalImagePicker);

  group('_pickAndUpload — pick failure (catch branch)', () {
    testWidgets('pickImage throwing renders ErrorBox and shows snackbar',
        (tester) async {
      await _enlargeSurface(tester);
      ImagePickerPlatform.instance = _FakeImagePickerPlatform(throwError: true);

      await tester.pumpWidget(_buildWidget(outcome: _UploadOutcome.success));
      await _pickFromGallery(tester);
      await tester.pump(); // settle the post-catch setState

      // catch branch -> error state -> ErrorBox visual + error snackbar.
      expect(find.byType(ErrorBox), findsOneWidget);
      expect(find.text('Could not access camera/gallery.'), findsOneWidget);
    });
  });

  group('_pickAndUpload — cancelled pick (picked == null)', () {
    testWidgets('null pick result returns to idle without error',
        (tester) async {
      await _enlargeSurface(tester);
      ImagePickerPlatform.instance = _FakeImagePickerPlatform(returnFile: null);

      await tester.pumpWidget(_buildWidget(outcome: _UploadOutcome.success));
      await _pickFromGallery(tester);
      await tester.pump();

      // Back to the idle box — no error, no thumbnail.
      expect(find.byType(IdleBox), findsOneWidget);
      expect(find.byType(ErrorBox), findsNothing);
      expect(find.text('Photo'), findsOneWidget);
    });
  });

  group('_uploadFile — success branch', () {
    testWidgets('successful upload reaches done state and fires onUploaded',
        (tester) async {
      await _enlargeSurface(tester);
      final picked = _tempFile('cov2_success.png');
      ImagePickerPlatform.instance = _FakeImagePickerPlatform(
        returnFile: XFile(picked.path),
      );

      String? uploadedUrl;
      await tester.pumpWidget(
        _buildWidget(
          outcome: _UploadOutcome.success,
          onUploaded: (url) => uploadedUrl = url,
        ),
      );
      await _pickFromGallery(tester);
      await tester.pump();

      // onUploaded callback fired with the fake URL.
      expect(uploadedUrl, 'https://cdn.example.com/pic.png');
      // Done state -> DoneStack with its check icon.
      expect(find.byType(DoneStack), findsOneWidget);
      expect(find.byIcon(Icons.check), findsOneWidget);
    });

    testWidgets('tapping a done widget resets it back to idle', (tester) async {
      await _enlargeSurface(tester);
      final picked = _tempFile('cov2_reset.png');
      ImagePickerPlatform.instance = _FakeImagePickerPlatform(
        returnFile: XFile(picked.path),
      );

      await tester.pumpWidget(_buildWidget(outcome: _UploadOutcome.success));
      await _pickFromGallery(tester);
      await tester.pump();
      expect(find.byType(DoneStack), findsOneWidget);

      // build(): _state.isDone -> onTap == _reset. Tapping clears state/file.
      await tester.tap(find.byType(GestureDetector));
      await tester.pump();

      expect(find.byType(DoneStack), findsNothing);
      expect(find.byType(IdleBox), findsOneWidget);
      expect(find.text('Photo'), findsOneWidget);
    });
  });

  group('_uploadFile — offline exception branch', () {
    testWidgets('queued upload is distinct and cannot enqueue a second pick',
        (tester) async {
      await _enlargeSurface(tester);
      final picked = _tempFile('cov2_offline.png');
      ImagePickerPlatform.instance = _FakeImagePickerPlatform(
        returnFile: XFile(picked.path),
      );

      await tester.pumpWidget(_buildWidget(outcome: _UploadOutcome.offline));
      await _pickFromGallery(tester);
      await tester.pump();

      expect(find.byType(QueuedBox), findsOneWidget);
      expect(find.byType(ErrorBox), findsNothing);
      expect(find.text('Queued'), findsOneWidget);
      expect(find.text('Retry'), findsNothing);
      // Scope to the PICKER's own detector. These two paths now also raise a
      // SnackBar, and SnackBar carries its own GestureDetector, so a bare
      // find.byType matched two elements and threw "Too many elements" —
      // matching the pattern the uploading-state test below already uses.
      final detector = tester.widget<GestureDetector>(
        find.descendant(
          of: find.byType(ImagePickerWidget),
          matching: find.byType(GestureDetector),
        ),
      );
      expect(detector.onTap, isNull);
      expect(
        find.text('offline'),
        findsOneWidget,
      );
    });
  });

  group('_uploadFile — generic exception branch', () {
    testWidgets('FileUploadException renders error + retry snackbar',
        (tester) async {
      await _enlargeSurface(tester);
      final picked = _tempFile('cov2_fail.png');
      ImagePickerPlatform.instance = _FakeImagePickerPlatform(
        returnFile: XFile(picked.path),
      );

      await tester.pumpWidget(_buildWidget(outcome: _UploadOutcome.failure));
      await _pickFromGallery(tester);
      await tester.pump();

      expect(find.byType(ErrorBox), findsOneWidget);
      expect(find.text('server exploded'), findsOneWidget);
    });

    testWidgets(
        'unexpected staging exception exits uploading and permits retry',
        (tester) async {
      await _enlargeSurface(tester);
      final picked = _tempFile('cov2_unexpected.png');
      ImagePickerPlatform.instance = _FakeImagePickerPlatform(
        returnFile: XFile(picked.path),
      );

      await tester.pumpWidget(_buildWidget(outcome: _UploadOutcome.unexpected));
      await _pickFromGallery(tester);
      await tester.pump();

      expect(find.byType(ErrorBox), findsOneWidget);
      expect(
        find.text('Upload could not start. Tap to retry.'),
        findsOneWidget,
      );
      // Scope to the PICKER's own detector. These two paths now also raise a
      // SnackBar, and SnackBar carries its own GestureDetector, so a bare
      // find.byType matched two elements and threw "Too many elements" —
      // matching the pattern the uploading-state test below already uses.
      final detector = tester.widget<GestureDetector>(
        find.descendant(
          of: find.byType(ImagePickerWidget),
          matching: find.byType(GestureDetector),
        ),
      );
      expect(detector.onTap, isNotNull);
    });
  });

  group('build — GestureDetector onTap states', () {
    testWidgets('onTap is null while uploading is in progress', (tester) async {
      await _enlargeSurface(tester);
      final picked = _tempFile('cov2_uploading.png');
      ImagePickerPlatform.instance = _FakeImagePickerPlatform(
        returnFile: XFile(picked.path),
      );

      // Completer-gated service so we can observe the in-flight uploading state
      // before it resolves.
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            apiClientProvider.overrideWithValue(
              ApiClient(storage: FakeSecureStorage()),
            ),
            isOnlineProvider.overrideWithValue(true),
            syncStateProvider.overrideWithValue(
              const SyncState(pendingCount: 0, failedCount: 0),
            ),
            fileUploadServiceProvider
                .overrideWithValue(_HangingFileUploadService()),
          ],
          child: MaterialApp(
            home: Scaffold(
              body: ImagePickerWidget(onUploaded: (_) {}),
            ),
          ),
        ),
      );

      await tester.tap(find.byType(GestureDetector));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Photo library'));
      // Pump fixed durations so the sheet dismiss animation finishes and the
      // uploading state is applied, while the upload stays pending (the hanging
      // service never completes — so pumpAndSettle is avoided deliberately).
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      // While uploading, build() wires onTap to null.
      final gesture = tester.widget<GestureDetector>(
        find.descendant(
          of: find.byType(ImagePickerWidget),
          matching: find.byType(GestureDetector),
        ),
      );
      expect(gesture.onTap, isNull);
    });
  });
}

/// Upload that never resolves, used to freeze the widget in its uploading
/// state so the `onTap == null` branch in `build` can be asserted.
class _HangingFileUploadService extends FileUploadService {
  _HangingFileUploadService()
      : super(
          apiClient: ApiClient(storage: FakeSecureStorage()),
          isOnline: () => true,
          syncQueue: SyncQueueManager(
            storage: FakeSecureStorage(),
            lock: InMemorySyncQueueLock(),
          ),
        );

  @override
  Future<UploadResult> upload(
    File file, {
    void Function(UploadProgress)? onProgress,
    String? context,
    Map<String, dynamic>? reconcileContext,
  }) {
    onProgress?.call(
      const UploadProgress(fraction: 0.1, sent: 10, total: 100),
    );
    // Never completes within the test frames.
    return Completer<UploadResult>().future;
  }
}
