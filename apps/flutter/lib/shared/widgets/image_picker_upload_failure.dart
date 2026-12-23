import '../../core/services/file_upload_models.dart';
import 'image_picker_widget_state.dart';

/// Maps every upload failure to a terminal, retryable UI state. In particular,
/// an ownership/staging exception must not leave the picker stuck uploading.
/// [nothingSaved] is the localised line for a send that left nothing behind.
PickUploadState pickUploadFailureState(Object error, {String? nothingSaved}) {
  if (error is FileUploadNotSavedException) {
    return PickUploadState(
      status: PickUploadStatus.error,
      errorMessage: nothingSaved ?? error.message,
    );
  }
  if (error is FileUploadOfflineException) {
    return PickUploadState(
      status: PickUploadStatus.queued,
      errorMessage: error.message,
    );
  }
  if (error is FileUploadException) {
    return PickUploadState(
      status: PickUploadStatus.error,
      errorMessage: error.message,
    );
  }
  return const PickUploadState(
    status: PickUploadStatus.error,
    errorMessage: 'Upload could not start. Tap to retry.',
  );
}
