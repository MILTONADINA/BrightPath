import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../domain/placement_log_draft.dart';
import '../domain/placement_log_policy.dart';
import '../providers/placement_log_providers.dart';
import '../widgets/placement_log_notices.dart';
import '../widgets/placement_log_state_chip.dart';

/// Entry form for one learner log entry. Saving writes to this phone only;
/// the result message always says exactly what happened.
class PlacementLogEntryFormScreen extends ConsumerStatefulWidget {
  const PlacementLogEntryFormScreen({super.key, required this.placementId});

  final String placementId;

  @override
  ConsumerState<PlacementLogEntryFormScreen> createState() => _FormState();
}

class _FormState extends ConsumerState<PlacementLogEntryFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _activities = TextEditingController();
  final _skills = TextEditingController();
  final _week = TextEditingController();
  DateTime _date = DateTime.now();
  bool _saving = false;
  String? _message;

  @override
  void dispose() {
    _activities.dispose();
    _skills.dispose();
    _week.dispose();
    super.dispose();
  }

  String get _isoDate =>
      '${_date.year.toString().padLeft(4, '0')}-'
      '${_date.month.toString().padLeft(2, '0')}-'
      '${_date.day.toString().padLeft(2, '0')}';

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(now.year - 1),
      lastDate: now,
      helpText: 'Day the work was done',
    );
    if (picked != null) setState(() => _date = picked);
  }

  Future<void> _save() async {
    if (_saving || !(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _saving = true;
      _message = null;
    });
    final service = ref.read(placementLogServiceProvider);
    try {
      await service.saveEntry(
        owner: ref.read(placementLogOwnerProvider),
        placementId: widget.placementId,
        content: PlacementLogContent(
          entryDate: _isoDate,
          activities: _activities.text,
          skillsLearned: _skills.text,
          weekNumber: int.tryParse(_week.text.trim()),
        ),
      );
      if (!mounted) return;
      final messenger = ScaffoldMessenger.of(context);
      Navigator.of(context).pop();
      messenger.showSnackBar(
        const SnackBar(
          content: Text(
            'Saved on this phone. It is a claim until a supervisor '
            'attests it.',
          ),
        ),
      );
    } on PlacementLogRefused catch (e) {
      if (mounted) {
        setState(() => _message = placementLogRefusalMessage(e.code));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!ref.watch(placementLogEnabledProvider)) {
      return Scaffold(
        appBar: AppBar(title: const Text('New log entry')),
        body: const Center(child: PlacementLogDisabledNotice()),
      );
    }
    return Scaffold(
      appBar: AppBar(title: const Text('New log entry')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            const PlacementLogClaimBanner(),
            const SizedBox(height: 16),
            OutlinedButton.icon(
              onPressed: _saving ? null : _pickDate,
              icon: const Icon(Icons.event),
              label: Text('Date: $_isoDate'),
              style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _activities,
              decoration: const InputDecoration(
                labelText: 'What did you do?',
                border: OutlineInputBorder(),
              ),
              minLines: 3,
              maxLines: 8,
              textInputAction: TextInputAction.newline,
              validator: (v) => (v == null || v.trim().isEmpty)
                  ? 'Describe the work you did.'
                  : null,
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _skills,
              decoration: const InputDecoration(
                labelText: 'Skills practised (optional)',
                border: OutlineInputBorder(),
              ),
              minLines: 1,
              maxLines: 4,
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _week,
              decoration: const InputDecoration(
                labelText: 'Week number (optional)',
                border: OutlineInputBorder(),
              ),
              keyboardType: TextInputType.number,
              validator: (v) {
                final t = v?.trim() ?? '';
                if (t.isEmpty) return null;
                final n = int.tryParse(t);
                return (n == null || n < 1) ? 'Enter a whole number.' : null;
              },
            ),
            if (_message != null) ...[
              const SizedBox(height: 16),
              Semantics(
                liveRegion: true,
                child: Text(
                  _message!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              ),
            ],
            const SizedBox(height: 24),
            FilledButton(
              onPressed: _saving ? null : _save,
              style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
              child: Text(_saving ? 'Saving…' : 'Save on this phone'),
            ),
          ],
        ),
      ),
    );
  }
}
