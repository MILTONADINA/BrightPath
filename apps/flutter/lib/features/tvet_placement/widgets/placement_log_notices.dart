import 'package:material_ui/material_ui.dart';

import '../domain/placement_log_policy.dart';

/// Shown instead of any authoring control while the journey is disabled.
class PlacementLogDisabledNotice extends StatelessWidget {
  const PlacementLogDisabledNotice({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Semantics(
      liveRegion: true,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.info_outline,
              size: 40,
              color: theme.colorScheme.onSurfaceVariant,
            ),
            const SizedBox(height: 12),
            Text(
              kTvetPlacementLogDisabledReason,
              textAlign: TextAlign.center,
              style: theme.textTheme.bodyLarge,
            ),
          ],
        ),
      ),
    );
  }
}

/// A one-line banner: an entry is a claim until a supervisor attests the
/// exact version (spec UX copy; FR-008, FR-014).
class PlacementLogClaimBanner extends StatelessWidget {
  const PlacementLogClaimBanner({super.key, this.unsynced});

  final int? unsynced;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final count = unsynced ?? 0;
    return Material(
      color: theme.colorScheme.surfaceContainerHighest,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Each entry is a claim until a supervisor attests it.',
              style: theme.textTheme.bodyMedium,
            ),
            if (count > 0) ...[
              const SizedBox(height: 4),
              Semantics(
                liveRegion: true,
                child: Text(
                  '$count ${count == 1 ? 'entry is' : 'entries are'} only on '
                  'this phone. If the phone is lost before sending, they '
                  'are lost.',
                  style: theme.textTheme.bodySmall,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
