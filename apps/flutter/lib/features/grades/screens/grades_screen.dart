import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';

/// Grades data from GET /grades/assessments
final gradesProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final api = ref.read(apiClientProvider);
  final response = await api.get<dynamic>('/grades/assessments');
  final data = response.data;
  if (data is List) return data.cast<Map<String, dynamic>>();
  if (data is Map && data['data'] is List) return (data['data'] as List).cast<Map<String, dynamic>>();
  return [];
});

class GradesScreen extends ConsumerStatefulWidget {
  const GradesScreen({super.key});

  @override
  ConsumerState<GradesScreen> createState() => _GradesScreenState();
}

class _GradesScreenState extends ConsumerState<GradesScreen> {
  String _selectedTerm = 'Term 1';
  final _terms = ['Term 1', 'Term 2', 'Term 3'];

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gradesAsync = ref.watch(gradesProvider);

    final authState = ref.watch(authProvider);
    final canEnterGrades = authState.roles.any(
      (r) => r == 'teacher' || r == 'admin',
    );

    return Scaffold(
      appBar: AppBar(title: const Text('Grades')),
      floatingActionButton: canEnterGrades
          ? FloatingActionButton.extended(
              onPressed: () => context.push('/grades/entry'),
              icon: const Icon(Icons.edit),
              label: const Text('Enter Grades'),
            )
          : null,
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: DropdownButtonFormField<String>(
              initialValue: _selectedTerm,
              decoration: const InputDecoration(labelText: 'Select Term', isDense: true),
              items: _terms.map((t) => DropdownMenuItem(value: t, child: Text(t))).toList(),
              onChanged: (v) => setState(() => _selectedTerm = v!),
            ),
          ),
          Expanded(
            child: gradesAsync.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (error, _) => Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.error_outline, size: 48, color: Colors.red),
                    const SizedBox(height: 16),
                    const Text('Failed to load grades'),
                    const SizedBox(height: 8),
                    FilledButton(onPressed: () => ref.invalidate(gradesProvider), child: const Text('Retry')),
                  ],
                ),
              ),
              data: (grades) {
                if (grades.isEmpty) {
                  return Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.grade_outlined, size: 64, color: theme.colorScheme.primary),
                        const SizedBox(height: 16),
                        const Text('No grades available yet'),
                      ],
                    ),
                  );
                }
                return RefreshIndicator(
                  onRefresh: () async => ref.invalidate(gradesProvider),
                  child: ListView.builder(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    itemCount: grades.length,
                    itemBuilder: (context, index) {
                      final g = grades[index];
                      final score = (g['score'] as num?)?.toDouble() ?? 0;
                      final total = (g['total_marks'] as num?)?.toDouble() ?? 100;
                      final pct = total > 0 ? (score / total * 100).round() : 0;
                      final grade = _letterGrade(pct);

                      return Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        child: ListTile(
                          leading: CircleAvatar(
                            backgroundColor: _gradeColor(grade).withValues(alpha: 0.15),
                            child: Text(grade, style: TextStyle(fontWeight: FontWeight.bold, color: _gradeColor(grade))),
                          ),
                          title: Text(g['subject_name'] as String? ?? g['name'] as String? ?? 'Subject'),
                          subtitle: Text('$pct% · ${g['teacher_name'] ?? ''}'),
                          trailing: Text('$score/${total.toInt()}', style: theme.textTheme.bodySmall),
                        ),
                      );
                    },
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  String _letterGrade(int pct) {
    if (pct >= 90) return 'A';
    if (pct >= 80) return 'B';
    if (pct >= 70) return 'C';
    if (pct >= 60) return 'D';
    if (pct >= 50) return 'E';
    return 'F';
  }

  Color _gradeColor(String grade) {
    switch (grade) {
      case 'A': return Colors.green;
      case 'B': return Colors.blue;
      case 'C': return Colors.orange;
      default: return Colors.red;
    }
  }
}
