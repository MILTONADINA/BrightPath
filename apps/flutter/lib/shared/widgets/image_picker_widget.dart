import 'dart:io';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/services/file_upload_service.dart';
import '../../l10n/sync/sync_l10n.dart';
import 'image_picker_widget_content.dart';
import 'image_picker_widget_parts.dart';
import 'image_picker_widget_state.dart';
import 'image_picker_upload_failure.dart';

/// Reusable widget that lets the user pick an image from the camera or gallery,
/// uploads it via [FileUploadService], shows progress, and calls [onUploaded]
/// with the final URL on success.
///
/// Usage:
/// ```dart
/// ImagePickerWidget(
///   onUploaded: (url) => setState(() => _attachmentUrl = url),
/// )
/// ```
class ImagePickerWidget extends ConsumerStatefulWidget {
  /// Called when the upload finishes successfully with the file URL.
  final void Function(String fileUrl) onUploaded;

  /// Optional upload context hint forwarded to the backend (e.g. 'message').
  final String? uploadContext;

  /// R74: originating-entity identifiers (conversationId, clientMessageId, …)
  /// persisted with an upload so foreground completion and queued replay can
  /// reconcile the server URL into the right entity. Built lazily per pick so
  /// each upload carries a fresh stable id. Null → no reconciliation.
  final Map<String, dynamic> Function()? buildReconcileContext;

  /// How large the thumbnail preview should be.
  final double thumbnailSize;

  const ImagePickerWidget({
    super.key,
    required this.onUploaded,
    this.uploadContext,
    this.buildReconcileContext,
    this.thumbnailSize = 72,
  });

  @override
  ConsumerState<ImagePickerWidget> createState() => _ImagePickerWidgetState();
}

class _ImagePickerWidgetState extends ConsumerState<ImagePickerWidget> {
  PickUploadState _state = const PickUploadState();
  File? _pickedFile;

  void _updateState(PickUploadState next) {
    if (mounted) setState(() => _state = next);
  }

  Future<void> _showSourceSheet() async {
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) => const SourceSheet(),
    );
    if (!mounted || source == null) return;
    await _pickAndUpload(source);
  }

  Future<void> _pickAndUpload(ImageSource source) async {
    _updateState(const PickUploadState(status: PickUploadStatus.picking));

    final picker = ImagePicker();
    XFile? picked;

    try {
      picked = await picker.pickImage(
        source: source,
        imageQuality: 85, // balance quality vs bandwidth for low-end devices
        maxWidth: 1920,
        maxHeight: 1920,
      );
    } catch (e) {
      _updateState(
        PickUploadState(
          status: PickUploadStatus.error,
          errorMessage: 'Could not access camera/gallery: $e',
        ),
      );
      _showErrorSnackbar('Could not access camera/gallery.');
      return;
    }

    // The widget can be disposed while the OS picker is open (user navigates
    // away) — bail before touching state to avoid setState-after-dispose.
    if (!mounted) return;

    if (picked == null) {
      _updateState(const PickUploadState());
      return;
    }

    setState(() => _pickedFile = File(picked!.path));
    await _uploadFile(File(picked.path));
  }

  Future<void> _uploadFile(File file) async {
    _updateState(const PickUploadState(status: PickUploadStatus.uploading));

    final service = ref.read(fileUploadServiceProvider);

    try {
      final result = await service.upload(
        file,
        context: widget.uploadContext ?? 'message',
        reconcileContext: widget.buildReconcileContext?.call(),
        onProgress: (progress) {
          _updateState(
            _state.copyWith(
              status: PickUploadStatus.uploading,
              uploadFraction: progress.fraction,
            ),
          );
        },
      );

      // Disposed mid-upload (user navigated away) — drop the result silently.
      if (!mounted) return;

      _updateState(
        PickUploadState(
          status: PickUploadStatus.done,
          resultUrl: result.fileUrl,
          uploadFraction: 1.0,
        ),
      );

      widget.onUploaded(result.fileUrl);
    } catch (error) {
      final failure = pickUploadFailureState(
        error,
        nothingSaved: mounted ? context.syncL10n.syncNotSentNothingSaved : null,
      );
      _updateState(failure);
      // Offline/rate-limit/account-change exceptions all mean the operation is
      // already durable; preserve the service's real recovery guidance.
      _showErrorSnackbar(
        failure.errorMessage ?? 'Upload failed. Tap to retry.',
        duration: failure.isQueued ? const Duration(seconds: 5) : null,
      );
    }
  }

  void _showErrorSnackbar(String message, {Duration? duration}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        behavior: SnackBarBehavior.floating,
        duration: duration ?? const Duration(seconds: 3),
      ),
    );
  }

  void _reset() {
    setState(() {
      _state = const PickUploadState();
      _pickedFile = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final size = widget.thumbnailSize;

    return GestureDetector(
      onTap: _state.blocksNewPick
          ? null
          : (_state.isDone ? _reset : _showSourceSheet),
      child: SizedBox(
        width: size,
        height: size,
        child: ImagePickerContent(
          state: _state,
          pickedFile: _pickedFile,
          size: size,
        ),
      ),
    );
  }
}
