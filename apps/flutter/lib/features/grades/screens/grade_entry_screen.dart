import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../models/grade_entry.dart';
import '../providers/grade_entry_provider.dart';
import '../widgets/grade_save_bar.dart';
import '../widgets/grade_selectors.dart';
import '../widgets/student_grade_row.dart';

/// Teacher grade entry screen.
///
/// Flow: select class -> select assessment -> enter marks for each student.
/// Designed for low-end devices: ListView.builder, numeric keyboard,
/// no heavy animations. Offline-capable via SyncQueueManager.
class GradeEntryScreen extends ConsumerStatefulWidget {
  const GradeEntryScreen({super.key});

  @override
  ConsumerState<GradeEntryScreen> createState() => _GradeEntryScreenState();
}

class _GradeEntryScreenState extends ConsumerState<GradeEntryScreen> {
  String? _selectedClassId;
  String? _selectedClassName;
  final Map<String, TextEditingController> _markControllers = {};
  final Map<String, TextEditingController> _remarksControllers = {};
  Timer? _debounceTimer;

  @override
  void dispose() {
    _debounceTimer?.cancel();
    for (final c in _markControllers.values) {
      c.dispose();
    }
    for (final c in _remarksControllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  TextEditingController _controllerFor(GradeEntryModel entry) {
    return _markControllers.putIfAbsent(entry.studentId, () {
      return TextEditingController(
        text: entry.marksObtained?.toInt().toString() ?? '',
      );
    });
  }

  TextEditingController _remarksControllerFor(GradeEntryModel entry) {
    return _remarksControllers.putIfAbsent(entry.studentId, () {
      return TextEditingController(text: entry.remarks ?? '');
    });
  }

  void _onClassSelected(String classId, String className) {
    setState(() {
      _selectedClassId = classId;
      _selectedClassName = className;
    });
    _disposeControllers();
    ref.read(gradeEntryProvider.notifier).loadAssessments(classId);
  }

  void _onAssessmentSelected(String assessmentId) {
    _disposeControllers();
    ref.read(gradeEntryProvider.notifier).selectAssessment(assessmentId);
  }

  void _disposeControllers() {
    for (final c in _markControllers.values) {
      c.dispose();
    }
    _markControllers.clear();
    for (final c in _remarksControllers.values) {
      c.dispose();
    }
    _remarksControllers.clear();
  }

  void _onMarksChanged(String studentId, String value, double maxMarks) {
    _debounceTimer?.cancel();
    _debounceTimer = Timer(const Duration(milliseconds: 300), () {
      if (!mounted) return;
      final marks = double.tryParse(value);
      if (marks != null && marks > maxMarks) {
        final clamped = maxMarks.toInt().toString();
        _markControllers[studentId]?.text = clamped;
        _markControllers[studentId]?.selection = TextSelection.fromPosition(
          TextPosition(offset: clamped.length),
        );
        ref.read(gradeEntryProvider.notifier).updateMarks(studentId, maxMarks);
      } else {
        ref.read(gradeEntryProvider.notifier).updateMarks(studentId, marks);
      }
    });
  }

  void _onRemarksChanged(String studentId, String value) {
    ref
        .read(gradeEntryProvider.notifier)
        .updateRemarks(studentId, value.isEmpty ? null : value);
  }

  Future<void> _saveGrades() async {
    final success = await ref.read(gradeEntryProvider.notifier).saveGrades();
    if (!mounted) return;

    final gradeState = ref.read(gradeEntryProvider);

    if (success) {
      if (gradeState.savedOffline) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text(
                'Grades saved offline — will sync when connected'),
            backgroundColor: Colors.orange.shade700,
            duration: const Duration(seconds: 4),
          ),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'Grades saved for ${gradeState.filledCount} students',
            ),
            duration: const Duration(seconds: 3),
          ),
        );
      }
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(gradeState.error ?? 'Failed to save grades'),
          backgroundColor: Colors.red,
          duration: const Duration(seconds: 4),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gradeState = ref.watch(gradeEntryProvider);
    final classesAsync = ref.watch(gradeClassesProvider);
    final assessment = gradeState.selectedAssessment;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () =>
              context.canPop() ? context.pop() : context.go('/grades'),
        ),
        title: Text(assessment != null
            ? assessment.name
            : _selectedClassName != null
                ? 'Enter Grades — $_selectedClassName'
                : 'Enter Grades'),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      body: Column(
        children: [
          GradeSelectors(
            selectedClassId: _selectedClassId,
            classesAsync: classesAsync,
            gradeState: gradeState,
            onClassSelected: _onClassSelected,
            onAssessmentSelected: _onAssessmentSelected,
          ),
          Expanded(child: _buildBody(theme, gradeState)),
          if (gradeState.entries.isNotEmpty &&
              gradeState.selectedAssessmentId != null)
            GradeSaveBar(gradeState: gradeState, onSave: _saveGrades),
        ],
      ),
    );
  }

  Widget _buildBody(ThemeData theme, GradeEntryState gradeState) {
    if (gradeState.isLoadingStudents) {
      return const Center(child: CircularProgressIndicator());
    }

    if (gradeState.error != null && gradeState.entries.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, size: 48, color: Colors.red),
            const SizedBox(height: 16),
            Text(gradeState.error!),
            const SizedBox(height: 8),
            FilledButton(
              onPressed: () {
                if (_selectedClassId != null) {
                  ref
                      .read(gradeEntryProvider.notifier)
                      .loadAssessments(_selectedClassId!);
                }
              },
              child: const Text('Retry'),
            ),
          ],
        ),
      );
    }

    if (gradeState.entries.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.edit_note,
                size: 64,
                color: theme.colorScheme.primary.withValues(alpha: 0.5)),
            const SizedBox(height: 16),
            Text(
              _selectedClassId == null
                  ? 'Select a class and assessment to begin'
                  : gradeState.selectedAssessmentId == null
                      ? 'Select an assessment'
                      : 'No students enrolled',
              style: theme.textTheme.bodyMedium?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
      );
    }

    final maxMarks = gradeState.selectedAssessment?.maxMarks ?? 100;

    return ListView.builder(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      itemCount: gradeState.entries.length,
      itemBuilder: (context, index) {
        final entry = gradeState.entries[index];
        return StudentGradeRow(
          entry: entry,
          maxMarks: maxMarks,
          controller: _controllerFor(entry),
          remarksController: _remarksControllerFor(entry),
          onMarksChanged: (value) =>
              _onMarksChanged(entry.studentId, value, maxMarks),
          onRemarksChanged: (value) =>
              _onRemarksChanged(entry.studentId, value),
          index: index,
        );
      },
    );
  }
}
