import 'package:material_ui/material_ui.dart';

import '../models/round_view.dart';

/// Provenance labels (feature 33 Screen Requirements). Each chip carries an
/// icon AND text, so status is never colour-only.
class ProvenanceCopy {
  static const capturedOffline = 'captured offline';
  static const noLocation = 'no location';
  static const late = 'late';
  static const issue = 'issue reported';
}

/// The provenance labels that apply to [observation], in a stable order.
List<String> provenanceLabels(RoundObservation observation) => [
  if (observation.capturedOffline) ProvenanceCopy.capturedOffline,
  if (!observation.locationPresent) ProvenanceCopy.noLocation,
  if (observation.late) ProvenanceCopy.late,
  if (observation.status == 'issue') ProvenanceCopy.issue,
];

IconData _iconFor(String label) => switch (label) {
  ProvenanceCopy.capturedOffline => Icons.cloud_off_outlined,
  ProvenanceCopy.noLocation => Icons.location_off_outlined,
  ProvenanceCopy.late => Icons.schedule_outlined,
  _ => Icons.report_outlined,
};

class ProvenanceChips extends StatelessWidget {
  const ProvenanceChips({super.key, required this.observation});

  final RoundObservation observation;

  @override
  Widget build(BuildContext context) {
    final labels = provenanceLabels(observation);
    if (labels.isEmpty) return const SizedBox.shrink();
    return Wrap(
      spacing: 6,
      runSpacing: 4,
      children: [
        for (final label in labels)
          Chip(
            avatar: Icon(_iconFor(label), size: 18),
            label: Text(label),
            visualDensity: VisualDensity.compact,
          ),
      ],
    );
  }
}
