import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/security_providers.dart';

/// Today's rounds + recent incidents summary for the Security home dashboard.
/// Reads [todayRoundsProvider] and [incidentsProvider] (both resolve errors to
/// an empty list), rendering a calm empty state until the first round/incident
/// is logged — never fabricated data.
class SecurityRecentActivity extends ConsumerWidget {
  const SecurityRecentActivity({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final roundsAsync = ref.watch(todayRoundsProvider);
    final incidentsAsync = ref.watch(incidentsProvider);

    if (roundsAsync.isLoading || incidentsAsync.isLoading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 8),
        child: Center(child: CircularProgressIndicator()),
      );
    }

    final rounds = roundsAsync.asData?.value ?? const [];
    final incidents = incidentsAsync.asData?.value ?? const [];

    if (rounds.isEmpty && incidents.isEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(
          children: [
            Icon(
              Icons.shield_outlined,
              color: theme.colorScheme.onSurfaceVariant,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                'No rounds or incidents logged yet today.',
                style: theme.textTheme.bodyMedium
                    ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              ),
            ),
          ],
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _ActivityRow(
          icon: Icons.directions_walk,
          color: theme.colorScheme.primary,
          label: '${rounds.length} round${rounds.length == 1 ? '' : 's'} today',
        ),
        if (incidents.isNotEmpty) const SizedBox(height: 8),
        if (incidents.isNotEmpty)
          _ActivityRow(
            icon: Icons.report,
            color: theme.colorScheme.error,
            label:
                '${incidents.length} incident${incidents.length == 1 ? '' : 's'} reported',
          ),
      ],
    );
  }
}

class _ActivityRow extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String label;
  const _ActivityRow({
    required this.icon,
    required this.color,
    required this.label,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Icon(icon, size: 20, color: color),
          const SizedBox(width: 12),
          Expanded(child: Text(label, style: theme.textTheme.bodyMedium)),
        ],
      ),
    );
  }
}
