import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/validation/sync_text_constraints.dart';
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
    setState(() => _isSaving = true);
    try {
      final service = ClinicVisitSaveService(ref);
      final result = await service.save(
        studentId: _selectedStudent!.id,
        complaint: _complaintController.text.trim(),
        diagnosis: _diagnosisController.text.trim(),
        treatment: _treatmentController.text.trim(),
        temperature: parseLocalizedDecimal(_temperatureController.text),
        returnToClass: _returnToClass,
        status: _status,
      );
      if (!mounted) return;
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
              StudentPickerField(
                selected: _selectedStudent,
                onChanged: (option) =>
                    setState(() => _selectedStudent = option),
                search: ref.read(studentLookupProvider).search,
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _complaintController,
                decoration: InputDecoration(
                  labelText: context.l10n.complaintRequiredLabel,
                  border: const OutlineInputBorder(),
                ),
                maxLines: 2,
                validator: (v) => validateBoundedSyncText(
                  v,
                  maxLength: syncLongTextMaxLength,
                  requiredMessage: context.l10n.complaintRequired,
                  maxLengthMessage: context.l10n.maximumCharacters(
                    syncLongTextMaxLength,
                  ),
                ),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _diagnosisController,
                decoration: InputDecoration(
                  labelText: context.l10n.diagnosis,
                  border: const OutlineInputBorder(),
                ),
                validator: (v) => validateBoundedSyncText(
                  v,
                  maxLength: syncLongTextMaxLength,
                  maxLengthMessage: context.l10n.maximumCharacters(
                    syncLongTextMaxLength,
                  ),
                ),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _treatmentController,
                decoration: InputDecoration(
                  labelText: context.l10n.treatment,
                  border: const OutlineInputBorder(),
                ),
                validator: (v) => validateBoundedSyncText(
                  v,
                  maxLength: syncLongTextMaxLength,
                  maxLengthMessage: context.l10n.maximumCharacters(
                    syncLongTextMaxLength,
                  ),
                ),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _temperatureController,
                decoration: InputDecoration(
                  labelText: context.l10n.temperatureCelsius,
                  border: const OutlineInputBorder(),
                ),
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
