import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:uuid/uuid.dart';

import '../data/visitor_entry_api.dart';
import '../providers/round_providers.dart';
import '../widgets/security_outage_panel.dart';
import 'visitor_entry_copy.dart';

/// Visitor Entry (US-33.1 surface; FR-008, US-33.5). Online-only: an entry is
/// never queued. It collects name, purpose and host; an optional identity
/// field appears ONLY after the server reports the school's procedure needs
/// it. Recording a visitor grants no access and replaces no physical check.
class VisitorEntryScreen extends ConsumerStatefulWidget {
  const VisitorEntryScreen({super.key});

  @override
  ConsumerState<VisitorEntryScreen> createState() => _VisitorEntryScreenState();
}

class _VisitorEntryScreenState extends ConsumerState<VisitorEntryScreen> {
  static const _uuid = Uuid();

  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _purpose = TextEditingController();
  final _host = TextEditingController();
  final Map<String, TextEditingController> _procedure = {};

  /// The intent id of THIS entry: reused on every resubmission until recorded.
  String _intentId = _uuid.v4();
  bool _saving = false;
  String? _message;

  @override
  void dispose() {
    for (final c in [_name, _purpose, _host, ..._procedure.values]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _message = null;
    });
    try {
      final reachable = ref.read(securityBackendReachableProvider.notifier);
      final result = await ref
          .read(visitorEntryApiProvider)
          .register(
            id: _intentId,
            visitorName: _name.text,
            purpose: _purpose.text,
            hostName: _host.text,
            procedureFields: {
              for (final e in _procedure.entries) e.key: e.value.text,
            },
          );
      reachable.report(result is! VisitorEntryUnavailable);
      if (!mounted) return;
      _apply(result);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _apply(VisitorEntryResult result) {
    switch (result) {
      case VisitorEntryRecorded():
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text(VisitorEntryCopy.recorded)),
        );
        _intentId = _uuid.v4();
        if (context.canPop()) context.pop();
      case VisitorEntryIdentityRequired(:final fields):
        setState(() {
          for (final f in fields) {
            _procedure.putIfAbsent(f, TextEditingController.new);
          }
          _message = VisitorEntryCopy.identityRequired;
        });
      case VisitorEntryFieldNotPermitted(:final fields):
        setState(() {
          for (final f in fields) {
            _procedure.remove(f)?.dispose();
          }
          _message = VisitorEntryCopy.fieldNotPermitted;
        });
      case VisitorEntryProcedureUnconfigured():
        setState(() => _message = VisitorEntryCopy.unconfigured);
      case VisitorEntryUnavailable():
        setState(() => _message = VisitorEntryCopy.unavailable);
      case VisitorEntryRefused(:final code):
        setState(() => _message = VisitorEntryCopy.refused(code));
    }
  }

  String? _required(String? v) =>
      (v == null || v.trim().isEmpty) ? 'Required' : null;

  @override
  Widget build(BuildContext context) {
    final outage = ref.watch(securityOutageProvider);
    return Scaffold(
      appBar: AppBar(title: const Text(VisitorEntryCopy.title)),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            const SecurityOutagePanel(),
            const Text(VisitorEntryCopy.notAccess),
            const SizedBox(height: 16),
            TextFormField(
              controller: _name,
              maxLength: 120,
              decoration: const InputDecoration(labelText: 'Visitor name'),
              validator: _required,
            ),
            TextFormField(
              controller: _purpose,
              maxLength: 200,
              decoration: const InputDecoration(labelText: 'Purpose of visit'),
              validator: _required,
            ),
            TextFormField(
              controller: _host,
              maxLength: 120,
              decoration: const InputDecoration(
                labelText: 'Person being visited (optional)',
              ),
            ),
            for (final e in _procedure.entries)
              TextFormField(
                controller: e.value,
                decoration: InputDecoration(
                  labelText: visitorFieldLabels[e.key] ?? e.key,
                  helperText: VisitorEntryCopy.procedureHelper,
                ),
                validator: _required,
              ),
            if (_message != null)
              Semantics(
                liveRegion: true,
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: Text(_message!),
                ),
              ),
            const SizedBox(height: 16),
            SizedBox(
              height: 56,
              child: FilledButton.icon(
                onPressed: _saving || outage ? null : _submit,
                icon: const Icon(Icons.how_to_reg_outlined),
                label: Text(_saving ? 'Saving...' : 'Record visitor entry'),
              ),
            ),
            if (outage)
              const Padding(
                padding: EdgeInsets.only(top: 8),
                child: Text(VisitorEntryCopy.onlineOnly),
              ),
          ],
        ),
      ),
    );
  }
}
