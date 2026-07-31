import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/performance/optimized_list.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../models/clinic_visit.dart';
import '../providers/clinic_providers.dart';

/// Recent clinic visits for the tenant. Route: /clinic/visits.
///
/// Graceful by design — the provider retains durable queued visits on API
/// errors, and otherwise shows a calm empty state. A FAB opens the form.
class ClinicVisitsScreen extends ConsumerWidget {
  const ClinicVisitsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final visitsAsync = ref.watch(clinicVisitsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Clinic Visits'),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      floatingActionButton: FloatingActionButton.extended(
        // push (not go): preserve the back stack into the new-visit form.
        onPressed: () => context.push('/clinic/visit/new'),
        icon: const Icon(Icons.add),
        label: const Text('Log Visit'),
      ),
      body: visitsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        // Provider already swallows errors → empty list; this is a safety net.
        error: (_, __) => const _ClinicEmptyState(),
        data: (visits) => RefreshIndicator(
          onRefresh: () async => ref.invalidate(clinicVisitsProvider),
          child: OptimizedList<ClinicVisit>(
            items: visits,
            padding: const EdgeInsets.symmetric(vertical: 8),
            emptyState: const _ClinicEmptyState(),
            itemBuilder: (_, visit, __) => _ClinicVisitTile(visit: visit),
          ),
        ),
      ),
    );
  }
}

class _ClinicVisitTile extends StatelessWidget {
  final ClinicVisit visit;

  const _ClinicVisitTile({required this.visit});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final subtitleParts = <String>[
      if (visit.visitTime != null && visit.visitTime!.isNotEmpty)
        visit.visitTime!,
      if (visit.status != null && visit.status!.isNotEmpty)
        clinicVisitStatusLabel(visit.status),
      if (visit.localSyncStatus != null)
        clinicVisitLocalSyncLabel(visit.localSyncStatus),
    ];
    return ListTile(
      leading: CircleAvatar(
        backgroundColor: theme.colorScheme.primaryContainer,
        child: Icon(
          Icons.medical_services,
          color: theme.colorScheme.primary,
          size: 20,
        ),
      ),
      title: Text(
        visit.complaint.isEmpty ? 'Clinic visit' : visit.complaint,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
      subtitle: subtitleParts.isEmpty ? null : Text(subtitleParts.join(' • ')),
      trailing: visit.temperature != null
          ? Text('${visit.temperature}°', style: theme.textTheme.bodySmall)
          : null,
    );
  }
}

class _ClinicEmptyState extends StatelessWidget {
  const _ClinicEmptyState();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            Icons.event_available,
            size: 48,
            color: theme.colorScheme.onSurfaceVariant,
          ),
          const SizedBox(height: 16),
          Text(
            'No clinic visits yet',
            style: theme.textTheme.titleMedium,
          ),
          const SizedBox(height: 8),
          Text(
            'Tap "Log Visit" to record a student visit.',
            style: theme.textTheme.bodyMedium
                ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}
