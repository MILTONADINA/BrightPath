import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

/// Parent Home Dashboard per UX_SPEC.md Section 3.3
class ParentHomeScreen extends ConsumerWidget {
  const ParentHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('BrightPath'),
        actions: [
          IconButton(icon: const Icon(Icons.notifications_outlined), onPressed: () => context.go('/messages')),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Child info
            Text("Amina's Progress", style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.bold)),
            Text('Class 3A · Term 2, 2026', style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
            const SizedBox(height: 24),

            // Grades card
            _SectionCard(
              title: 'Recent Grades',
              trailing: TextButton(onPressed: () => context.go('/grades'), child: const Text('View All')),
              child: const Column(
                children: [
                  _GradeRow(subject: 'Mathematics', grade: 'A', percentage: 85),
                  _GradeRow(subject: 'English', grade: 'B+', percentage: 78),
                  _GradeRow(subject: 'Science', grade: 'A-', percentage: 82),
                ],
              ),
            ),
            const SizedBox(height: 16),

            // Attendance card
            _SectionCard(
              title: 'Attendance',
              trailing: TextButton(onPressed: () => context.go('/home'), child: const Text('Details')),
              child: Column(
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('This term', style: theme.textTheme.bodyMedium),
                      Text('94%', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold, color: Colors.green)),
                    ],
                  ),
                  const SizedBox(height: 8),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(4),
                    child: LinearProgressIndicator(value: 0.94, minHeight: 8, backgroundColor: Colors.grey.shade200, color: Colors.green),
                  ),
                  const SizedBox(height: 4),
                  Text('Absent: 3 days', style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
                ],
              ),
            ),
            const SizedBox(height: 16),

            // Fees card
            _SectionCard(
              title: 'Fees',
              child: Column(
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('Balance', style: theme.textTheme.bodyMedium),
                      Text('KES 12,500', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold, color: Colors.orange)),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('Due: April 15, 2026', style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
                    ],
                  ),
                  const SizedBox(height: 12),
                  FilledButton.icon(
                    onPressed: () => context.go('/payments/fees/current?name=Amina'),
                    icon: const Icon(Icons.phone_android),
                    label: const Text('Pay via M-Pesa'),
                    style: FilledButton.styleFrom(minimumSize: const Size(double.infinity, 48)),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionCard extends StatelessWidget {
  final String title;
  final Widget child;
  final Widget? trailing;
  const _SectionCard({required this.title, required this.child, this.trailing});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(title, style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                if (trailing != null) trailing!,
              ],
            ),
            const SizedBox(height: 12),
            child,
          ],
        ),
      ),
    );
  }
}

class _GradeRow extends StatelessWidget {
  final String subject, grade;
  final int percentage;
  const _GradeRow({required this.subject, required this.grade, required this.percentage});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(child: Text(subject, style: theme.textTheme.bodyMedium)),
          Text(grade, style: TextStyle(fontWeight: FontWeight.bold, color: grade.startsWith('A') ? Colors.green : Colors.blue)),
          const SizedBox(width: 8),
          Text('$percentage%', style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
        ],
      ),
    );
  }
}
