import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../conduct_report_draft_types.dart';

export '../conduct_report_draft_types.dart'
    show ConductReportStatus, decodeConductDraft, encodeConductDraft;

/// Bounds keep a sealed report under the spec's <= 15 KB send payload.
const conductNarrativeMaxLength = 4000;
const conductStudentRefMaxLength = 120;
const conductReporterContactMaxLength = 200;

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
          'Saved on this device - not sent. Nobody has been alerted. It stays '
              'on this device until it is sent or you sign out, and it will '
              'not send by itself. Signing out removes it.',
        ConductReportStatus.notSent =>
          'Saved on this device - not sent. Sending did not go through, so '
              'nobody has been alerted. Tap Send again when you are online.',
        ConductReportStatus.received =>
          'Received. A safety check is the next step.',
        ConductReportStatus.quotaFull =>
          'This device already holds the most drafts allowed. '
              'Nothing new was saved.',
        ConductReportStatus.saveFailed =>
          'This draft could not be saved on this device. '
              'Nothing was saved or sent.',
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
  const ConductDraftRecoveryList({
    super.key,
    required this.drafts,
    this.onDiscard,
  });

  final List<DraftView> drafts;

  /// Removes a draft from this device; null hides the action.
  final ValueChanged<String>? onDiscard;

  static String textFor(DraftView view) => switch (view.recovery) {
        DraftRecovery.available => decodeConductDraft(view.narrative) == null
            ? 'A draft on this device cannot be opened. Nothing was sent.'
            : 'Draft saved on this device - not sent.',
        DraftRecovery.keyLost ||
        DraftRecovery.schemaChanged =>
          'A draft on this device can no longer be opened. Nothing was sent.',
      };

  @override
  Widget build(BuildContext context) => Column(
        key: const Key('conduct-draft-recovery-list'),
        children: [
          for (final view in drafts)
            ListTile(
              leading: const Icon(Icons.description_outlined),
              title: Text(textFor(view)),
              trailing: onDiscard == null
                  ? null
                  : IconButton(
                      key: Key('conduct-discard-${view.draftId}'),
                      tooltip: 'Remove this draft from this device',
                      icon: const Icon(Icons.delete_outline),
                      onPressed: () => onDiscard!(view.draftId),
                    ),
            ),
        ],
      );
}

/// Date then time of the incident; null when the reporter cancels.
Future<DateTime?> pickConductOccurredAt(
  BuildContext context,
  DateTime initial,
) async {
  final d = await showDatePicker(
    context: context,
    initialDate: initial,
    firstDate: DateTime.now().subtract(const Duration(days: 365)),
    lastDate: DateTime.now(),
  );
  if (d == null || !context.mounted) return null;
  final t = await showTimePicker(
    context: context,
    initialTime: TimeOfDay.fromDateTime(initial),
  );
  if (t == null) return null;
  return DateTime(d.year, d.month, d.day, t.hour, t.minute);
}
