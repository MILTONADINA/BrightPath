import 'package:material_ui/material_ui.dart';

import '../models/security_incident.dart';
import '../models/security_round.dart';

/// List tile for a patrol round in the security log.
class RoundTile extends StatelessWidget {
  final SecurityRound round;

  const RoundTile({super.key, required this.round});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isIssue = round.status == 'issue';
    final subtitleParts = <String>[
      if (round.status != null && round.status!.isNotEmpty)
        securityRoundStatusLabel(round.status),
      if (round.localSyncStatus != null)
        securityRoundLocalSyncLabel(round.localSyncStatus),
    ];
    return ListTile(
      leading: CircleAvatar(
        backgroundColor: isIssue
            ? theme.colorScheme.errorContainer
            : theme.colorScheme.primaryContainer,
        child: Icon(
          isIssue ? Icons.warning : Icons.check_circle,
          color: isIssue ? theme.colorScheme.error : theme.colorScheme.primary,
          size: 20,
        ),
      ),
      title: Text(
        round.checkpoint.isEmpty ? 'Checkpoint' : round.checkpoint,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
      subtitle: subtitleParts.isEmpty ? null : Text(subtitleParts.join(' • ')),
      trailing: round.roundTime != null
          // round_time is a full ISO timestamptz string — show local HH:mm,
          // not the raw "2026-07-10T15:30:00.000Z".
          ? Text(
              formatRoundTime(round.roundTime),
              style: theme.textTheme.bodySmall,
            )
          : null,
    );
  }
}

/// List tile for a security incident in the security log.
class IncidentTile extends StatelessWidget {
  final SecurityIncident incident;

  const IncidentTile({super.key, required this.incident});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final subtitleParts = <String>[
      if (incident.incidentType.isNotEmpty) incident.incidentType,
      if (incident.location != null && incident.location!.isNotEmpty)
        incident.location!,
      if (incident.localSyncStatus != null)
        securityIncidentLocalSyncLabel(incident.localSyncStatus),
    ];
    return ListTile(
      leading: CircleAvatar(
        backgroundColor: theme.colorScheme.errorContainer,
        child: Icon(Icons.report, color: theme.colorScheme.error, size: 20),
      ),
      title: Text(
        incident.title.isEmpty ? 'Incident' : incident.title,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
      subtitle: subtitleParts.isEmpty ? null : Text(subtitleParts.join(' • ')),
      trailing: Chip(
        label: Text(securityIncidentSeverityLabel(incident.severity)),
        visualDensity: VisualDensity.compact,
      ),
    );
  }
}

/// Calm empty state shared by both security-log tabs.
class SecurityEmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;

  const SecurityEmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 48, color: theme.colorScheme.onSurfaceVariant),
          const SizedBox(height: 16),
          Text(title, style: theme.textTheme.titleMedium),
          const SizedBox(height: 8),
          Text(
            subtitle,
            textAlign: TextAlign.center,
            style: theme.textTheme.bodyMedium
                ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}
