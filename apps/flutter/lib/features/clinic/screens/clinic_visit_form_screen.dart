import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../l10n/l10n_context.dart';
import '../../../shared/utils/localized_decimal.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../data/student_directory_sync.dart';
import '../data/student_lookup_service.dart';
import '../data/student_option.dart';
import '../models/clinic_visit.dart';
import '../providers/clinic_providers.dart';
import 'clinic_visit_form_validators.dart';
import 'clinic_visit_status_label.dart';
import 'clinic_visit_save_service.dart';
import 'clinic_visit_server_errors.dart';
import 'clinic_visit_text_field.dart';
import 'student_picker_field.dart';

class ClinicVisitFormScreen extends ConsumerStatefulWidget {
  const ClinicVisitFormScreen({super.key});
  @override
  ConsumerState<ClinicVisitFormScreen> createState() =>
      _ClinicVisitFormScreenState();
}

class _ClinicVisitFormScreenState extends ConsumerState<ClinicVisitFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _complaintController = TextEditingController();
  final _diagnosisController = TextEditingController();
  final _treatmentController = TextEditingController();
  final _temperatureController = TextEditingController();

  String _status = clinicVisitStatuses.first;
  bool _returnToClass = true;
  bool _isSaving = false;
  StudentOption? _selectedStudent;
  // One per form: it remembers a save that got no answer.
  late final _service = ClinicVisitSaveService(ref);
  final _errors = ClinicVisitFormErrors(); // Feature 25 FR-008
  @override
  void dispose() {
    _complaintController.dispose();
    _diagnosisController.dispose();
    _treatmentController.dispose();
    _temperatureController.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    _errors.clear();
    setState(() => _isSaving = true);
    try {
      final result = await _service.save(
        studentId: _selectedStudent!.id,
        complaint: _complaintController.text.trim(),
        diagnosis: _diagnosisController.text.trim(),
        treatment: _treatmentController.text.trim(),
        temperature: parseLocalizedDecimal(_temperatureController.text),
        returnToClass: _returnToClass,
        status: _status,
      );
      if (!mounted) return;
      if (!result.success) _errors.applyFailure(result, _entered());
      showClinicVisitSaveSnackBar(context, result: result);
      if (result.success) {
        ref.invalidate(clinicVisitsProvider);
        ref.invalidate(todayClinicVisitsProvider);
        if (context.canPop()) {
          context.pop();
        } else {
          context.go('/clinic/visits');
        }
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  Map<String, String> _entered() => {
        'student_id': _selectedStudent?.id ?? '',
        'complaint': _complaintController.text,
        'diagnosis': _diagnosisController.text,
        'treatment': _treatmentController.text,
        'temperature': _temperatureController.text,
        'status': _status,
      };
  void _edited(String f) {
    if (_errors.fieldError(f) != null) setState(() => _errors.clearField(f));
  }

  @override
  Widget build(BuildContext context) {
    ref.watch(clinicStudentDirectoryPrimeProvider);
    return Scaffold(
      appBar: AppBar(
        title: Text(context.l10n.logClinicVisit),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (_errors.formMessage case final message?)
                ClinicFormErrorNotice(message: message),
              StudentPickerField(
                selected: _selectedStudent,
                onChanged: (option) => setState(() {
                  _selectedStudent = option;
                  _errors.clearField('student');
                }),
                search: ref.read(studentLookupProvider).search,
              ),
              const SizedBox(height: 16),
              ClinicVisitTextField(
                controller: _complaintController,
                label: context.l10n.complaintRequiredLabel,
                maxLines: 2,
                errorText: _errors.fieldError('complaint'),
                onChanged: (_) => _edited('complaint'),
                validator: (v) => clinicLongText(context, v, required: true),
              ),
              const SizedBox(height: 16),
              ClinicVisitTextField(
                controller: _diagnosisController,
                label: context.l10n.diagnosis,
                errorText: _errors.fieldError('diagnosis'),
                onChanged: (_) => _edited('diagnosis'),
                validator: (v) => clinicLongText(context, v),
              ),
              const SizedBox(height: 16),
              ClinicVisitTextField(
                controller: _treatmentController,
                label: context.l10n.treatment,
                errorText: _errors.fieldError('treatment'),
                onChanged: (_) => _edited('treatment'),
                validator: (v) => clinicLongText(context, v),
              ),
              const SizedBox(height: 16),
              ClinicVisitTextField(
                controller: _temperatureController,
                label: context.l10n.temperatureCelsius,
                errorText: _errors.fieldError('temperature'),
                onChanged: (_) => _edited('temperature'),
                keyboardType:
                    const TextInputType.numberWithOptions(decimal: true),
                validator: (value) => validateClinicTemperature(
                  value,
                  invalidNumberMessage: context.l10n.enterNumberCelsius,
                  rangeMessage: context.l10n.temperatureRange,
                ),
              ),
              const SizedBox(height: 16),
              DropdownButtonFormField<String>(
                initialValue: _status,
                decoration: InputDecoration(
                  labelText: context.l10n.status,
                  border: const OutlineInputBorder(),
                ),
                items: [
                  for (final s in clinicVisitStatuses)
                    DropdownMenuItem(
                      value: s,
                      child: Text(localizedClinicVisitStatusLabel(context, s)),
                    ),
                ],
                onChanged: (v) =>
                    setState(() => _status = v ?? clinicVisitStatuses.first),
              ),
              const SizedBox(height: 8),
              SwitchListTile(
                title: Text(context.l10n.returnToClass),
                value: _returnToClass,
                onChanged: (v) => setState(() => _returnToClass = v),
                contentPadding: EdgeInsets.zero,
              ),
              const SizedBox(height: 24),
              FilledButton.icon(
                onPressed: _isSaving ? null : _save,
                icon: _isSaving
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.save),
                label: Text(
                  _isSaving ? context.l10n.saving : context.l10n.saveVisit,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
