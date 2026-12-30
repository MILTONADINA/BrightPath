import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/validation/sync_text_constraints.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../models/security_round.dart';
import '../providers/security_providers.dart';
import 'round_save_service.dart';
import '../widgets/security_outage_panel.dart';

/// New patrol-round form. Route: /security/round/new.
///
/// Works offline in the field: on save the round goes to the API, or falls back
/// to the offline sync queue (guards walk areas with no signal). Mirrors the
/// attendance/clinic save+snackbar UX (showRoundSaveSnackBar).
class RoundFormScreen extends ConsumerStatefulWidget {
  const RoundFormScreen({super.key});

  @override
  ConsumerState<RoundFormScreen> createState() => _RoundFormScreenState();
}

class _RoundFormScreenState extends ConsumerState<RoundFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _checkpointController = TextEditingController();
  final _notesController = TextEditingController();

  String _status = securityRoundStatuses.first;
  bool _isSaving = false;

  @override
  void dispose() {
    _checkpointController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _isSaving = true);
    try {
      final service = RoundSaveService(ref);
      final result = await service.saveRound(
        checkpoint: _checkpointController.text.trim(),
        status: _status,
        notes: _notesController.text.trim(),
      );
      if (!mounted) return;
      showRoundSaveSnackBar(context, result: result);
      if (result.success) {
        ref.invalidate(roundsProvider);
        ref.invalidate(todayRoundsProvider);
        if (context.canPop()) {
          context.pop();
        } else {
          context.go('/security/log');
        }
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Patrol Round'),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              const SecurityOutagePanel(),
              _CheckpointField(controller: _checkpointController),
              const SizedBox(height: 16),
              Text(
                'Status',
                style: Theme.of(context).textTheme.labelLarge,
              ),
              const SizedBox(height: 8),
              SegmentedButton<String>(
                segments: [
                  for (final s in securityRoundStatuses)
                    ButtonSegment(
                      value: s,
                      label: Text(securityRoundStatusLabel(s)),
                      icon: Icon(
                        s == 'clear' ? Icons.check_circle : Icons.warning,
                      ),
                    ),
                ],
                selected: {_status},
                onSelectionChanged: (sel) =>
                    setState(() => _status = sel.first),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _notesController,
                decoration: const InputDecoration(
                  labelText: 'Notes',
                  border: OutlineInputBorder(),
                ),
                maxLines: 3,
                validator: (v) => validateBoundedSyncText(
                  v,
                  maxLength: syncLongTextMaxLength,
                ),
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
                label: Text(_isSaving ? 'Saving...' : 'Save Round'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Checkpoint entry: an autocomplete over common checkpoints that still accepts
/// free text. Required.
class _CheckpointField extends StatelessWidget {
  final TextEditingController controller;

  const _CheckpointField({required this.controller});

  @override
  Widget build(BuildContext context) {
    return Autocomplete<String>(
      onSelected: (value) => controller.text = value,
      optionsBuilder: (value) {
        if (value.text.isEmpty) return securityCheckpoints;
        return securityCheckpoints.where(
          (c) => c.toLowerCase().contains(value.text.toLowerCase()),
        );
      },
      fieldViewBuilder: (context, textController, focusNode, onSubmit) {
        return TextFormField(
          controller: textController,
          focusNode: focusNode,
          // Sync the form's controller via onChanged, NOT addListener:
          // fieldViewBuilder re-runs on every rebuild, so addListener would
          // accumulate an unbounded number of listeners (input laggier over
          // the session on low-end devices).
          onChanged: (v) => controller.text = v,
          decoration: const InputDecoration(
            labelText: 'Checkpoint *',
            hintText: 'e.g. Main Gate',
            border: OutlineInputBorder(),
          ),
          validator: (v) => validateBoundedSyncText(
            v,
            maxLength: securityCheckpointMaxLength,
            requiredMessage: 'Checkpoint is required',
          ),
        );
      },
    );
  }
}
