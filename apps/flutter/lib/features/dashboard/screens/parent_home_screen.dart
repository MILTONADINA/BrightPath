import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/time/tenant_clock_provider.dart';
import '../domain/dashboard_clock.dart';
import '../providers/dashboard_profile_provider.dart';
import '../widgets/dashboard_states.dart';
import '../widgets/parent_dashboard_widgets.dart';
import 'dashboard_scaffold.dart';

/// Parent Home Dashboard per UX_SPEC.md Section 3.3.
///
/// Data-driven: the heading uses the real signed-in parent
/// ([dashboardProfileProvider]) and the grades card reads the live
/// `/grades/assessments` feed. No hardcoded child names, grades, attendance
/// percentages, or fee figures — calm empty states render when data is
/// absent.
class ParentHomeScreen extends ConsumerWidget {
  const ParentHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final profileAsync = ref.watch(dashboardProfileProvider);
    final greeting = greetingFor(
      dashboardSchoolNow(ref.watch(tenantClockProvider)),
    );
    final name = profileAsync.maybeWhen(
      data: (p) => p.greetingName,
      orElse: () => '',
    );

    return Scaffold(
      appBar: AppBar(
        title: const Text('BrightPath'),
        actions: [
          IconButton(
            icon: const Icon(Icons.notifications_outlined),
            onPressed: () => context.go('/messages'),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              name.isEmpty ? greeting : '$greeting, $name',
              style: theme.textTheme.headlineSmall
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
            Text(
              "Your child's progress",
              style: theme.textTheme.bodyMedium
                  ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
            ),
            const SizedBox(height: 24),

            // Recent grades (from /grades/assessments).
            const ParentGradesCard(),
            const SizedBox(height: 16),

            // Attendance — no per-child attendance summary endpoint exists yet,
            // so link to the detail view rather than show a fabricated rate.
            ParentSectionCard(
              title: 'Attendance',
              trailing: TextButton(
                onPressed: () => context.go('/home'),
                child: const Text('Details'),
              ),
              child: const DashboardEmptyState(
                icon: Icons.event_available_outlined,
                message: 'Attendance summary will appear here once recorded',
              ),
            ),
            const SizedBox(height: 16),

            // Fees — links into the real payment flow.
            const ParentFeesCard(),
          ],
        ),
      ),
    );
  }
}
