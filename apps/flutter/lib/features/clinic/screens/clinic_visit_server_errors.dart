import 'package:material_ui/material_ui.dart';

import '../../../core/offline/error_preserves_work.dart';
import '../../../core/offline/sync_owner_capture.dart';
import '../../../core/validation/sync_text_constraints.dart';
import '../../../l10n/l10n_context.dart';
import 'clinic_visit_save_service.dart' show ClinicVisitSaveResult;

/// Feature 25 (FR-008) for the staff clinic-visit form: a rejected save keeps
/// every entered value and marks the affected fields inline. Field errors
/// name the field, never echo a value, and carry no identity or record hint.
const String clinicFixFieldsMessage =
    'This visit was not saved. Your entries are kept. Check the marked fields '
    'and save again.';
const String clinicSaveRejectedMessage =
    'This visit was not saved. Your entries are kept. Check them and save '
    'again.';
const String clinicCheckingResultMessage =
    'We are checking whether this visit was saved. Your entries are kept; '
    'do not enter it again.';

/// Wire field path (backend DTO) to the form field it marks.
const Map<String, String> clinicFieldByWirePath = {
  'student_id': 'student',
  'complaint': 'complaint',
  'diagnosis': 'diagnosis',
  'treatment': 'treatment',
  'temperature': 'temperature',
  'status': 'status',
  'return_to_class': 'returnToClass',
};

/// Prefixes of the safe local guard messages written by the save service.
const List<String> _localGuardPrefixes = [
  'Select a student',
  'Temperature must',
  'Sync queue is full',
  syncOwnerUnavailableMessage,
];

const Map<String, String> _noticeOnlyLabels = {
  'student': 'student',
  'status': 'status',
  'returnToClass': 'return to class',
};

class ClinicVisitFormErrors {
  Map<String, String> _fields = const {};
  String? _formMessage;

  /// Values retained from the last failed submit; never cleared by an error.
  PreservedFormWork? lastWork;

  String? fieldError(String field) => _fields[field];
  String? get formMessage => _formMessage;

  void clear() {
    _fields = const {};
    _formMessage = null;
  }

  void clearField(String field) {
    if (!_fields.containsKey(field)) return;
    _fields = Map.of(_fields)..remove(field);
  }

  /// Apply a failed save. [entered] is a snapshot of the form controllers.
  void applyFailure(ClinicVisitSaveResult result, Map<String, String> entered) {
    final work = PreservedFormWork(entered);
    lastWork = work;
    final outcome = result.outcome;
    if (outcome == null) {
      // Only the save service's own guard copy is shown; any other text (an
      // exception string) is never rendered.
      _fields = const {};
      final local = result.errorMessage;
      _formMessage = local != null && _localGuardPrefixes.any(local.startsWith)
          ? local
          : clinicSaveRejectedMessage;
      return;
    }
    if (isUnknownProviderOutcome(outcome)) {
      // Possibly saved: offer only "check", never "enter it again".
      _fields = const {};
      _formMessage = clinicCheckingResultMessage;
      return;
    }
    work.applyFailure(outcome, preAuth: false);
    _fields = {
      for (final entry in work.fieldErrors.entries)
        if (clinicFieldByWirePath[entry.key.split('.').last] case final f?)
          f: entry.value,
    };
    // Student, status and return-to-class have no inline text field, so the
    // notice names them (field names only, never values).
    final unmarked = [
      for (final field in _fields.keys)
        if (_noticeOnlyLabels[field] case final label?) label,
    ];
    _formMessage = _fields.isEmpty
        ? clinicSaveRejectedMessage
        : unmarked.isEmpty
        ? clinicFixFieldsMessage
        : '$clinicFixFieldsMessage Also check: ${unmarked.join(', ')}.';
  }
}

/// Local bound check for the clinic long-text fields (complaint required).
String? clinicLongText(
  BuildContext context,
  String? value, {
  bool required = false,
}) => validateBoundedSyncText(
  value,
  maxLength: syncLongTextMaxLength,
  requiredMessage: required ? context.l10n.complaintRequired : null,
  maxLengthMessage: context.l10n.maximumCharacters(syncLongTextMaxLength),
);

/// Inline, announced form-level notice. Icon plus text; never colour alone.
class ClinicFormErrorNotice extends StatelessWidget {
  const ClinicFormErrorNotice({super.key, required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      liveRegion: true,
      container: true,
      label: message,
      child: Container(
        key: const ValueKey('clinic-form-error'),
        margin: const EdgeInsets.only(bottom: 16),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          border: Border.all(color: scheme.error),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Row(
          children: [
            Icon(Icons.error_outline, color: scheme.error),
            const SizedBox(width: 12),
            Expanded(child: Text(message)),
          ],
        ),
      ),
    );
  }
}
