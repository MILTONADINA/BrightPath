import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';

import '../conduct_report_draft.dart';

/// Bounds keep a sealed report under the spec's <= 15 KB send payload.
const conductNarrativeMaxLength = 4000;
const conductStudentRefMaxLength = 120;
const conductReporterContactMaxLength = 200;

/// Truthful report states (FR-018); no "syncing" state promises protection.
enum ConductReportStatus { editing, savedOnDevice, received, quotaFull }

/// The whole form is sealed as one plaintext through the encrypted draft vault.
String encodeConductDraft(Map<String, String> fields) => jsonEncode({
      for (final e in fields.entries)
        if (e.value.isNotEmpty) e.key: e.value,
    });

/// One encrypted in-memory draft vault per signed-in principal. Logout, user
/// switch or revocation rebuilds it and purges every draft and key (FR-018).
final conductDraftVaultProvider = Provider<ConductReportDraftVault>((ref) {
  ref.watch(
    authProvider.select(
      (a) => a.status == AuthStatus.unauthenticated ? null : a.user?.id,
    ),
  );
  final vault = ConductReportDraftVault();
  ref.onDispose(vault.purgeAll);
  return vault;
});

/// Returns null for a draft that cannot be opened; never invents content.
Map<String, dynamic>? decodeConductDraft(String? plaintext) {
  try {
    final value = jsonDecode(plaintext ?? '');
    return value is Map<String, dynamic> ? value : null;
  } on FormatException {
    return null;
  }
}

String conductEmergencyPrompt(String? emergencyContact) {
  final who = (emergencyContact == null || emergencyContact.trim().isEmpty)
      ? "your school's emergency contact or local emergency services"
      : emergencyContact.trim();
  return 'If someone is in immediate danger, call $who now. '
      'This app does not send alerts by itself.';
}

/// Shown first on the screen, before any field, and needs no API call.
class ConductEmergencyBanner extends StatelessWidget {
  const ConductEmergencyBanner({super.key, this.emergencyContact});

  final String? emergencyContact;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final onColor = scheme.onTertiaryContainer;
    final prompt = conductEmergencyPrompt(emergencyContact);
    return Semantics(
      container: true,
      header: true,
      label: 'In immediate danger? $prompt',
      excludeSemantics: true,
      child: Card(
        key: const Key('conduct-emergency-banner'),
        color: scheme.tertiaryContainer,
        child: ListTile(
          contentPadding: const EdgeInsets.all(16),
          leading: Icon(Icons.phone_in_talk, color: onColor),
          title: Text(
            'In immediate danger?',
            style: TextStyle(fontWeight: FontWeight.bold, color: onColor),
          ),
          subtitle: Text(prompt, style: TextStyle(color: onColor)),
        ),
      ),
    );
  }
}

/// Status text, announced to screen readers and never conveyed by colour only.
class ConductDraftStatusLine extends StatelessWidget {
  const ConductDraftStatusLine({super.key, required this.status});

  final ConductReportStatus status;

  static String textFor(ConductReportStatus status) => switch (status) {
        ConductReportStatus.editing => 'Not saved yet.',
        ConductReportStatus.savedOnDevice =>
          'Saved on this device - not sent. It is kept only while this app '
              'stays open and you stay signed in. Signing out removes it.',
        ConductReportStatus.received =>
          'Received. A safety check is the next step.',
        ConductReportStatus.quotaFull =>
          'This device already holds the most drafts allowed. '
              'Nothing new was saved.',
      };

  @override
  Widget build(BuildContext context) => Semantics(
        liveRegion: true,
        child: Text(textFor(status), key: const Key('conduct-draft-status')),
      );
}

/// Saving a draft in danger alerts nobody; say so and route manual response.
Widget conductManualResponseNotice(String? emergencyContact) => Semantics(
      liveRegion: true,
      child: Text(
        'Saving this draft did not alert anyone. '
        '${conductEmergencyPrompt(emergencyContact)}',
        key: const Key('conduct-manual-response'),
      ),
    );

/// Plain-language text field with an enforced length bound.
Widget conductTextField({
  required Key key,
  required TextEditingController controller,
  required String label,
  required int maxLength,
  required bool enabled,
  String? hint,
  int maxLines = 1,
  FormFieldValidator<String>? validator,
}) =>
    Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: TextFormField(
        key: key,
        controller: controller,
        enabled: enabled,
        maxLength: maxLength,
        maxLengthEnforcement: MaxLengthEnforcement.enforced,
        maxLines: maxLines,
        validator: validator,
        decoration: InputDecoration(
          labelText: label,
          hintText: hint,
          border: const OutlineInputBorder(),
        ),
      ),
    );

/// Truthful recovery line for every draft already held for this partition.
class ConductDraftRecoveryList extends StatelessWidget {
  const ConductDraftRecoveryList({super.key, required this.drafts});

  final List<DraftView> drafts;

  static String textFor(DraftView view) => switch (view.recovery) {
        DraftRecovery.available => decodeConductDraft(view.narrative) == null
            ? 'A draft on this device cannot be opened. Nothing was sent.'
            : 'Draft saved on this device - not sent.',
        DraftRecovery.keyLost ||
        DraftRecovery.schemaChanged =>
          'A draft on this device can no longer be opened. Nothing was sent.',
      };

  @override
  Widget build(BuildContext context) {
    return Column(
      key: const Key('conduct-draft-recovery-list'),
      children: [
        for (final view in drafts)
          ListTile(
            leading: const Icon(Icons.description_outlined),
            title: Text(textFor(view)),
          ),
      ],
    );
  }
}

/// Sending stays off until the generated mobile API exposes conduct intake.
class ConductSendUnavailable extends StatelessWidget {
  const ConductSendUnavailable({super.key});

  @override
  Widget build(BuildContext context) => const Column(
        children: [
          OutlinedButton(
            key: Key('conduct-send'),
            onPressed: null,
            child: Text('Send - not available in the app yet'),
          ),
          Text('Sending reports from the app is not switched on yet. '
              'Tell a senior staff member in person or by phone.'),
        ],
      );
}
