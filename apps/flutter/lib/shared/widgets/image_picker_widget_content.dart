import 'dart:io';
import 'package:material_ui/material_ui.dart';
import 'image_picker_widget_content_parts.dart';
import 'image_picker_widget_queued_box.dart';
import 'image_picker_widget_state.dart';

/// Builds the content inside [ImagePickerWidget] based on the current
/// [PickUploadState]. Extracted so the widget file stays small.
class ImagePickerContent extends StatelessWidget {
  final PickUploadState state;
  final File? pickedFile;
  final double size;

  const ImagePickerContent({
    super.key,
    required this.state,
    required this.pickedFile,
    required this.size,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    if (state.isUploading && pickedFile != null) {
      return UploadingStack(
        theme: theme,
        file: pickedFile!,
        size: size,
        fraction: state.uploadFraction,
      );
    }

    if (state.isDone && pickedFile != null) {
      return DoneStack(theme: theme, file: pickedFile!, size: size);
    }

    if (state.isQueued) return QueuedBox(theme: theme);

    if (state.isError) {
      return ErrorBox(theme: theme);
    }

    return IdleBox(
      theme: theme,
      size: size,
      isPicking: state.status == PickUploadStatus.picking,
    );
  }
}
