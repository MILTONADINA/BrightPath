import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../conduct_draft_store.dart';
import '../conduct_draft_submission.dart';
import '../conduct_report_draft_types.dart';
import 'conduct_report_form_fields.dart';

export '../conduct_draft_store.dart' show conductDraftPartitionProvider;

/// Staff conduct report intake (feature 60, FR-018, US-60.8). Drafts persist
/// encrypted on the device; "Send" stays off until the generated mobile API
/// projection exposes allegation intake, and "Received" needs a server ack.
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
  bool _busy = false;
  ConductReportStatus _status = ConductReportStatus.editing;
  bool get _sendable => conductSendableStatuses.contains(_status);
  bool get _locked => _sendable || _status == ConductReportStatus.received;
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
    final at = await pickConductOccurredAt(context, _occurredAt);
    if (at != null && mounted) setState(() => _occurredAt = at);
  }

  Future<void> _saveDraft(DraftPartition partition) async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _busy = true);
    final status = await saveConductReportDraft(
      ref.read(conductDraftStoreProvider),
      partition: partition,
      draftId: _draftId,
      intentId: _intentId,
      fields: {
        'narrative': _narrative.text.trim(),
        'occurred_at': _occurredAt.toUtc().toIso8601String(),
        'student_ref': _studentRef.text.trim(),
        'reporter_contact': _contact.text.trim(),
      },
      immediateDanger: _immediateDanger,
    );
    if (!mounted) return;
    ref.invalidate(conductDraftsProvider);
    // Danger routes manual response whether or not the save succeeded.
    setState(() => (_busy, _status, _routedToManualResponse) =
        (false, status, _immediateDanger));
  }

  Future<void> _send(DraftPartition partition) async {
    setState(() => _busy = true);
    final submitter = ref.read(conductDraftSubmitterProvider);
    final status = await sendConductReportDraft(submitter, partition, _draftId);
    if (!mounted) return;
    ref.invalidate(conductDraftsProvider);
    setState(() => (_busy, _status) = (false, status));
  }

  Future<void> _discard(DraftPartition partition, String draftId) async {
    final store = ref.read(conductDraftStoreProvider);
    await store.discardDraft(partition, draftId).catchError((_) {});
    if (!mounted) return;
    ref.invalidate(conductDraftsProvider);
    if (draftId == _draftId) _reset();
  }

  @override
  Widget build(BuildContext context) {
    final partition = ref.watch(conductDraftPartitionProvider);
    ref.listen(conductDraftPartitionProvider, (prev, next) {
      if (prev?.key != next?.key) _reset();
    });
    final drafts = ref.watch(conductDraftsProvider).asData?.value ??
        const <DraftView>[];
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
                onPressed: (partition == null || _locked || _busy)
                    ? null
                    : () => _saveDraft(partition),
                icon: const Icon(Icons.lock_outline),
                label: const Text('Save draft on this device'),
              ),
              if (partition == null)
                const Text('Saving needs a signed-in school account. '
                    'Nothing was saved.'),
              ConductSendAction(
                available: ref.watch(conductIntakeGatewayProvider) != null,
                onSend: (partition == null || _busy || !_sendable)
                    ? null
                    : () => _send(partition),
              ),
              ConductDraftRecoveryList(
                drafts: drafts,
                onDiscard: partition == null
                    ? null
                    : (id) => _discard(partition, id),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
