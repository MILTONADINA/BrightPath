import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/time/tenant_clock_provider.dart';
import '../domain/dashboard_clock.dart';
import 'dashboard_scaffold.dart';

/// Student Home Dashboard — quick read access to the student's own day:
/// timetable, recent grades, attendance, and fee balance. Students consume
/// data (they do not mark attendance or enter grades), so every tile links to
/// a read view; fees links to the M-Pesa payment flow which students may use.
class StudentHomeScreen extends ConsumerWidget {
  const StudentHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final greeting = greetingFor(
      dashboardSchoolNow(ref.watch(tenantClockProvider)),
    );

    return DashboardScaffold(
      title: 'BrightPath',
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
          'Here is your day',
          style: theme.textTheme.bodyMedium
              ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
        ),
        const SizedBox(height: 24),
        Row(
          children: [
            _StudentTile(
              icon: Icons.schedule,
              label: 'Timetable',
              onTap: () => context.go('/timetable'),
            ),
            const SizedBox(width: 12),
            _StudentTile(
              icon: Icons.grade,
              label: 'My Grades',
              onTap: () => context.go('/grades'),
            ),
            const SizedBox(width: 12),
            _StudentTile(
              icon: Icons.message,
              label: 'Messages',
              onTap: () => context.go('/messages'),
            ),
          ],
        ),
        const SizedBox(height: 24),
        DashboardSection(
          title: 'Fees',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'View your balance and pay via M-Pesa.',
                style: theme.textTheme.bodyMedium,
              ),
              const SizedBox(height: 12),
              // 'current' is the self-resolve sentinel: PaymentApi omits the
              // studentId query param so the backend resolves the authenticated
              // caller's own invoices via parentScopeUserId, instead of passing
              // a literal the DB can never match.
              FilledButton.icon(
                // F-058: push (not go) so FeeBalanceScreen keeps an AppBar back
                // arrow — go replaces the flat top-level page (canPop=false).
                onPressed: () =>
                    context.push('/payments/fees/current?name=My%20Fees'),
                icon: const Icon(Icons.phone_android),
                label: const Text('Pay fees'),
                style: FilledButton.styleFrom(
                  minimumSize: const Size(double.infinity, 48),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _StudentTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  const _StudentTile({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Expanded(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 16),
          decoration: BoxDecoration(
            border: Border.all(color: theme.colorScheme.outlineVariant),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Column(
            children: [
              Icon(icon, color: theme.colorScheme.primary),
              const SizedBox(height: 4),
              Text(
                label,
                style: theme.textTheme.bodySmall,
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
