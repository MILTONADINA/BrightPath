import 'package:flutter/material.dart';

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
        content: Text(context.l10n.savedOfflineWillSync),
        backgroundColor: Colors.orange.shade700,
      ),
    );
  } else {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(result.errorMessage ?? context.l10n.failedSaveAttendance),
      ),
    );
  }
}
