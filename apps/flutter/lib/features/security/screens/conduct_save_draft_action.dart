import 'package:material_ui/material_ui.dart';

/// Feature 60 FR-018: the "Save draft on this device" action of the conduct
/// report form. Without a signed-in school partition the button stays off
/// and the screen says plainly that nothing was saved.
class ConductSaveDraftAction extends StatelessWidget {
  const ConductSaveDraftAction({
    super.key,
    required this.signedIn,
    required this.onSave,
  });

  /// Whether a signed-in school partition exists to save into.
  final bool signedIn;

  /// Null while saving is not allowed (locked, busy or signed out).
  final VoidCallback? onSave;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        FilledButton.icon(
          key: const Key('conduct-save-draft'),
          style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
          onPressed: onSave,
          icon: const Icon(Icons.lock_outline),
          label: const Text('Save draft on this device'),
        ),
        if (!signedIn)
          const Text('Saving needs a signed-in school account. '
              'Nothing was saved.'),
      ],
    );
  }
}
