import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../models/grade_entry.dart';
import '../providers/grade_entry_provider.dart';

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
        // Clamp to max marks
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
          // Class and assessment selectors
          _buildSelectors(theme, classesAsync, gradeState),

          // Student grade list
          Expanded(child: _buildBody(theme, gradeState)),

          // Save bar
          if (gradeState.entries.isNotEmpty &&
              gradeState.selectedAssessmentId != null)
            _buildSaveBar(theme, gradeState),
        ],
      ),
    );
  }

  Widget _buildSelectors(
    ThemeData theme,
    AsyncValue<List<Map<String, dynamic>>> classesAsync,
    GradeEntryState gradeState,
  ) {
    return Container(
      padding: const EdgeInsets.all(16),
      color: theme.colorScheme.surfaceContainerLow,
      child: Column(
        children: [
          // Class dropdown
          classesAsync.when(
            loading: () => const LinearProgressIndicator(),
            error: (_, __) => const Text('Failed to load classes'),
            data: (classes) => DropdownButtonFormField<String>(
              value: _selectedClassId,
              decoration: const InputDecoration(
                labelText: 'Select Class',
                isDense: true,
                border: OutlineInputBorder(),
              ),
              items: classes.map((c) {
                final id = c['id'] as String? ?? '';
                final name = c['name'] as String? ?? 'Class';
                return DropdownMenuItem(value: id, child: Text(name));
              }).toList(),
              onChanged: (id) {
                if (id == null) return;
                final cls = classes.firstWhere((c) => c['id'] == id);
                _onClassSelected(id, cls['name'] as String? ?? 'Class');
              },
            ),
          ),
          const SizedBox(height: 12),

          // Assessment dropdown
          if (gradeState.isLoadingAssessments)
            const LinearProgressIndicator()
          else if (gradeState.assessments.isNotEmpty)
            DropdownButtonFormField<String>(
              value: gradeState.selectedAssessmentId,
              decoration: const InputDecoration(
                labelText: 'Select Assessment',
                isDense: true,
                border: OutlineInputBorder(),
              ),
              items: gradeState.assessments.map((a) {
                final subject =
                    a.subjectName != null ? '${a.subjectName}, ' : '';
                return DropdownMenuItem(
                  value: a.id,
                  child: Text(
                      '${a.name} (${subject}max: ${a.maxMarks.toInt()})'),
                );
              }).toList(),
              onChanged: (id) {
                if (id != null) _onAssessmentSelected(id);
              },
            )
          else if (_selectedClassId != null &&
              !gradeState.isLoadingAssessments)
            Text(
              'No assessments found for this class',
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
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

    final assessment = gradeState.selectedAssessment;
    final maxMarks = assessment?.maxMarks ?? 100;

    return ListView.builder(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      itemCount: gradeState.entries.length,
      itemBuilder: (context, index) {
        final entry = gradeState.entries[index];
        final controller = _controllerFor(entry);
        final remarksController = _remarksControllerFor(entry);
        return _StudentGradeRow(
          entry: entry,
          maxMarks: maxMarks,
          controller: controller,
          remarksController: remarksController,
          onMarksChanged: (value) =>
              _onMarksChanged(entry.studentId, value, maxMarks),
          onRemarksChanged: (value) =>
              _onRemarksChanged(entry.studentId, value),
          index: index,
        );
      },
    );
  }

  Widget _buildSaveBar(ThemeData theme, GradeEntryState gradeState) {
    return Container(
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        border: Border(
          top: BorderSide(color: theme.colorScheme.outlineVariant, width: 1),
        ),
      ),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                '${gradeState.filledCount} of ${gradeState.entries.length} students graded',
                style: theme.textTheme.bodySmall?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 8),
              FilledButton.icon(
                onPressed: gradeState.isSaving || gradeState.filledCount == 0
                    ? null
                    : _saveGrades,
                style: FilledButton.styleFrom(
                  minimumSize: const Size(double.infinity, 48),
                ),
                icon: gradeState.isSaving
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : const Icon(Icons.save),
                label: Text(
                  gradeState.isSaving ? 'Saving...' : 'Save Grades',
                  style: const TextStyle(fontSize: 16),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Individual student row for grade entry.
/// Kept as a separate widget to minimize rebuilds in ListView.builder.
class _StudentGradeRow extends StatefulWidget {
  final GradeEntryModel entry;
  final double maxMarks;
  final TextEditingController controller;
  final TextEditingController remarksController;
  final ValueChanged<String> onMarksChanged;
  final ValueChanged<String> onRemarksChanged;
  final int index;

  const _StudentGradeRow({
    required this.entry,
    required this.maxMarks,
    required this.controller,
    required this.remarksController,
    required this.onMarksChanged,
    required this.onRemarksChanged,
    required this.index,
  });

  @override
  State<_StudentGradeRow> createState() => _StudentGradeRowState();
}

class _StudentGradeRowState extends State<_StudentGradeRow> {
  bool _showRemarks = false;

  @override
  void initState() {
    super.initState();
    // Show remarks if they already have content
    _showRemarks = widget.entry.remarks?.isNotEmpty == true;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final hasMarks = widget.entry.marksObtained != null;
    final letterGrade = widget.entry.letterGrade;
    final hasAdmission = widget.entry.admissionNumber.isNotEmpty;

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                // Student number
                SizedBox(
                  width: 28,
                  child: Text(
                    '${widget.index + 1}',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),

                // Student name + admission number
                Expanded(
                  flex: 3,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        widget.entry.studentName,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          fontWeight: FontWeight.w500,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                      if (hasAdmission)
                        Text(
                          widget.entry.admissionNumber,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: theme.colorScheme.onSurfaceVariant,
                            fontSize: 11,
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),

                // Marks input
                SizedBox(
                  width: 72,
                  child: TextField(
                    controller: widget.controller,
                    keyboardType: TextInputType.number,
                    inputFormatters: [
                      FilteringTextInputFormatter.digitsOnly,
                      LengthLimitingTextInputFormatter(
                        widget.maxMarks.toInt().toString().length + 1,
                      ),
                    ],
                    textAlign: TextAlign.center,
                    decoration: InputDecoration(
                      hintText: '/${widget.maxMarks.toInt()}',
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 10),
                      border: const OutlineInputBorder(),
                    ),
                    onChanged: widget.onMarksChanged,
                  ),
                ),
                const SizedBox(width: 8),

                // Letter grade chip
                SizedBox(
                  width: 36,
                  child: hasMarks && letterGrade != null
                      ? CircleAvatar(
                          radius: 16,
                          backgroundColor:
                              _gradeColor(letterGrade).withValues(alpha: 0.15),
                          child: Text(
                            letterGrade,
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 13,
                              color: _gradeColor(letterGrade),
                            ),
                          ),
                        )
                      : const SizedBox.shrink(),
                ),

                // Remarks toggle
                SizedBox(
                  width: 32,
                  child: IconButton(
                    icon: Icon(
                      _showRemarks ? Icons.comment : Icons.comment_outlined,
                      size: 18,
                      color: _showRemarks
                          ? theme.colorScheme.primary
                          : theme.colorScheme.onSurfaceVariant,
                    ),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(
                      minWidth: 32,
                      minHeight: 32,
                    ),
                    tooltip: 'Add remarks',
                    onPressed: () {
                      setState(() => _showRemarks = !_showRemarks);
                    },
                  ),
                ),
              ],
            ),

            // Remarks field (collapsible)
            if (_showRemarks)
              Padding(
                padding: const EdgeInsets.only(left: 28, top: 8),
                child: TextField(
                  controller: widget.remarksController,
                  decoration: const InputDecoration(
                    hintText: 'Optional remarks...',
                    isDense: true,
                    contentPadding:
                        EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    border: OutlineInputBorder(),
                  ),
                  style: theme.textTheme.bodySmall,
                  maxLines: 1,
                  onChanged: widget.onRemarksChanged,
                ),
              ),
          ],
        ),
      ),
    );
  }

  Color _gradeColor(String grade) {
    switch (grade) {
      case 'A':
        return Colors.green;
      case 'B':
        return Colors.blue;
      case 'C':
        return Colors.orange;
      default:
        return Colors.red;
    }
  }
}
