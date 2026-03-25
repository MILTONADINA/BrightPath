import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../../attendance/screens/attendance_list_screen.dart';

/// Teacher Home Dashboard per UX_SPEC.md Section 3.2
class TeacherHomeScreen extends ConsumerWidget {
  const TeacherHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final now = DateTime.now();
    final greeting = now.hour < 12 ? 'Good morning' : now.hour < 17 ? 'Good afternoon' : 'Good evening';

    return Scaffold(
      appBar: AppBar(
        title: const Text('BrightPath'),
        actions: const [SyncStatusIndicator(), SizedBox(width: 8), Icon(Icons.notifications_outlined), SizedBox(width: 16)],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Greeting
            Text('$greeting, Ms. Wanjiku', style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.bold)),
            Text(_formatDate(now), style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
            const SizedBox(height: 24),

            // Primary action — Mark Attendance
            Card(
              color: theme.colorScheme.primaryContainer,
              child: InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: () => Navigator.push(context, MaterialPageRoute<void>(
                  builder: (_) => const MarkAttendanceScreen(classId: '1', className: 'Class 3A', studentCount: 48),
                )),
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Row(
                    children: [
                      Icon(Icons.checklist, size: 40, color: theme.colorScheme.primary),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Mark Attendance', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                            const SizedBox(height: 4),
                            Text('Class 3A · 48 students · Not marked', style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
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

            // Today's Schedule
            Text("Today's Schedule", style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
            const SizedBox(height: 12),
            SizedBox(
              height: 100,
              child: ListView(
                scrollDirection: Axis.horizontal,
                children: [
                  const _ScheduleCard(time: '8:00', cls: '3A', subject: 'Math', isCurrent: true),
                  const _ScheduleCard(time: '10:00', cls: '4B', subject: 'Math', isCurrent: false),
                  const _ScheduleCard(time: '2:00', cls: '2C', subject: 'Math', isCurrent: false),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // Quick Actions
            Text('Quick Actions', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
            const SizedBox(height: 12),
            Row(
              children: [
                _QuickAction(icon: Icons.grade, label: 'Grades', onTap: () {}),
                const SizedBox(width: 12),
                _QuickAction(icon: Icons.message, label: 'Messages', onTap: () {}),
                const SizedBox(width: 12),
                _QuickAction(icon: Icons.schedule, label: 'Timetable', onTap: () {}),
              ],
            ),
          ],
        ),
      ),
    );
  }

  String _formatDate(DateTime d) {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return '${days[d.weekday - 1]}, ${months[d.month - 1]} ${d.day}';
  }
}

class _ScheduleCard extends StatelessWidget {
  final String time, cls, subject;
  final bool isCurrent;
  const _ScheduleCard({required this.time, required this.cls, required this.subject, required this.isCurrent});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      width: 120,
      margin: const EdgeInsets.only(right: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isCurrent ? theme.colorScheme.primary : theme.colorScheme.surface,
        borderRadius: BorderRadius.circular(12),
        border: isCurrent ? null : Border.all(color: theme.colorScheme.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(time, style: TextStyle(fontWeight: FontWeight.bold, color: isCurrent ? Colors.white : null)),
          const SizedBox(height: 4),
          Text(cls, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: isCurrent ? Colors.white : null)),
          Text(subject, style: TextStyle(fontSize: 12, color: isCurrent ? Colors.white70 : theme.colorScheme.onSurfaceVariant)),
        ],
      ),
    );
  }
}

class _QuickAction extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  const _QuickAction({required this.icon, required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Expanded(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 16),
          decoration: BoxDecoration(border: Border.all(color: theme.colorScheme.outlineVariant), borderRadius: BorderRadius.circular(12)),
          child: Column(
            children: [
              Icon(icon, color: theme.colorScheme.primary),
              const SizedBox(height: 4),
              Text(label, style: theme.textTheme.bodySmall),
            ],
          ),
        ),
      ),
    );
  }
}
