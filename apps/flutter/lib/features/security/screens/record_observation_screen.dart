import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../l10n/sync/sync_l10n.dart';
import '../providers/round_providers.dart';
import '../widgets/security_outage_panel.dart';
import 'observation_save_service.dart';

/// Reports whether the device holds a location fix right now. The app ships no
/// location plugin, so the default honestly answers false ("no location");
/// a profile-approved adapter can be injected later without changing the op.
typedef LocationFixProbe = Future<bool> Function();

Future<bool> _noLocationFix() async => false;

/// Record Observation (US-33.2; FR-010, FR-012). Captures the device time at
/// save and whether a location fix was present; offline it lands in the Drift
/// outbox as `security_round_observation.record` with a stable intent id.
class RecordObservationScreen extends ConsumerStatefulWidget {
  const RecordObservationScreen({
    super.key,
    required this.roundId,
    this.initialCheckpoint,
    this.locationFix = _noLocationFix,
  });

  final String roundId;
  final String? initialCheckpoint;
  final LocationFixProbe locationFix;

  @override
  ConsumerState<RecordObservationScreen> createState() =>
      _RecordObservationScreenState();
}

class _RecordObservationScreenState
    extends ConsumerState<RecordObservationScreen> {
  String? _checkpoint;
  String _status = 'clear';
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _checkpoint = widget.initialCheckpoint;
  }

  List<String>? _checkpoints() =>
      ref.read(roundViewProvider(widget.roundId)).value?.requiredCheckpoints ??
      cachedAssignment(ref, widget.roundId)?.requiredCheckpoints;

  Future<void> _save() async {
    final checkpoint = _checkpoint;
    if (checkpoint == null) {
      setState(() => _error = 'Choose a checkpoint for this round.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final located = await widget.locationFix();
      final result = await ObservationSaveService(ref).record(
        roundId: widget.roundId,
        checkpoint: checkpoint,
        status: _status,
        locationPresent: located,
        requiredCheckpoints: _checkpoints(),
      );
      if (!mounted) return;
      if (!result.success) {
        setState(
          () => _error = result.nothingSaved
              ? context.syncL10n.syncNotSentNothingSaved
              : result.message,
        );
        return;
      }
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(result.message)));
      if (!result.savedOffline) {
        ref.invalidate(roundViewProvider(widget.roundId));
      }
      if (context.canPop()) context.pop();
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.watch(roundViewProvider(widget.roundId));
    ref.watch(roundAssignmentsProvider);
    final checkpoints = _checkpoints() ?? const <String>[];
    final selected = checkpoints.contains(_checkpoint) ? _checkpoint : null;
    return Scaffold(
      appBar: AppBar(title: const Text('Record observation')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SecurityOutagePanel(),
          if (checkpoints.isEmpty)
            const Text(
              'The checkpoint list is unavailable. Follow the manual '
              'patrol procedure and record when the list loads.',
            )
          else
            DropdownButtonFormField<String>(
              initialValue: selected,
              decoration: const InputDecoration(labelText: 'Checkpoint'),
              items: [
                for (final c in checkpoints)
                  DropdownMenuItem(value: c, child: Text(c)),
              ],
              onChanged: (v) => setState(() => _checkpoint = v),
            ),
          const SizedBox(height: 16),
          Text(
            'What did you observe?',
            style: Theme.of(context).textTheme.titleSmall,
          ),
          const SizedBox(height: 8),
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(
                value: 'clear',
                icon: Icon(Icons.visibility_outlined),
                label: Text('Nothing to report'),
              ),
              ButtonSegment(
                value: 'issue',
                icon: Icon(Icons.report_outlined),
                label: Text('Issue seen'),
              ),
            ],
            selected: {_status},
            onSelectionChanged: (s) => setState(() => _status = s.first),
          ),
          const SizedBox(height: 16),
          const Row(
            children: [
              Icon(Icons.schedule_outlined),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'The time on this device is recorded when you save.',
                ),
              ),
            ],
          ),
          if (_error != null) ...[
            const SizedBox(height: 16),
            Semantics(
              liveRegion: true,
              child: Text(
                _error!,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ),
          ],
          const SizedBox(height: 24),
          SizedBox(
            height: 56,
            child: FilledButton.icon(
              onPressed: _saving || checkpoints.isEmpty ? null : _save,
              icon: const Icon(Icons.save_outlined),
              label: Text(_saving ? 'Saving...' : 'Save observation'),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Offline, the observation is saved on this device and sent when '
            'the connection returns.',
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
      ),
    );
  }
}
