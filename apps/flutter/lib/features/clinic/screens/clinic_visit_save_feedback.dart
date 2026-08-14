import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'clinic_visit_save_service.dart' show ClinicVisitSaveResult;

/// Shows the appropriate [SnackBar] after a clinic-visit save operation.
void showClinicVisitSaveSnackBar(
  BuildContext context, {
  required ClinicVisitSaveResult result,
}) {
  if (!context.mounted) return;

  if (result.success && !result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Clinic visit saved')),
    );
  } else if (result.success && result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: const Text('Saved offline — will sync when connected'),
        backgroundColor: Colors.orange.shade700,
      ),
    );
  } else {
    debugPrint('[ClinicVisit] save failed: ${result.errorMessage}');
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text(
          'Could not save the clinic visit. Check the details and try again.',
        ),
      ),
    );
  }
}
