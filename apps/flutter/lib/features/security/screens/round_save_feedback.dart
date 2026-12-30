import 'package:material_ui/material_ui.dart';

import 'round_save_service.dart';

void showRoundSaveSnackBar(
  BuildContext context, {
  required RoundSaveResult result,
}) {
  if (!context.mounted) return;
  final text = result.success
      ? result.savedOffline
          ? 'Saved offline — will sync when connected'
          : 'Round saved'
      : 'Failed to save round: ${result.errorMessage}';
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(
      content: Text(text),
      backgroundColor: result.savedOffline ? Colors.orange.shade700 : null,
    ),
  );
}
