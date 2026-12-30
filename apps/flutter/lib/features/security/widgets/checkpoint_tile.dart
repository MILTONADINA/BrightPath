import 'package:material_ui/material_ui.dart';

import '../data/queued_observations.dart';
import '../models/round_view.dart';
import 'provenance_chips.dart';

/// Per-checkpoint local display state. None of these is "complete": a round's
/// completion is only ever the server's computed state (FR-011).
enum CheckpointDisplay { notObserved, queued, needsAttention, observed }

const checkpointDisplayText = {
  CheckpointDisplay.notObserved: 'Not yet observed',
  CheckpointDisplay.queued: 'Saved on this device, waiting to send',
  CheckpointDisplay.needsAttention: 'Not sent - needs your attention',
  CheckpointDisplay.observed: 'Observation received by the server',
};

const _icons = {
  CheckpointDisplay.notObserved: Icons.radio_button_unchecked,
  CheckpointDisplay.queued: Icons.cloud_upload_outlined,
  CheckpointDisplay.needsAttention: Icons.error_outline,
  CheckpointDisplay.observed: Icons.check_circle_outline,
};

/// Resolves the display state of [checkpoint] from server and queued rows.
({CheckpointDisplay display, RoundObservation? latest}) checkpointState(
  String checkpoint,
  List<RoundObservation> server,
  List<QueuedObservation> queued,
) {
  final own = [
    for (final o in server)
      if (o.checkpoint == checkpoint) o,
  ];
  if (own.isNotEmpty) {
    return (display: CheckpointDisplay.observed, latest: own.last);
  }
  final local = [
    for (final q in queued)
      if (q.observation.checkpoint == checkpoint) q,
  ];
  if (local.isEmpty) {
    return (display: CheckpointDisplay.notObserved, latest: null);
  }
  final display = local.any((q) => q.needsAttention)
      ? CheckpointDisplay.needsAttention
      : CheckpointDisplay.queued;
  return (display: display, latest: local.first.observation);
}

/// Screen-reader label for one checkpoint (Screen Requirements: labels on
/// every checkpoint).
String checkpointSemanticsLabel(
  String checkpoint,
  CheckpointDisplay display,
  RoundObservation? latest,
) {
  final parts = [
    'Checkpoint $checkpoint',
    checkpointDisplayText[display]!,
    if (latest != null) ...provenanceLabels(latest),
  ];
  return parts.join(', ');
}

class CheckpointTile extends StatelessWidget {
  const CheckpointTile({
    super.key,
    required this.checkpoint,
    required this.display,
    required this.latest,
    required this.onRecord,
  });

  final String checkpoint;
  final CheckpointDisplay display;
  final RoundObservation? latest;
  final VoidCallback onRecord;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: checkpointSemanticsLabel(checkpoint, display, latest),
      button: true,
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 56),
        child: ListTile(
          leading: Icon(_icons[display]),
          title: Text(checkpoint),
          subtitle: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(checkpointDisplayText[display]!),
              if (latest != null) ...[
                const SizedBox(height: 4),
                ProvenanceChips(observation: latest!),
              ],
            ],
          ),
          trailing: const Icon(Icons.chevron_right),
          onTap: onRecord,
        ),
      ),
    );
  }
}
