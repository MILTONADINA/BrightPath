import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n_context.dart';
import 'clinic_visit_save_service.dart' show ClinicVisitSaveResult;

/// Shows the appropriate [SnackBar] after a clinic-visit save operation.
void showClinicVisitSaveSnackBar(
  BuildContext context, {
  required ClinicVisitSaveResult result,
}) {
  if (!context.mounted) return;

  if (result.success && !result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(context.l10n.clinicVisitSaved)),
    );
  } else if (result.success && result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(context.l10n.savedOfflineWillSync),
        backgroundColor: Colors.orange.shade700,
      ),
    );
  } else {
    debugPrint('[ClinicVisit] save failed: ${result.errorMessage}');
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          context.l10n.couldNotSaveClinicVisit,
        ),
      ),
    );
  }
}
