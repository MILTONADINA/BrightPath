import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/offline/sync_replay_actions.dart';
import '../../../l10n/sync/sync_l10n.dart';
import '../data/transport_capture_service.dart';
import '../data/transport_copy.dart';
import '../data/transport_custody_payloads.dart';
import '../providers/transport_providers.dart';
import '../widgets/transport_manual_procedure_panel.dart';

/// Report a transport incident (US-38.7, FR-009, FR-010).
/// Route: /transport/trips/:tripId/incident.
///
/// A report is not a finding. Recording never contacts police or anyone else;
/// escalation is a separate human act by another authorized person. During an
/// outage the physical emergency process is shown and the report stays on the
/// device with an explicit pending state.
class TransportIncidentScreen extends ConsumerStatefulWidget {
  final String tripId;

  const TransportIncidentScreen({super.key, required this.tripId});

  @override
  ConsumerState<TransportIncidentScreen> createState() =>
      _TransportIncidentScreenState();
}

class _TransportIncidentScreenState
    extends ConsumerState<TransportIncidentScreen> {
  final _kind = TextEditingController();
  final _summary = TextEditingController();
  final _stop = TextEditingController();

  /// Minted once: retries and offline replay carry the same report id.
  final String _reportId = const Uuid().v4();
  DateTime? _capturedAt;
  TransportCaptureResult? _result;
  bool _saving = false;

  @override
  void dispose() {
    _kind.dispose();
    _summary.dispose();
    _stop.dispose();
    super.dispose();
  }

  bool get _kindValid => transportIncidentKindPattern.hasMatch(_kind.text);

  Future<void> _submit() async {
    setState(() => _saving = true);
    _capturedAt ??= DateTime.now();
    final result = await ref.read(transportCaptureServiceProvider).capture(
          transportIncidentOfflineAction,
          _reportId,
          transportIncidentPayload(
            id: _reportId,
            tripId: widget.tripId,
            kind: _kind.text,
            capturedAt: _capturedAt!,
            summary: _summary.text,
            stopLabel: _stop.text,
          ),
        );
    if (!mounted) return;
    setState(() {
      _saving = false;
      _result = result;
    });
  }

  @override
  Widget build(BuildContext context) {
    final result = _result;
    final locked =
        result != null && result.state != TransportCaptureState.refused;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Report incident'),
        actions: const [TransportManualProcedureAction()],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text(
            'This records a report. It is not a finding and contacts no one '
            'automatically. Follow your school\'s emergency process first.',
          ),
          const SizedBox(height: 12),
          TextField(
            key: const Key('transport-incident-kind'),
            controller: _kind,
            enabled: !locked,
            maxLength: 40,
            decoration: InputDecoration(
              labelText: 'Kind',
              helperText: 'Lower-case word, e.g. breakdown',
              errorText: _kind.text.isNotEmpty && !_kindValid
                  ? 'Use lower-case letters, digits or _'
                  : null,
            ),
            onChanged: (_) => setState(() {}),
          ),
          TextField(
            controller: _stop,
            enabled: !locked,
            maxLength: 100,
            decoration: const InputDecoration(
              labelText: 'Stop or place (coarse label only)',
            ),
          ),
          TextField(
            controller: _summary,
            enabled: !locked,
            maxLength: 2000,
            maxLines: 4,
            decoration: const InputDecoration(labelText: 'What happened'),
          ),
          const SizedBox(height: 8),
          FilledButton(
            key: const Key('transport-incident-submit'),
            style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
            onPressed: !_kindValid || _saving || locked ? null : _submit,
            child: Text(_saving ? 'Saving…' : 'Record report'),
          ),
          const SizedBox(height: 12),
          if (result != null) _ResultView(result: result),
        ],
      ),
    );
  }
}

class _ResultView extends StatelessWidget {
  final TransportCaptureResult result;
  const _ResultView({required this.result});

  @override
  Widget build(BuildContext context) {
    switch (result.state) {
      case TransportCaptureState.savedOnDevice:
        return const Column(
          key: Key('transport-incident-pending'),
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Chip(
              avatar: Icon(Icons.schedule),
              label: Text('Pending: held on this device'),
            ),
            TransportManualProcedurePanel(
              detail: TransportCopy.emergencyProcess,
            ),
          ],
        );
      case TransportCaptureState.refused:
        return TransportManualProcedurePanel(
          detail: result.shown(context.syncL10n.syncNotSentNothingSaved),
        );
      case TransportCaptureState.recorded:
      case TransportCaptureState.uncertain:
        return ListTile(
          key: const Key('transport-incident-recorded'),
          leading: const Icon(Icons.description_outlined),
          title: Text(result.message),
        );
    }
  }
}
