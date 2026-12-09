import 'dart:async';

import 'package:material_ui/material_ui.dart';

/// Debounces marks independently per student and can synchronously commit all
/// pending edits before a save reads provider state.
class GradeMarksEditBuffer {
  GradeMarksEditBuffer({
    this.delay = const Duration(milliseconds: 300),
  });

  final Duration delay;
  final Map<String, Timer> _timers = {};
  final Map<String, _PendingMarksEdit> _pending = {};

  void schedule({
    required String studentId,
    required String value,
    required double maxMarks,
    required TextEditingController? controller,
    required ValueChanged<double?> onUpdate,
  }) {
    _timers.remove(studentId)?.cancel();
    _pending[studentId] = _PendingMarksEdit(
      value: value,
      maxMarks: maxMarks,
      controller: controller,
      onUpdate: onUpdate,
    );
    _timers[studentId] = Timer(delay, () => _commit(studentId));
  }

  void flushAll() {
    for (final studentId in List<String>.of(_pending.keys)) {
      _timers.remove(studentId)?.cancel();
      _commit(studentId);
    }
  }

  void clear() {
    for (final timer in _timers.values) {
      timer.cancel();
    }
    _timers.clear();
    _pending.clear();
  }

  void _commit(String studentId) {
    _timers.remove(studentId)?.cancel();
    final edit = _pending.remove(studentId);
    if (edit == null) return;

    final parsed = double.tryParse(edit.value);
    if (parsed != null && (parsed > edit.maxMarks || parsed < 0)) {
      final marks = parsed < 0 ? 0.0 : edit.maxMarks;
      final text = marks.toInt().toString();
      edit.controller?.value = TextEditingValue(
        text: text,
        selection: TextSelection.collapsed(offset: text.length),
      );
      edit.onUpdate(marks);
      return;
    }
    edit.onUpdate(parsed);
  }
}

class _PendingMarksEdit {
  const _PendingMarksEdit({
    required this.value,
    required this.maxMarks,
    required this.controller,
    required this.onUpdate,
  });

  final String value;
  final double maxMarks;
  final TextEditingController? controller;
  final ValueChanged<double?> onUpdate;
}
