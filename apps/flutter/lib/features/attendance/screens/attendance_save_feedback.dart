import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n_context.dart';

import 'attendance_save_service.dart' show AttendanceSaveResult;

/// Shows the appropriate [SnackBar] after an attendance save operation.
void showAttendanceSaveSnackBar(
  BuildContext context, {
  required AttendanceSaveResult result,
  required int presentCount,
  required int absentCount,
}) {
  if (!context.mounted) return;

  if (result.success && !result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          context.l10n.attendanceSavedSummary(presentCount, absentCount),
        ),
        duration: const Duration(seconds: 5),
      ),
    );
  } else if (result.success && result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        // Feature 40 FR-018: the pending state is carried by an icon plus
        // text in the theme's snack bar colours; a raw palette colour
        // (formerly orange) is never the only signal and never overrides
        // the contrast-checked theme.
        content: Row(
          children: [
            Icon(
              Icons.cloud_upload_outlined,
              color: Theme.of(context).colorScheme.onInverseSurface,
            ),
            const SizedBox(width: 12),
            Expanded(child: Text(context.l10n.savedOfflineWillSync)),
          ],
        ),
      ),
    );
  } else {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        // Feature 40 FR-018: never surface raw server/transport details to the
        // teacher; show a consistent recovery message instead.
        content: Text(context.l10n.failedSaveAttendance),
      ),
    );
  }
}
