import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/time/tenant_clock_provider.dart';
import '../../../l10n/l10n_context.dart';
import '../../../shared/widgets/data_load_error.dart';
import '../../dashboard/screens/dashboard_scaffold.dart';
import '../data/student_directory_sync.dart';
import '../domain/clinic_greeting_clock.dart';
import '../models/clinic_visit.dart';
import '../providers/clinic_providers.dart';

/// Offline-first point-of-care dashboard for school nurses.
class NurseHomeScreen extends ConsumerWidget {
  const NurseHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(clinicStudentDirectoryPrimeProvider);
    final theme = Theme.of(context);
    final greeting = context.localizedGreeting(
      clinicGreetingInstant(ref.watch(tenantClockProvider)),
    );

    return DashboardScaffold(
      title: context.l10n.clinic,
      appBarActions: [
        IconButton(
          icon: const Icon(Icons.notifications_outlined),
          tooltip: context.l10n.messages,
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
          context.l10n.schoolClinic,
          style: theme.textTheme.bodyMedium
              ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
        ),
        const SizedBox(height: 24),
        Card(
          color: theme.colorScheme.primaryContainer,
          child: InkWell(
            borderRadius: BorderRadius.circular(12),
            // push (not go): keep the home screen on the back stack so the
            // form gets a back arrow and abandoning it returns here.
            onTap: () => context.push('/clinic/visit/new'),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Row(
                children: [
                  Icon(
                    Icons.medical_services,
                    size: 40,
                    color: theme.colorScheme.primary,
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          context.l10n.logClinicVisit,
                          style: theme.textTheme.titleMedium
                              ?.copyWith(fontWeight: FontWeight.bold),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          context.l10n.worksOfflineSync,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: theme.colorScheme.onSurfaceVariant,
                          ),
                        ),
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
          title: context.l10n.todaysVisits,
          trailing: TextButton(
            onPressed: () => context.push('/clinic/visits'),
            child: Text(context.l10n.viewAll),
          ),
          child: const _ClinicTodayContent(),
        ),
      ],
    );
  }
}

/// Today's durable offline/online clinic-visit summary.
class _ClinicTodayContent extends ConsumerWidget {
  const _ClinicTodayContent();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final visitsAsync = ref.watch(todayClinicVisitsProvider);
    return visitsAsync.when(
      loading: () => const Padding(
        padding: EdgeInsets.symmetric(vertical: 8),
        child: Center(child: CircularProgressIndicator()),
      ),
      error: (_, __) => DataLoadError(
        compact: true,
        onRetry: () => ref.invalidate(todayClinicVisitsProvider),
      ),
      data: (visits) =>
          visits.isEmpty ? const _ClinicTodayEmpty() : _ClinicTodayList(visits),
    );
  }
}

/// Empty state for today's visits.
class _ClinicTodayEmpty extends StatelessWidget {
  const _ClinicTodayEmpty();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Icon(
            Icons.event_available,
            color: theme.colorScheme.onSurfaceVariant,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              context.l10n.noVisitsToday,
              style: theme.textTheme.bodyMedium
                  ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }
}

/// Count + a short list of today's visits.
class _ClinicTodayList extends StatelessWidget {
  final List<ClinicVisit> visits;

  const _ClinicTodayList(this.visits);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final preview = visits.take(3).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          context.l10n.visitsToday(visits.length),
          style:
              theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 8),
        for (final v in preview)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Row(
              children: [
                Icon(
                  Icons.medical_services,
                  size: 18,
                  color: theme.colorScheme.primary,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    v.complaint.isEmpty
                        ? context.l10n.clinicVisit
                        : v.complaint,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodyMedium,
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
