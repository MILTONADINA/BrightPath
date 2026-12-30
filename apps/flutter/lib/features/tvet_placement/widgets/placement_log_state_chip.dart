import 'package:material_ui/material_ui.dart';

import '../domain/placement_log_policy.dart';
import '../domain/placement_log_state.dart';

/// Learner-facing label for each local state (spec UX "Native offline
/// states": Saved on this phone / Waiting to send / Sent / Needs your
/// attention). "Sent" is used only for a server-acknowledged version, and
/// even then the entry stays a claim until a supervisor attests it.
String placementLogStateLabel(PlacementLogState s) => switch (s) {
  PlacementLogState.draft => 'Not saved',
  PlacementLogState.locallySaved => 'Saved on this phone',
  PlacementLogState.pending => 'Waiting to send',
  PlacementLogState.sent => 'Sending…',
  PlacementLogState.committed => 'Sent',
  PlacementLogState.conflicted => 'Needs your attention: changed elsewhere',
  PlacementLogState.rejected => 'Needs your attention: not accepted',
  PlacementLogState.indeterminate => 'Needs your attention: not confirmed',
  PlacementLogState.locked => 'Locked until you sign in again',
};

IconData _icon(PlacementLogState s) => switch (s) {
  PlacementLogState.committed => Icons.cloud_done_outlined,
  PlacementLogState.pending || PlacementLogState.sent => Icons.schedule,
  PlacementLogState.locked => Icons.lock_outline,
  _ when s.needsAttention => Icons.error_outline,
  _ => Icons.phone_android,
};

/// Text + icon chip; colour is never the only cue (WCAG 2.2 AA).
class PlacementLogStateChip extends StatelessWidget {
  const PlacementLogStateChip({super.key, required this.state});

  final PlacementLogState state;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final attention = state.needsAttention;
    final label = placementLogStateLabel(state);
    return Semantics(
      label: 'Entry status: $label',
      excludeSemantics: true,
      child: Chip(
        avatar: Icon(
          _icon(state),
          size: 18,
          color: attention ? scheme.onErrorContainer : scheme.onSurfaceVariant,
        ),
        label: Text(label),
        backgroundColor: attention ? scheme.errorContainer : null,
        materialTapTargetSize: MaterialTapTargetSize.padded,
        visualDensity: VisualDensity.standard,
      ),
    );
  }
}

/// Plain-language text for a local refusal. Every message says that nothing
/// was saved, because nothing was.
String placementLogRefusalMessage(String code) => switch (code) {
  PlacementLogRefusal.journeyDisabled => kTvetPlacementLogDisabledReason,
  PlacementLogRefusal.boundsUnapproved =>
    'Not saved. Saving placement logs on this phone has not been '
        'approved by your school yet.',
  PlacementLogRefusal.capacityReached =>
    'Not saved. This phone already holds the most unsent entries it is '
        'allowed to. Connect to send them, then try again.',
  PlacementLogRefusal.storageFailed =>
    'Not saved. Your phone could not store the entry (it may be full). '
        'Free some space and try again.',
  PlacementLogRefusal.ownerUnavailable =>
    'Not saved. Your account and school are still loading. Try again.',
  PlacementLogRefusal.contentInvalid =>
    'Not saved. Check the date and describe what you did.',
  _ => 'Not saved. Try again.',
};
