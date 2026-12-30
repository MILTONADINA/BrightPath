import 'package:material_ui/material_ui.dart';

import '../data/transport_copy.dart';
import '../models/transport_manifest.dart';

/// How one manifest row may be presented right now.
enum TransportRowView {
  /// Confirmed server state (online, nothing queued for this learner).
  confirmed,

  /// A capture for this learner is held on the device, not confirmed.
  savedOnDevice,

  /// Offline/outage: the custody state cannot be confirmed, so none is shown.
  unconfirmed,
}

({IconData icon, String text}) transportStateLabel(
  TransportManifestLearner learner,
  TransportRowView view,
) {
  // An uncertain handover is a safety flag, not a custody claim: it stays
  // visible in every view until a named human resolves it (FR-002).
  if (learner.isUncertain) {
    return (icon: Icons.report_outlined, text: 'Handover uncertain');
  }
  switch (view) {
    case TransportRowView.savedOnDevice:
      return (icon: Icons.phone_android, text: 'Saved on this device');
    case TransportRowView.unconfirmed:
      return (icon: Icons.help_outline, text: 'Not confirmed');
    case TransportRowView.confirmed:
      return switch (learner.state) {
        'boarded' => (icon: Icons.login, text: 'Boarding recorded'),
        'alighted' => (icon: Icons.logout, text: 'Handover recorded'),
        _ => (icon: Icons.event_seat_outlined, text: 'Assigned, not boarded'),
      };
  }
}

class TransportLearnerTile extends StatelessWidget {
  final TransportManifestLearner learner;
  final TransportRowView view;
  final VoidCallback? onBoard;
  final VoidCallback? onAlight;

  const TransportLearnerTile({
    super.key,
    required this.learner,
    required this.view,
    this.onBoard,
    this.onAlight,
  });

  @override
  Widget build(BuildContext context) {
    final label = transportStateLabel(learner, view);
    final scheme = Theme.of(context).colorScheme;
    final canAct = !learner.isUncertain;
    return Card(
      color: learner.isUncertain ? scheme.errorContainer : null,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(learner.name, style: Theme.of(context).textTheme.titleMedium),
            Text(learner.admissionNumber),
            const SizedBox(height: 4),
            Row(
              children: [
                Icon(label.icon, size: 20),
                const SizedBox(width: 6),
                Flexible(child: Text(label.text)),
              ],
            ),
            if (learner.isUncertain)
              const Padding(
                padding: EdgeInsets.only(top: 4),
                child: Text(TransportCopy.handoverUnconfirmed),
              ),
            if (canAct)
              Wrap(
                spacing: 8,
                children: [
                  if (learner.state == 'assigned' ||
                      view != TransportRowView.confirmed)
                    _ActionButton(
                      label: 'Board',
                      icon: Icons.login,
                      onPressed: onBoard,
                    ),
                  if (learner.state == 'boarded' ||
                      view != TransportRowView.confirmed)
                    _ActionButton(
                      label: 'Alight',
                      icon: Icons.logout,
                      onPressed: onAlight,
                    ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}

class _ActionButton extends StatelessWidget {
  final String label;
  final IconData icon;
  final VoidCallback? onPressed;

  const _ActionButton({
    required this.label,
    required this.icon,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) => FilledButton.tonalIcon(
    style: FilledButton.styleFrom(minimumSize: const Size(96, 48)),
    onPressed: onPressed,
    icon: Icon(icon),
    label: Text(label),
  );
}
