import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Grades viewer — shows student/parent grades by subject and term
class GradesScreen extends ConsumerStatefulWidget {
  const GradesScreen({super.key});

  @override
  ConsumerState<GradesScreen> createState() => _GradesScreenState();
}

class _GradesScreenState extends ConsumerState<GradesScreen> {
  String _selectedTerm = 'Term 1';
  final _terms = ['Term 1', 'Term 2', 'Term 3'];

  // TODO: Replace with real data from API
  final _grades = [
    _GradeItem(subject: 'Mathematics', grade: 'A', percentage: 85, teacher: 'Mr. Ochieng', comment: 'Excellent performance'),
    _GradeItem(subject: 'English', grade: 'B+', percentage: 78, teacher: 'Ms. Wanjiku', comment: 'Good progress'),
    _GradeItem(subject: 'Science', grade: 'A-', percentage: 82, teacher: 'Dr. Kamau', comment: 'Strong understanding'),
    _GradeItem(subject: 'Kiswahili', grade: 'B', percentage: 72, teacher: 'Mrs. Akinyi', comment: 'Keep improving'),
    _GradeItem(subject: 'Social Studies', grade: 'A', percentage: 90, teacher: 'Mr. Mwangi', comment: 'Outstanding'),
    _GradeItem(subject: 'CRE', grade: 'B+', percentage: 76, teacher: 'Mrs. Njeri', comment: 'Very good'),
  ];

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Grades')),
      body: Column(
        children: [
          // Term selector
          Padding(
            padding: const EdgeInsets.all(16),
            child: DropdownButtonFormField<String>(
              value: _selectedTerm,
              decoration: const InputDecoration(labelText: 'Select Term', isDense: true),
              items: _terms.map((t) => DropdownMenuItem(value: t, child: Text(t))).toList(),
              onChanged: (v) => setState(() => _selectedTerm = v!),
            ),
          ),

          // Overall average
          Container(
            margin: const EdgeInsets.symmetric(horizontal: 16),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: theme.colorScheme.primaryContainer,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Overall Average', style: theme.textTheme.titleMedium),
                Text('80.5%', style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.bold, color: theme.colorScheme.primary)),
              ],
            ),
          ),
          const SizedBox(height: 8),

          // Subject grades list
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async { /* TODO: Refresh from API */ },
              child: ListView.builder(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: _grades.length,
                itemBuilder: (context, index) => _GradeCard(grade: _grades[index]),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _GradeItem {
  final String subject, grade, teacher, comment;
  final int percentage;
  const _GradeItem({required this.subject, required this.grade, required this.percentage, required this.teacher, required this.comment});
}

class _GradeCard extends StatelessWidget {
  final _GradeItem grade;
  const _GradeCard({required this.grade});

  Color _gradeColor(String g) {
    if (g.startsWith('A')) return Colors.green;
    if (g.startsWith('B')) return Colors.blue;
    if (g.startsWith('C')) return Colors.orange;
    return Colors.red;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color = _gradeColor(grade.grade);

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            // Grade badge
            Container(
              width: 48, height: 48,
              decoration: BoxDecoration(color: color.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(12)),
              child: Center(child: Text(grade.grade, style: TextStyle(color: color, fontWeight: FontWeight.bold, fontSize: 18))),
            ),
            const SizedBox(width: 16),
            // Subject info
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(grade.subject, style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 2),
                  Text('${grade.percentage}% · ${grade.teacher}', style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
                  if (grade.comment.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(grade.comment, style: theme.textTheme.bodySmall?.copyWith(fontStyle: FontStyle.italic)),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
