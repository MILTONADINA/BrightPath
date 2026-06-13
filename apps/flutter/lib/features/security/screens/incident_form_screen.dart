import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:uuid/uuid.dart';

import '../../../shared/widgets/sync_status_indicator.dart';
import '../models/security_incident.dart';
import '../providers/security_providers.dart';

/// New security-incident form. Route: /security/incident/new.
///
/// Incidents are ONLINE-ONLY by design: guards report from areas with signal,
/// so a failure surfaces an error SnackBar and the entry is NOT silently
/// dropped (unlike rounds, which queue offline).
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

  /// R19-06: a STABLE idempotency id for this submission, minted ONCE and reused
  /// on every re-tap of "Report Incident". Incidents are online-only with no
  /// offline queue, so a 3G lost-response-after-commit (server commits the row,
  /// the 2xx never reaches the device) surfaces a failure SnackBar and the guard
  /// re-taps. Re-sending the SAME id lets the backend upsert dedupe on it
  /// (CreateIncidentDto.id) instead of inserting a duplicate incident — mirroring
  /// the patrol-round/clinic-visit stable roundId/visitId held in widget/service
  /// state. Minting it inside SecurityApi.createIncident (the round-16 layer) gave
  /// every re-tap a fresh id and defeated dedupe for the only real retry vector.
  final String _incidentId = const Uuid().v4();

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
      await ref.read(securityApiProvider).createIncident(<String, dynamic>{
        // Stable per-submission id so a re-tap after a lost-response-after-commit
        // re-sends the SAME id and the backend dedupes instead of double-inserting.
        'id': _incidentId,
        'incident_type': _typeController.text.trim(),
        'severity': _severity,
        'title': _titleController.text.trim(),
        'description': _descriptionController.text.trim(),
        'location': _locationController.text.trim(),
        if (action.isNotEmpty) 'action_taken': action,
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Incident reported')),
      );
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
              TextFormField(
                controller: _typeController,
                decoration: const InputDecoration(
                  labelText: 'Incident type *',
                  hintText: 'e.g. Trespassing, Theft',
                  border: OutlineInputBorder(),
                ),
                validator: _required('Incident type is required'),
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
                decoration: const InputDecoration(
                  labelText: 'Title *',
                  border: OutlineInputBorder(),
                ),
                validator: _required('Title is required'),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _descriptionController,
                decoration: const InputDecoration(
                  labelText: 'Description *',
                  border: OutlineInputBorder(),
                ),
                maxLines: 4,
                validator: _required('Description is required'),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _locationController,
                decoration: const InputDecoration(
                  labelText: 'Location *',
                  border: OutlineInputBorder(),
                ),
                validator: _required('Location is required'),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _actionController,
                decoration: const InputDecoration(
                  labelText: 'Action taken',
                  border: OutlineInputBorder(),
                ),
                maxLines: 2,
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

  String? Function(String?) _required(String message) =>
      (v) => (v == null || v.trim().isEmpty) ? message : null;
}
