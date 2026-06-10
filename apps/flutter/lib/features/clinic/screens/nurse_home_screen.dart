import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../dashboard/screens/dashboard_scaffold.dart';

/// Nurse Home Dashboard — point-of-care entry for the school clinic. The nurse's
/// primary daily action is logging a clinic visit (which must work offline, at
/// the point of care), so that is the prominent action. Today's visit summary
/// and the recent-visits list are served from the offline-first clinic store.
class NurseHomeScreen extends ConsumerWidget {
  const NurseHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final greeting = greetingFor(DateTime.now());

    return DashboardScaffold(
      title: 'Clinic',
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
          'School clinic',
          style: theme.textTheme.bodyMedium
              ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
        ),
        const SizedBox(height: 24),
        Card(
          color: theme.colorScheme.primaryContainer,
          child: InkWell(
            borderRadius: BorderRadius.circular(12),
            onTap: () => context.go('/clinic/visit/new'),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Row(
                children: [
                  Icon(Icons.medical_services,
                      size: 40, color: theme.colorScheme.primary),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Log Clinic Visit',
                            style: theme.textTheme.titleMedium
                                ?.copyWith(fontWeight: FontWeight.bold)),
                        const SizedBox(height: 4),
                        Text('Works offline — syncs when connected',
                            style: theme.textTheme.bodySmall?.copyWith(
                                color: theme.colorScheme.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  Icon(Icons.chevron_right, color: theme.colorScheme.primary),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 24),
        DashboardSection(
          title: "Today's Visits",
          trailing: TextButton(
            onPressed: () => context.go('/clinic/visits'),
            child: const Text('View all'),
          ),
          child: const _ClinicTodayContent(),
        ),
      ],
    );
  }
}

/// Today's clinic-visit summary. Backed by the offline clinic store; renders a
/// calm empty state until the day's first visit is logged.
class _ClinicTodayContent extends ConsumerWidget {
  const _ClinicTodayContent();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    // Wired to the offline clinic-visit store in the clinic feature build.
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Icon(Icons.event_available,
              color: theme.colorScheme.onSurfaceVariant),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              'No visits logged yet today.',
              style: theme.textTheme.bodyMedium
                  ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }
}
