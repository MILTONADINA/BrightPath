import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/widgets/data_load_error.dart';
import '../data/security_api.dart';
import '../providers/security_providers.dart';

String _roundLabel(TodayRoundsSummary today) => today.serverTotalAvailable
    ? '${today.total} round${today.total == 1 ? '' : 's'} today'
        '${today.pendingCount == 0 ? '' : ' (+${today.pendingCount} pending)'}'
    : '${today.pendingCount} pending round'
        '${today.pendingCount == 1 ? '' : 's'}; server total unavailable';

/// Today's rounds + recent incidents summary for the Security home dashboard.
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

    if (incidentsAsync.hasError) {
      return DataLoadError(
        compact: true,
        onRetry: () => ref.invalidate(incidentsProvider),
      );
    }

    final today = roundsAsync.asData?.value;
    final rounds = today?.rounds ?? const [];
    final incidents = incidentsAsync.asData?.value ?? const [];
    final roundTotalUnavailable = roundsAsync.hasError ||
        today == null ||
        (!today.serverTotalAvailable && rounds.isEmpty);

    if (today != null &&
        today.serverTotalAvailable &&
        today.total == 0 &&
        today.pendingCount == 0 &&
        incidents.isEmpty) {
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
        if (roundTotalUnavailable)
          const _UnavailableRow()
        else
          _ActivityRow(
            icon: Icons.directions_walk,
            color: theme.colorScheme.primary,
            label: _roundLabel(today),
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

class _UnavailableRow extends StatelessWidget {
  const _UnavailableRow();

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(
          children: [
            Icon(
              Icons.cloud_off_outlined,
              color: Theme.of(context).colorScheme.error,
            ),
            const SizedBox(width: 12),
            const Expanded(
              child:
                  Text('Today\'s patrol total is unavailable. Please retry.'),
            ),
          ],
        ),
      );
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
