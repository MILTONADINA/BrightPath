import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/auth/auth_service.dart';
import '../conduct_report_draft.dart';
import 'conduct_report_form_fields.dart';

/// The principal/tenant/school partition, or null (deny) when any is unknown.
final conductDraftPartitionProvider = Provider<DraftPartition?>((ref) {
  final auth = ref.watch(authProvider);
  final ids = [auth.user?.id, auth.tenantId, auth.organizationId];
  if (auth.status != AuthStatus.authenticated ||
      ids.any((v) => v == null || v.isEmpty)) {
    return null;
  }
  return DraftPartition(
    principalId: ids[0]!,
    tenantId: ids[1]!,
    schoolId: ids[2]!,
  );
});

/// Staff conduct report intake (feature 60, US-60.8); sending stays off until
/// the generated mobile API projection exposes allegation intake.
class ConductReportScreen extends ConsumerStatefulWidget {
  const ConductReportScreen({super.key, this.emergencyContact});

  /// School emergency contact, when the caller knows one. None is invented.
  final String? emergencyContact;

  @override
  ConsumerState<ConductReportScreen> createState() =>
      _ConductReportScreenState();
}

class _ConductReportScreenState extends ConsumerState<ConductReportScreen> {
  final _formKey = GlobalKey<FormState>();
  final _narrative = TextEditingController();
  final _studentRef = TextEditingController();
  final _contact = TextEditingController();
  final String _draftId = const Uuid().v4();
  final String _intentId = const Uuid().v4();
  DateTime _occurredAt = DateTime.now();
  bool _immediateDanger = false;
  bool _routedToManualResponse = false;
  ConductReportStatus _status = ConductReportStatus.editing;
  bool get _locked => _status == ConductReportStatus.savedOnDevice;
  void _setDanger(bool value) => setState(() => _immediateDanger = value);

  /// A new principal/tenant/school never sees the previous one's typed text.
  void _reset() => setState(() {
        for (final c in [_narrative, _studentRef, _contact]) {
          c.clear();
        }
        _immediateDanger = _routedToManualResponse = false;
        _status = ConductReportStatus.editing;
      });

  @override
  void dispose() {
    for (final c in [_narrative, _studentRef, _contact]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _pickOccurredAt() async {
    final d = await showDatePicker(
      context: context,
      initialDate: _occurredAt,
      firstDate: DateTime.now().subtract(const Duration(days: 365)),
      lastDate: DateTime.now(),
    );
    if (d == null || !mounted) return;
    final t = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(_occurredAt),
    );
    if (t == null || !mounted) return;
    final at = DateTime(d.year, d.month, d.day, t.hour, t.minute);
    setState(() => _occurredAt = at);
  }

  void _saveDraft(DraftPartition partition) {
    if (!_formKey.currentState!.validate()) return;
    final result = ref.read(conductDraftVaultProvider).saveDraft(
          partition: partition,
          draftId: _draftId,
          intentId: _intentId,
          narrative: encodeConductDraft({
            'narrative': _narrative.text.trim(),
            'occurred_at': _occurredAt.toUtc().toIso8601String(),
            'student_ref': _studentRef.text.trim(),
            'reporter_contact': _contact.text.trim(),
          }),
          immediateDanger: _immediateDanger,
        );
    setState(() {
      _routedToManualResponse =
          result.emergencyRoute == EmergencyRoute.manualResponse;
      _status = result.outcome == DraftSaveOutcome.quotaExceeded
          ? ConductReportStatus.quotaFull
          : ConductReportStatus.savedOnDevice;
    });
  }

  @override
  Widget build(BuildContext context) {
    final partition = ref.watch(conductDraftPartitionProvider);
    ref.listen(conductDraftPartitionProvider, (prev, next) {
      if (prev?.key != next?.key) _reset();
    });
    final drafts = partition == null
        ? const <DraftView>[]
        : ref.watch(conductDraftVaultProvider).readDrafts(partition);
    final local = MaterialLocalizations.of(context);
    final when = '${local.formatMediumDate(_occurredAt)} '
        '${local.formatTimeOfDay(TimeOfDay.fromDateTime(_occurredAt))}';
    return Scaffold(
      appBar: AppBar(title: const Text('Conduct Report')),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              ConductEmergencyBanner(emergencyContact: widget.emergencyContact),
              if (_routedToManualResponse)
                conductManualResponseNotice(widget.emergencyContact),
              const SizedBox(height: 16),
              conductTextField(
                key: const Key('conduct-narrative'),
                controller: _narrative,
                label: 'What happened? *',
                hint: 'Describe what you saw or were told, in your own words.',
                maxLength: conductNarrativeMaxLength,
                maxLines: 6,
                enabled: !_locked,
                validator: (v) => (v == null || v.trim().isEmpty)
                    ? 'Please describe what happened.'
                    : null,
              ),
              ListTile(
                key: const Key('conduct-occurred-at'),
                enabled: !_locked,
                leading: const Icon(Icons.schedule),
                title: const Text('When did it happen?'),
                subtitle: Text(when),
                onTap: _pickOccurredAt,
              ),
              conductTextField(
                key: const Key('conduct-student-ref'),
                controller: _studentRef,
                label: 'Learner involved (optional)',
                hint: 'Name or admission number, if you know it.',
                maxLength: conductStudentRefMaxLength,
                enabled: !_locked,
              ),
              conductTextField(
                key: const Key('conduct-reporter-contact'),
                controller: _contact,
                label: 'How can staff reach you? (optional)',
                maxLength: conductReporterContactMaxLength,
                enabled: !_locked,
              ),
              SwitchListTile(
                key: const Key('conduct-immediate-danger'),
                title: const Text('Someone is in immediate danger now'),
                value: _immediateDanger,
                onChanged: _locked ? null : _setDanger,
              ),
              ConductDraftStatusLine(status: _status),
              FilledButton.icon(
                key: const Key('conduct-save-draft'),
                style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
                onPressed: (partition == null || _locked)
                    ? null
                    : () => _saveDraft(partition),
                icon: const Icon(Icons.lock_outline),
                label: const Text('Save draft on this device'),
              ),
              if (partition == null)
                const Text('Saving needs a signed-in school account. '
                    'Nothing was saved.'),
              const ConductSendUnavailable(),
              ConductDraftRecoveryList(drafts: drafts),
            ],
          ),
        ),
      ),
    );
  }
}
