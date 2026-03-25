import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/services/file_upload_service.dart';

// ── State ─────────────────────────────────────────────────────────────────────

/// Tracks the lifecycle of a single image pick + upload action.
enum _PickUploadStatus { idle, picking, uploading, done, error }

class _PickUploadState {
  final _PickUploadStatus status;
  final double uploadFraction; // 0.0–1.0 during upload
  final String? resultUrl; // populated on success
  final String? errorMessage;

  const _PickUploadState({
    this.status = _PickUploadStatus.idle,
    this.uploadFraction = 0,
    this.resultUrl,
    this.errorMessage,
  });

  _PickUploadState copyWith({
    _PickUploadStatus? status,
    double? uploadFraction,
    String? resultUrl,
    String? errorMessage,
  }) {
    return _PickUploadState(
      status: status ?? this.status,
      uploadFraction: uploadFraction ?? this.uploadFraction,
      resultUrl: resultUrl ?? this.resultUrl,
      errorMessage: errorMessage ?? this.errorMessage,
    );
  }

  bool get isIdle => status == _PickUploadStatus.idle;
  bool get isUploading => status == _PickUploadStatus.uploading;
  bool get isDone => status == _PickUploadStatus.done;
  bool get isError => status == _PickUploadStatus.error;
}

// ── Widget ────────────────────────────────────────────────────────────────────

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

  /// How large the thumbnail preview should be.
  final double thumbnailSize;

  const ImagePickerWidget({
    super.key,
    required this.onUploaded,
    this.uploadContext,
    this.thumbnailSize = 72,
  });

  @override
  ConsumerState<ImagePickerWidget> createState() => _ImagePickerWidgetState();
}

class _ImagePickerWidgetState extends ConsumerState<ImagePickerWidget> {
  _PickUploadState _state = const _PickUploadState();
  File? _pickedFile;

  void _updateState(_PickUploadState next) {
    if (mounted) setState(() => _state = next);
  }

  // ── Pick source picker sheet ──────────────────────────────────────────────

