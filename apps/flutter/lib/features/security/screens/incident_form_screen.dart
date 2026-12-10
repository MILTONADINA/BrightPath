import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:uuid/uuid.dart';

import '../../../core/validation/sync_text_constraints.dart';
import '../../../shared/widgets/sync_status_indicator.dart';
import '../models/security_incident.dart';
import '../providers/security_providers.dart';
import '../widgets/security_outage_panel.dart';
import 'incident_payload_validator.dart';
import 'incident_save_service.dart';

/// New security-incident form. Route: /security/incident/new.
///
/// Guards can report from no-signal areas; submissions queue durably offline.
class IncidentFormScreen extends ConsumerStatefulWidget {
  const IncidentFormScreen({super.key});

  @override
  ConsumerState<IncidentFormScreen> createState() => _IncidentFormScreenState();
}

class _IncidentFormScreenState extends ConsumerState<IncidentFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _typeController = TextEditingController();
  final _titleController = TextEditingController();
  final _descriptionController = TextEditingController();
  final _locationController = TextEditingController();
  final _actionController = TextEditingController();

  String _severity = securityIncidentSeverities.first;
  bool _isSaving = false;

  /// Stable across online attempts and offline replay for server idempotency.
  final String _incidentId = const Uuid().v4();
  String? _occurredAt;

  @override
  void dispose() {
    _typeController.dispose();
    _titleController.dispose();
    _descriptionController.dispose();
    _locationController.dispose();
    _actionController.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _isSaving = true);
    try {
      final action = _actionController.text.trim();
      final result = await IncidentSaveService(ref).save(<String, dynamic>{
        'id': _incidentId,
        'incident_type': _typeController.text.trim(),
        'severity': _severity,
        'title': _titleController.text.trim(),
        'description': _descriptionController.text.trim(),
        'location': _locationController.text.trim(),
        'occurred_at': _occurredAt ??= DateTime.now().toUtc().toIso8601String(),
        if (action.isNotEmpty) 'action_taken': action,
      });
      if (!mounted) return;
      showIncidentSaveSnackBar(context, result: result);
      if (!result.success) return;
      ref.invalidate(incidentsProvider);
      if (context.canPop()) {
        context.pop();
      } else {
        context.go('/security/log');
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Failed to report incident: $e')),
      );
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Log Incident'),
        actions: const [SyncStatusIndicator(), SizedBox(width: 16)],
      ),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              const SecurityOutagePanel(),
              TextFormField(
                controller: _typeController,
                maxLength: incidentTypeMaxLength,
                maxLengthEnforcement: MaxLengthEnforcement.enforced,
                decoration: const InputDecoration(
                  labelText: 'Incident type *',
                  hintText: 'e.g. Trespassing, Theft',
                  border: OutlineInputBorder(),
                ),
                validator: validateIncidentTypeText,
              ),
              const SizedBox(height: 16),
              DropdownButtonFormField<String>(
                initialValue: _severity,
                decoration: const InputDecoration(
                  labelText: 'Severity',
                  border: OutlineInputBorder(),
                ),
                items: [
                  for (final s in securityIncidentSeverities)
                    DropdownMenuItem(
                      value: s,
                      child: Text(securityIncidentSeverityLabel(s)),
                    ),
                ],
                onChanged: (v) => setState(
                  () => _severity = v ?? securityIncidentSeverities.first,
                ),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _titleController,
                maxLength: incidentTitleMaxLength,
                maxLengthEnforcement: MaxLengthEnforcement.enforced,
                decoration: const InputDecoration(
                  labelText: 'Title *',
                  border: OutlineInputBorder(),
                ),
                validator: validateIncidentTitleText,
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _descriptionController,
                maxLength: incidentDescriptionMaxLength,
                maxLengthEnforcement: MaxLengthEnforcement.enforced,
                decoration: const InputDecoration(
                  labelText: 'Description *',
                  border: OutlineInputBorder(),
                ),
                maxLines: 4,
                validator: validateIncidentDescriptionText,
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _locationController,
                maxLength: incidentLocationMaxLength,
                maxLengthEnforcement: MaxLengthEnforcement.enforced,
                decoration: const InputDecoration(
                  labelText: 'Location *',
                  border: OutlineInputBorder(),
                ),
                validator: validateIncidentLocationText,
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _actionController,
                maxLength: incidentActionTakenMaxLength,
                maxLengthEnforcement: MaxLengthEnforcement.enforced,
                decoration: const InputDecoration(
                  labelText: 'Action taken',
                  border: OutlineInputBorder(),
                ),
                maxLines: 2,
                validator: validateIncidentActionText,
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
                    : const Icon(Icons.report),
                label: Text(_isSaving ? 'Reporting...' : 'Report Incident'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
