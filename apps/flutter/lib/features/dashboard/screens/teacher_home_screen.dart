import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../core/time/tenant_clock_provider.dart';
import '../../../core/ux/motion_and_targets.dart';
import '../../offline/presentation/widgets/offline_entry_tile.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../domain/dashboard_clock.dart';
import '../providers/dashboard_profile_provider.dart';
import '../widgets/teacher_dashboard_widgets.dart';
import 'dashboard_scaffold.dart';

/// Teacher Home Dashboard per UX_SPEC.md Section 3.2.
///
/// Fully data-driven: the greeting uses the real signed-in user
/// ([dashboardProfileProvider]); the attendance subtitle and schedule strip
/// come from the live `/classes` and `/timetables/entries` endpoints. No
/// hardcoded names, classes, or lessons — empty states render when there is
/// no data.
class TeacherHomeScreen extends ConsumerWidget {
  const TeacherHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final now = dashboardSchoolNow(ref.watch(tenantClockProvider));
    final greeting = greetingFor(now);
    final profileAsync = ref.watch(dashboardProfileProvider);
    final name = profileAsync.maybeWhen(
      data: (p) => p.greetingName,
      orElse: () => '',
    );

    return Scaffold(
      appBar: AppBar(
        title: const Text('BrightPath'),
        actions: const [
          SyncStatusIndicator(),
          SizedBox(width: 8),
          Icon(Icons.notifications_outlined),
          SizedBox(width: 16),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              name.isEmpty ? greeting : '$greeting, $name',
              style: theme.textTheme.headlineSmall?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            Text(
              _formatDate(context, now),
              style: theme.textTheme.bodyMedium?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
            const SizedBox(height: 24),

            // Primary action — Mark Attendance (subtitle from /classes).
            const MarkAttendanceCard(),
            const SizedBox(height: 24),

            // Today's Schedule (from /timetables/entries).
            Text(
              "Today's Schedule",
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            const TeacherScheduleStrip(),
            const SizedBox(height: 24),

            // Quick Actions.
            Text(
              'Quick Actions',
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                _QuickAction(
                  icon: Icons.grade,
                  label: 'Grades',
                  onTap: () => context.go('/grades'),
                ),
                const SizedBox(width: 12),
                _QuickAction(
                  icon: Icons.message,
                  label: 'Messages',
                  onTap: () => context.go('/messages'),
                ),
                const SizedBox(width: 12),
                _QuickAction(
                  icon: Icons.schedule,
                  label: 'Timetable',
                  onTap: () => context.go('/timetable'),
                ),
              ],
            ),
            const SizedBox(height: 12),
            // Feature 27 US-27.4: native Offline section entry.
            const OfflineEntryTile(),
          ],
        ),
      ),
    );
  }

  // Feature 40 FR-012: weekday, month and numerals follow the active
  // (gate-admitted) locale rather than hard-coded English names.
  String _formatDate(BuildContext context, DateTime d) =>
      DateFormat.MMMMEEEEd(Localizations.localeOf(context).toLanguageTag())
          .format(d);
}

class _QuickAction extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  const _QuickAction({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    // Feature 40 FR-002: one labelled button per action, >= 48 dp, growing
    // with text scale; the icon is decorative.
    return Expanded(
      child: Semantics(
        button: true,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            constraints: const BoxConstraints(minHeight: kMinTapTarget),
            padding: const EdgeInsetsDirectional.symmetric(
              vertical: 16,
              horizontal: 4,
            ),
            decoration: BoxDecoration(
              border: Border.all(color: theme.colorScheme.outlineVariant),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Column(
              children: [
                ExcludeSemantics(
                  child: Icon(icon, color: theme.colorScheme.primary),
                ),
                const SizedBox(height: 4),
                Text(
                  label,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodySmall,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