  Future<void> _showSourceSheet() async {
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) => _SourceSheet(),
    );
    if (source == null) return;
    await _pickAndUpload(source);
  }

  // ── Pick + upload ─────────────────────────────────────────────────────────

  Future<void> _pickAndUpload(ImageSource source) async {
    _updateState(const _PickUploadState(status: _PickUploadStatus.picking));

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
      _updateState(_PickUploadState(
        status: _PickUploadStatus.error,
        errorMessage: 'Could not access camera/gallery: $e',
      ));
      _showErrorSnackbar('Could not access camera/gallery.');
      return;
    }

    if (picked == null) {
      // User cancelled
      _updateState(const _PickUploadState());
      return;
    }

    setState(() => _pickedFile = File(picked!.path));

    await _uploadFile(File(picked.path));
  }

  Future<void> _uploadFile(File file) async {
    _updateState(const _PickUploadState(status: _PickUploadStatus.uploading));

    final service = ref.read(fileUploadServiceProvider);

    try {
      final result = await service.upload(
        file,
        context: widget.uploadContext ?? 'message',
        onProgress: (progress) {
          _updateState(_state.copyWith(
            status: _PickUploadStatus.uploading,
            uploadFraction: progress.fraction,
          ));
        },
      );

      _updateState(_PickUploadState(
        status: _PickUploadStatus.done,
        resultUrl: result.fileUrl,
        uploadFraction: 1.0,
      ));

      widget.onUploaded(result.fileUrl);
    } on FileUploadOfflineException {
      _updateState(const _PickUploadState(
        status: _PickUploadStatus.error,
        errorMessage: 'You are offline. Upload queued — will retry when connected.',
      ));
      _showErrorSnackbar(
        'No internet connection. Upload will retry automatically.',
        duration: const Duration(seconds: 5),
      );
    } on FileUploadException catch (e) {
      _updateState(_PickUploadState(
        status: _PickUploadStatus.error,
        errorMessage: e.message,
      ));
      _showErrorSnackbar('Upload failed. Tap to retry.');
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
      _state = const _PickUploadState();
      _pickedFile = null;
    });
  }

  // ── Build ─────────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final size = widget.thumbnailSize;

    return GestureDetector(
      onTap: _state.isUploading ? null : (_state.isDone ? _reset : _showSourceSheet),
      child: SizedBox(
        width: size,
        height: size,
        child: _buildContent(theme, size),
      ),
    );
  }

  Widget _buildContent(ThemeData theme, double size) {
    // Uploading state — thumbnail with circular progress overlay
    if (_state.isUploading && _pickedFile != null) {
      return Stack(
        alignment: Alignment.center,
        children: [
          _Thumbnail(file: _pickedFile!, size: size),
          Container(
            width: size,
            height: size,
            decoration: BoxDecoration(
              color: Colors.black38,
              borderRadius: BorderRadius.circular(8),
            ),
          ),
          SizedBox(
            width: size * 0.5,
            height: size * 0.5,
            child: CircularProgressIndicator(
              value: _state.uploadFraction > 0 ? _state.uploadFraction : null,
              strokeWidth: 3,
              color: theme.colorScheme.onPrimary,
            ),
          ),
          Positioned(
            bottom: 4,
            child: Text(
              '${(_state.uploadFraction * 100).round()}%',
              style: theme.textTheme.labelSmall?.copyWith(
                color: Colors.white,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ],
      );
    }

    // Done — show thumbnail with a checkmark badge
    if (_state.isDone && _pickedFile != null) {
      return Stack(
        alignment: Alignment.topRight,
        children: [
          _Thumbnail(file: _pickedFile!, size: size),
          Container(
            margin: const EdgeInsets.all(2),
            padding: const EdgeInsets.all(2),
            decoration: BoxDecoration(
              color: theme.colorScheme.primary,
              shape: BoxShape.circle,
            ),
            child: Icon(
              Icons.check,
              size: 12,
              color: theme.colorScheme.onPrimary,
            ),
          ),
        ],
      );
    }

    // Error — show retry icon
    if (_state.isError) {
      return Container(
        decoration: BoxDecoration(
          color: theme.colorScheme.errorContainer,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: theme.colorScheme.error, width: 1.5),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.error_outline, color: theme.colorScheme.error, size: 24),
            const SizedBox(height: 2),
            Text(
              'Retry',
              style: theme.textTheme.labelSmall?.copyWith(
                color: theme.colorScheme.error,
              ),
            ),
          ],
        ),
      );
    }

    // Idle (or picking) — show placeholder button
    return Container(
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: theme.colorScheme.outlineVariant,
          width: 1.5,
        ),
      ),
      child: _state.status == _PickUploadStatus.picking
          ? Center(
              child: SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: theme.colorScheme.primary,
                ),
              ),
            )
          : Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(
                  Icons.add_photo_alternate_outlined,
                  color: theme.colorScheme.onSurfaceVariant,
                  size: size * 0.38,
                ),
                const SizedBox(height: 2),
                Text(
                  'Photo',
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
    );
  }
}

// ── Thumbnail ─────────────────────────────────────────────────────────────────

class _Thumbnail extends StatelessWidget {
  final File file;
  final double size;

  const _Thumbnail({required this.file, required this.size});

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(8),
      child: Image.file(
        file,
        width: size,
        height: size,
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => Container(
          width: size,
          height: size,
          color: Theme.of(context).colorScheme.surfaceContainerHighest,
          child: const Icon(Icons.broken_image_outlined),
        ),
      ),
    );
  }
}

// ── Source Sheet ──────────────────────────────────────────────────────────────

class _SourceSheet extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            child: Text(
              'Choose photo source',
              style: theme.textTheme.titleMedium,
            ),
          ),
          const Divider(height: 16),
          ListTile(
            leading: const Icon(Icons.camera_alt_outlined),
            title: const Text('Camera'),
            onTap: () => Navigator.of(context).pop(ImageSource.camera),
          ),
          ListTile(
            leading: const Icon(Icons.photo_library_outlined),
            title: const Text('Photo library'),
            onTap: () => Navigator.of(context).pop(ImageSource.gallery),
          ),
          const SizedBox(height: 8),
        ],
      ),
    );
  }
}
