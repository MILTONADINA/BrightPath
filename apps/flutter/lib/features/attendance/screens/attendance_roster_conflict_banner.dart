import 'package:material_ui/material_ui.dart';

/// Typed roster-conflict state (FR-002): the server roster changed since this
/// register was opened. The teacher's marks are kept; reloading re-keys them
/// onto the current roster (new learners stay unmarked) for review before a
/// new save. Nothing is committed from here.
class AttendanceRosterConflictBanner extends StatelessWidget {
  final VoidCallback onReload;
  final bool isReloading;

  const AttendanceRosterConflictBanner({
    super.key,
    required this.onReload,
    this.isReloading = false,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Semantics(
      liveRegion: true,
      child: MaterialBanner(
        backgroundColor: theme.colorScheme.errorContainer,
        content: Text(
          'The roster changed on the server. Your marks are kept. Reload the '
          'roster, review every learner, then save again.',
          style: TextStyle(color: theme.colorScheme.onErrorContainer),
        ),
        actions: [
          TextButton(
            onPressed: isReloading ? null : onReload,
            child: const Text('Reload roster'),
          ),
        ],
      ),
    );
  }
}

/// An honest notice when the server roster cannot be used (for example no
/// published attendance policy). Save stays disabled; there is no fallback.
class AttendanceConfiguredNotice extends StatelessWidget {
  final String message;

  const AttendanceConfiguredNotice({super.key, required this.message});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Semantics(
      liveRegion: true,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(12),
        color: theme.colorScheme.secondaryContainer,
        child: Text(
          message,
          style: TextStyle(color: theme.colorScheme.onSecondaryContainer),
        ),
      ),
    );
  }
}
