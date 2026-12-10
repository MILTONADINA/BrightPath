import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../l10n/l10n_context.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../../../shared/utils/localized_decimal.dart';
import '../models/grade_entry.dart';
import '../providers/grade_entry_provider.dart';
import '../widgets/grade_save_bar.dart';
import '../widgets/grade_selectors.dart';
import 'grade_entry_body.dart';
import 'grade_marks_edit_buffer.dart';

/// Teacher grade entry: select class/assessment, then enter marks offline-first.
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
  final GradeMarksEditBuffer _marksEditBuffer = GradeMarksEditBuffer();

  @override
  void dispose() {
    _marksEditBuffer.clear();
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
        text: entry.marksObtained == null
            ? ''
            : formatLocalizedDecimal(
                entry.marksObtained!,
                Localizations.localeOf(context),
              ),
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
    _marksEditBuffer.clear();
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
    _marksEditBuffer.schedule(
      studentId: studentId,
      value: normalizeLocalizedDecimal(value),
      maxMarks: maxMarks,
      controller: _markControllers[studentId],
      onUpdate: (marks) {
        if (!mounted) return;
        ref.read(gradeEntryProvider.notifier).updateMarks(studentId, marks);
      },
    );
  }

  void _onRemarksChanged(String studentId, String value) {
    ref
        .read(gradeEntryProvider.notifier)
        .updateRemarks(studentId, value.isEmpty ? null : value);
  }

  Future<void> _saveGrades() async {
    _marksEditBuffer.flushAll();
    final success = await ref.read(gradeEntryProvider.notifier).saveGrades();
    if (!mounted) return;

    final gradeState = ref.read(gradeEntryProvider);

    if (success) {
      if (gradeState.savedOffline) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(context.l10n.gradesSavedOffline),
            backgroundColor: Colors.orange.shade700,
            duration: const Duration(seconds: 4),
          ),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              context.l10n.gradesSavedCount(gradeState.filledCount),
            ),
            duration: const Duration(seconds: 3),
          ),
        );
      }
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(context.l10n.failedSaveGrades),
          backgroundColor: Colors.red,
          duration: const Duration(seconds: 4),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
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
        title: Text(
          assessment != null
              ? assessment.name
              : _selectedClassName != null
                  ? context.l10n.enterGradesForClass(_selectedClassName!)
                  : context.l10n.enterGrades,
        ),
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
          Expanded(
            child: GradeEntryBody(
              gradeState: gradeState,
              selectedClassId: _selectedClassId,
              controllerFor: _controllerFor,
              remarksControllerFor: _remarksControllerFor,
              onMarksChanged: _onMarksChanged,
              onRemarksChanged: _onRemarksChanged,
              onRetry: () {
                if (_selectedClassId != null) {
                  ref
                      .read(gradeEntryProvider.notifier)
                      .loadAssessments(_selectedClassId!);
                }
              },
            ),
          ),
          if (gradeState.entries.isNotEmpty &&
              gradeState.selectedAssessmentId != null)
            GradeSaveBar(gradeState: gradeState, onSave: _saveGrades),
        ],
      ),
    );
  }
}
