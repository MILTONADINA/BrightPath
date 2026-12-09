import 'package:material_ui/material_ui.dart';

import '../../core/offline/sync_attention_state.dart';

/// Feature 25 (FR-006, US-25.2) copy for the "Needs attention" list. Every
/// state is named in text and with an icon, never by colour alone, and every
/// next action is one safe typed action. No label offers a delete.
const String attentionTitle = 'Needs attention';
const String attentionEmpty = 'Nothing needs attention';
const String attentionEmptyBody =
    'Everything you recorded on this phone has been sent or is waiting to '
    'send.';
const String attentionLocalLabel =
    'Shown from this phone only. These changes are not yet saved on the '
    'server.';
const String attentionOfflineLabel =
    'You are offline. This list is read from this phone (local).';
const String attentionNotSaved = 'Not yet saved on the server';
const String attentionDeniedTitle = 'This list is locked';
const String attentionDeniedBody =
    'The changes kept on this phone belong to another sign-in or school. '
    'They stay on this phone and are only shown to the person who recorded '
    'them.';
const String attentionErrorTitle = 'Could not read the work kept on this phone';
const String attentionErrorBody =
    'Nothing was deleted. Close and reopen this screen, or ask for support.';
const String attentionCopyDetails = 'Copy details for support';
const String attentionCheckingResult = 'We are checking the result';

String reasonLabel(AttentionReason reason) {
  switch (reason) {
    case AttentionReason.conflict:
      return 'Changed on the server too';
    case AttentionReason.authentication:
      return 'Sign-in needed';
    case AttentionReason.accessConflict:
      return 'Access removed';
    case AttentionReason.timeout:
      return 'Could not reach the server';
    case AttentionReason.retryBudgetExhausted:
      return 'Stopped after several tries';
    case AttentionReason.indeterminate:
      return attentionCheckingResult;
    case AttentionReason.unsupportedVersion:
      return 'App update needed';
    case AttentionReason.other:
      return 'Could not be sent';
  }
}

IconData reasonIcon(AttentionReason reason) {
  switch (reason) {
    case AttentionReason.conflict:
      return Icons.call_split;
    case AttentionReason.authentication:
      return Icons.lock_clock_outlined;
    case AttentionReason.accessConflict:
      return Icons.person_off_outlined;
    case AttentionReason.timeout:
      return Icons.cloud_off_outlined;
    case AttentionReason.retryBudgetExhausted:
      return Icons.sync_problem;
    case AttentionReason.indeterminate:
      return Icons.hourglass_top;
    case AttentionReason.unsupportedVersion:
      return Icons.system_update;
    case AttentionReason.other:
      return Icons.help_outline;
  }
}

String actionLabel(AttentionNextAction action) {
  switch (action) {
    case AttentionNextAction.retryNow:
      return 'Retry now';
    case AttentionNextAction.reviewConflict:
      return 'Review conflict';
    case AttentionNextAction.signInAgain:
      return 'Sign in again';
    case AttentionNextAction.retryLater:
      return 'Try sending now';
    case AttentionNextAction.waitForReconciliation:
      return 'Check status';
    case AttentionNextAction.updateApp:
      return 'Update the app';
    case AttentionNextAction.contactSupport:
      return attentionCopyDetails;
    case AttentionNextAction.contactAdministrator:
      return 'Contact your administrator';
  }
}

/// One line telling the user what the action does and what is kept.
String actionHint(AttentionNextAction action) {
  switch (action) {
    case AttentionNextAction.retryNow:
      return 'Sends it again with the same record. Nothing is duplicated.';
    case AttentionNextAction.reviewConflict:
      return 'Compare your change with the school record before sending.';
    case AttentionNextAction.signInAgain:
      return 'Your work stays on this phone while you sign in.';
    case AttentionNextAction.retryLater:
      return 'It will also be sent automatically when the server answers.';
    case AttentionNextAction.waitForReconciliation:
      return 'It may already be saved. Nothing will be sent twice.';
    case AttentionNextAction.updateApp:
      return 'Your work stays on this phone and is sent after the update.';
    case AttentionNextAction.contactSupport:
      return 'Copy the details and share them with your school support.';
    case AttentionNextAction.contactAdministrator:
      return 'Your work stays on this phone. Your school can restore your '
          'access.';
  }
}

const Map<String, String> _tableLabels = {
  'attendance_records': 'Attendance',
  'clinic_visits': 'Clinic visit',
  'security_rounds': 'Security round',
  'grades': 'Grade',
  'messages': 'Message',
  'file_uploads': 'File upload',
};

String recordedLabel(String table) =>
    _tableLabels[table] ?? table.replaceAll('_', ' ');

/// Screen-reader label naming what was recorded, the state and the action.
String cardSemantics(SyncAttentionItem item) =>
    '${recordedLabel(item.table)}. State: ${reasonLabel(item.reason)}. '
    '$attentionNotSaved. Action: ${actionLabel(item.nextAction)}.';
