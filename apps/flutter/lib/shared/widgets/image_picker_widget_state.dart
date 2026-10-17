// ── State for image_picker_widget.dart ───────────────────────────────────────

/// Tracks the lifecycle of a single image pick + upload action.
enum PickUploadStatus { idle, picking, uploading, queued, done, error }

class PickUploadState {
  final PickUploadStatus status;
  final double uploadFraction; // 0.0–1.0 during upload
  final String? resultUrl; // populated on success
  final String? errorMessage;

  const PickUploadState({
    this.status = PickUploadStatus.idle,
    this.uploadFraction = 0,
    this.resultUrl,
    this.errorMessage,
  });

  PickUploadState copyWith({
    PickUploadStatus? status,
    double? uploadFraction,
    String? resultUrl,
    String? errorMessage,
  }) {
    return PickUploadState(
      status: status ?? this.status,
      uploadFraction: uploadFraction ?? this.uploadFraction,
      resultUrl: resultUrl ?? this.resultUrl,
      errorMessage: errorMessage ?? this.errorMessage,
    );
  }

  bool get isIdle => status == PickUploadStatus.idle;
  bool get isUploading => status == PickUploadStatus.uploading;
  bool get isQueued => status == PickUploadStatus.queued;
  bool get isDone => status == PickUploadStatus.done;
  bool get isError => status == PickUploadStatus.error;
  bool get blocksNewPick => isUploading || isQueued;
}
