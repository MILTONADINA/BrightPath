import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/ux/motion_and_targets.dart';
import '../../../core/ux/scaled_extent.dart';
import '../../timetable/screens/timetable_screen.dart' show timetableProvider;
import '../providers/teacher_dashboard_provider.dart';
import '../domain/teacher_attendance_subtitle.dart';
import 'dashboard_states.dart';

/// "Mark Attendance" primary action card. Subtitle is driven by the teacher's
/// real first class (`/classes`); shows a calm prompt when there is no class.
class MarkAttendanceCard extends ConsumerWidget {
  const MarkAttendanceCard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final classAsync = ref.watch(teacherPrimaryClassProvider);

    final subtitle = classAsync.when(
      loading: () => 'Loading your classes…',
      error: (_, __) => 'Tap to mark attendance',
      // `/classes.capacity` is a room limit, not enrollment, and the feed has
      // no record for today's mark state. Only the class name is known.
      data: (cls) => teacherAttendanceSubtitle(cls?.name),
    );

    return Card(
      color: theme.colorScheme.primaryContainer,
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () => context.push('/attendance'),
        // Feature 40 FR-002: >= 48 dp, directional, grows with text scale.
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: kMinTapTarget),
          child: Padding(
            padding: const EdgeInsetsDirectional.all(20),
            child: Row(
              children: [
                ExcludeSemantics(
                  child: Icon(
                    Icons.checklist,
                    size: 40,
                    color: theme.colorScheme.primary,
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Mark Attendance',
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        subtitle,
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
                ExcludeSemantics(
                  child: Icon(
                    Directionality.of(context) == TextDirection.rtl
                        ? Icons.chevron_left
                        : Icons.chevron_right,
                    color: theme.colorScheme.primary,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Horizontal list of today's lessons from the real timetable, with loading
/// and empty states (no fake schedule).
class TeacherScheduleStrip extends ConsumerWidget {
  const TeacherScheduleStrip({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final scheduleAsync = ref.watch(teacherScheduleProvider);

    return scheduleAsync.when(
      loading: () => const DashboardLoading(height: 100),
      error: (_, __) => DashboardCardError(
        message: 'Could not load schedule',
        // Invalidate the SOURCE timetableProvider: invalidating only the derived
        // teacherScheduleProvider re-reads the source's cached AsyncError and
        // never re-fetches, so Retry would be a no-op.
        onRetry: () {
          ref.invalidate(timetableProvider);
          ref.invalidate(teacherScheduleProvider);
        },
      ),
      data: (slots) {
        if (slots.isEmpty) {
          return const DashboardEmptyState(
            icon: Icons.event_available_outlined,
            message: 'No classes scheduled today',
          );
        }
        // Feature 40 FR-002: the strip grows with text scale so a 200
        // percent lesson card is not clipped.
        return SizedBox(
          height: scaledExtent(context, 100),
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            itemCount: slots.length,
            itemBuilder: (_, i) =>
                _ScheduleCard(slot: slots[i], current: i == 0),
          ),
        );
      },
    );
  }
}

class _ScheduleCard extends StatelessWidget {
  final TeacherScheduleSlot slot;
  final bool current;
  const _ScheduleCard({required this.slot, required this.current});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    // Theme roles, never raw white (Feature 40 FR-018).
    final onCurrent = theme.colorScheme.onPrimary;
    return Container(
      width: scaledExtent(context, 120),
      margin: const EdgeInsetsDirectional.only(end: 12),
      padding: const EdgeInsetsDirectional.all(12),
      decoration: BoxDecoration(
        color: current ? theme.colorScheme.primary : theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(12),
        border: current
            ? null
            : Border.all(color: theme.colorScheme.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            slot.time,
            style: TextStyle(
              fontWeight: FontWeight.bold,
              color: current ? onCurrent : null,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            slot.label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w600,
              color: current ? onCurrent : null,
            ),
          ),
          Text(
            slot.subject,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 12,
              color: current
                  ? onCurrent.withValues(alpha: 0.85)
                  : theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}
