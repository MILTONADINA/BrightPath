import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../dashboard/screens/dashboard_scaffold.dart';

/// Security Home Dashboard — field entry for the security team. The two primary
/// field actions are logging a patrol-round checkpoint and reporting an
/// incident, both of which must work offline (guards walk areas with no signal).
class SecurityHomeScreen extends ConsumerWidget {
  const SecurityHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final greeting = greetingFor(DateTime.now());

    return DashboardScaffold(
      title: 'Security',
      appBarActions: [
        IconButton(
          icon: const Icon(Icons.notifications_outlined),
          tooltip: 'Messages',
          onPressed: () => context.go('/messages'),
        ),
      ],
      children: [
        Text(
          greeting,
          style: theme.textTheme.headlineSmall
              ?.copyWith(fontWeight: FontWeight.bold),
        ),
        Text(
          'Campus security',
          style: theme.textTheme.bodyMedium
              ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
        ),
        const SizedBox(height: 24),
        Row(
          children: [
            Expanded(
              child: _SecurityAction(
                icon: Icons.directions_walk,
                label: 'Patrol Round',
                color: theme.colorScheme.primary,
                onTap: () => context.go('/security/round/new'),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _SecurityAction(
                icon: Icons.report,
                label: 'Log Incident',
                color: theme.colorScheme.error,
                onTap: () => context.go('/security/incident/new'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 24),
        DashboardSection(
          title: 'Recent Activity',
          trailing: TextButton(
            onPressed: () => context.go('/security/log'),
            child: const Text('View all'),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(
              children: [
                Icon(Icons.shield_outlined,
                    color: theme.colorScheme.onSurfaceVariant),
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
          ),
        ),
      ],
    );
  }
}

class _SecurityAction extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;
  const _SecurityAction({
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      color: theme.colorScheme.surfaceContainerHighest,
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 24, horizontal: 12),
          child: Column(
            children: [
              Icon(icon, size: 36, color: color),
              const SizedBox(height: 8),
              Text(label,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleSmall
                      ?.copyWith(fontWeight: FontWeight.w600)),
            ],
          ),
        ),
      ),
    );
  }
}
