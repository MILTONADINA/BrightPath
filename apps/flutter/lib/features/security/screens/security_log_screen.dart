import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/performance/optimized_list.dart';
import '../../../shared/widgets/data_load_error.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../models/security_incident.dart';
import '../models/security_round.dart';
import '../providers/security_providers.dart';
import 'security_log_tiles.dart';
import '../widgets/security_outage_panel.dart';

/// Security log. Route: /security/log. Two tabs — Rounds and Incidents — each
/// with a calm empty state after an authoritative empty response. Failed reads
/// remain visibly retryable. Each tab has a FAB to its form.
class SecurityLogScreen extends ConsumerWidget {
  const SecurityLogScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Security Log'),
          actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
          bottom: const TabBar(
            tabs: [
              Tab(text: 'Rounds'),
              Tab(text: 'Incidents'),
            ],
          ),
        ),
        body: const Column(
          children: [
            Padding(
              padding: EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: SecurityOutagePanel(),
            ),
            Expanded(
              child: TabBarView(children: [_RoundsTab(), _IncidentsTab()]),
            ),
          ],
        ),
      ),
    );
  }
}

class _RoundsTab extends ConsumerWidget {
  const _RoundsTab();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final roundsAsync = ref.watch(roundsProvider);
    const empty = SecurityEmptyState(
      icon: Icons.directions_walk,
      title: 'No rounds yet',
      subtitle: 'Tap "New Round" to log a patrol checkpoint.',
    );
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'round-fab',
        // push (not go): preserve the back stack into the form.
        onPressed: () => context.push('/security/round/new'),
        icon: const Icon(Icons.add),
        label: const Text('New Round'),
      ),
      body: roundsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (_, __) => DataLoadError(
          onRetry: () => ref.invalidate(roundsProvider),
        ),
        data: (rounds) => RefreshIndicator(
          onRefresh: () async => ref.invalidate(roundsProvider),
          child: OptimizedList<SecurityRound>(
            items: rounds,
            padding: const EdgeInsets.symmetric(vertical: 8),
            emptyState: empty,
            itemBuilder: (_, round, __) => RoundTile(round: round),
          ),
        ),
      ),
    );
  }
}

class _IncidentsTab extends ConsumerWidget {
  const _IncidentsTab();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final incidentsAsync = ref.watch(incidentsProvider);
    const empty = SecurityEmptyState(
      icon: Icons.report_outlined,
      title: 'No incidents yet',
      subtitle: 'Tap "New Incident" to report a security event.',
    );
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'incident-fab',
        // push (not go): preserve the back stack into the form.
        onPressed: () => context.push('/security/incident/new'),
        icon: const Icon(Icons.report),
        label: const Text('New Incident'),
      ),
      body: incidentsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (_, __) => DataLoadError(
          onRetry: () => ref.invalidate(incidentsProvider),
        ),
        data: (incidents) => RefreshIndicator(
          onRefresh: () async => ref.invalidate(incidentsProvider),
          child: OptimizedList<SecurityIncident>(
            items: incidents,
            padding: const EdgeInsets.symmetric(vertical: 8),
            emptyState: empty,
            itemBuilder: (_, incident, __) => IncidentTile(incident: incident),
          ),
        ),
      ),
    );
  }
}
