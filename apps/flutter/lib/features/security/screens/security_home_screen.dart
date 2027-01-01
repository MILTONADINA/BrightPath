import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/time/tenant_clock_provider.dart';
import '../../dashboard/domain/dashboard_clock.dart';
import '../../dashboard/screens/dashboard_scaffold.dart';
import '../../offline/presentation/widgets/offline_entry_tile.dart';
import 'conduct_report_screen.dart';
import '../widgets/security_outage_panel.dart';
import 'security_recent_activity.dart';

/// Security Home Dashboard — field entry for the security team. The two primary
/// field actions are logging a patrol-round checkpoint and reporting an
/// incident, both of which must work offline (guards walk areas with no signal).
class SecurityHomeScreen extends ConsumerWidget {
  const SecurityHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final greeting = greetingFor(
      dashboardSchoolNow(ref.watch(tenantClockProvider)),
    );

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
        const SizedBox(height: 16),
        // FR-008: pinned while offline or the backend is unavailable.
        const SecurityOutagePanel(),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: _SecurityAction(
                icon: Icons.directions_walk,
                label: "Today's Rounds",
                color: theme.colorScheme.primary,
                // push (not go): keep home on the back stack so the forms
                // get a back arrow and abandoning one returns here.
                onTap: () => context.push('/security/rounds'),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _SecurityAction(
                icon: Icons.report,
                label: 'Log Incident',
                color: theme.colorScheme.error,
                onTap: () => context.push('/security/incident/new'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        _SecurityAction(
          key: const Key('security-conduct-report'),
          icon: Icons.edit_note,
          label: 'Conduct Report',
          color: theme.colorScheme.secondary,
          // Feature 60 draft screen: pushed imperatively so no router table
          // edit is needed; drafts stay encrypted on this device only.
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => const ConductReportScreen(),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _SecurityAction(
          icon: Icons.badge_outlined,
          label: 'Visitor Entry',
          color: theme.colorScheme.secondary,
          onTap: () => context.push('/security/visitors/new'),
        ),
        const SizedBox(height: 12),
        // Patrol rounds are kept on this device: the way to that saved work.
        const OfflineEntryTile(),
        const SizedBox(height: 24),
        DashboardSection(
          title: 'Recent Activity',
          trailing: TextButton(
            onPressed: () => context.push('/security/log'),
            child: const Text('View all'),
          ),
          child: const SecurityRecentActivity(),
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
    super.key,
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
              Text(
                label,
                textAlign: TextAlign.center,
                style: theme.textTheme.titleSmall
                    ?.copyWith(fontWeight: FontWeight.w600),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
