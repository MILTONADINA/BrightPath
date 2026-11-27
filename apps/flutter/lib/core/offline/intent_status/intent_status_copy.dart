import 'intent_status_record.dart';

/// User-facing copy for durable intent status (feature 41 FR-007).
///
/// Status text mirrors the policy `STATUS_TEXT` verbatim. "Saved" is used only
/// for a server-committed intent; every other status says plainly that the
/// work is not yet saved. No string here contains a record's data.

String statusText(IntentStatusKey status) {
  switch (status) {
    case IntentStatusKey.pending:
      return 'Waiting to sync, on this device only';
    case IntentStatusKey.syncing:
      return 'Sending, not yet saved';
    case IntentStatusKey.failed:
      return 'Not sent, still on this device';
    case IntentStatusKey.conflicted:
      return 'Changed elsewhere, needs your review';
    case IntentStatusKey.indeterminate:
      return 'Outcome unknown, check before repeating';
    case IntentStatusKey.committed:
      return 'Saved';
    case IntentStatusKey.quarantined:
      return 'Held on this device, access changed';
  }
}

/// The loss/revocation boundary: what can still destroy or stop this work.
///
/// Grounded in current behaviour: the queue survives sign-out and an
/// involuntary session loss (`auth_offline_wipe.dart`), replays only under the
/// user and school that created it (F-008 fence), and is lost only if the app's
/// data is removed before it syncs.
String boundaryText(IntentStatusKey status) {
  switch (status) {
    case IntentStatusKey.committed:
      return 'Saved by the school server.';
    case IntentStatusKey.quarantined:
      return 'Not sent while your access is changed. It stays on this '
          'device until your school restores access or it is removed.';
    case IntentStatusKey.pending:
    case IntentStatusKey.syncing:
    case IntentStatusKey.failed:
    case IntentStatusKey.conflicted:
    case IntentStatusKey.indeterminate:
      return 'Kept on this device only. It is sent only while you are signed '
          'in to this school. Uninstalling the app or clearing its data '
          'before it syncs loses it.';
  }
}

/// Recovery guidance. Indeterminate work never offers a repeat: the app
/// reconciles the same intent and the user is told not to enter it again.
String recoveryText(IntentRecoveryActionKey action) {
  switch (action) {
    case IntentRecoveryActionKey.waitForSync:
      return 'It will send automatically when you are online.';
    case IntentRecoveryActionKey.retrySameIntent:
      return 'Send failed changes again. The same change is reused, so it '
          'cannot be saved twice.';
    case IntentRecoveryActionKey.resolveConflict:
      return 'Open the record to compare both versions before choosing.';
    case IntentRecoveryActionKey.reconcileOutcome:
      return 'The app is checking whether this was saved. Do not enter it '
          'again.';
    case IntentRecoveryActionKey.none:
      return '';
    case IntentRecoveryActionKey.contactSchoolQuarantined:
      return 'Contact your school administrator.';
  }
}

/// Age since the intent was first queued, in plain words.
String ageText(int ageSeconds) {
  if (ageSeconds < 60) return 'Queued less than a minute ago';
  final minutes = ageSeconds ~/ 60;
  if (minutes < 60) {
    return 'Queued $minutes ${minutes == 1 ? 'minute' : 'minutes'} ago';
  }
  final hours = minutes ~/ 60;
  if (hours < 24) return 'Queued $hours ${hours == 1 ? 'hour' : 'hours'} ago';
  final days = hours ~/ 24;
  return 'Queued $days ${days == 1 ? 'day' : 'days'} ago';
}

/// The single summary used both on screen and for the one announcement.
String unsavedSummaryText(int unsaved) =>
    '$unsaved ${unsaved == 1 ? 'item' : 'items'} not yet saved';

/// Panel-level action for failed work (re-queues the same intents).
const sendFailedAgainLabel = 'Send failed again';
const showDetailsLabel = 'Show details';
const hideDetailsLabel = 'Hide details';

/// Full programmatic description of one record for assistive technology.
String recordSemanticsLabel(IntentStatusRecord record, int nowMs) {
  final parts =
      <String>[
            statusText(record.statusKey),
            if (!record.presentsAsSaved) ageText(record.ageSeconds(nowMs)),
            boundaryText(record.statusKey),
            recoveryText(record.recoveryActionKey),
          ]
          .where((part) => part.isNotEmpty)
          .map((p) => p.endsWith('.') ? p.substring(0, p.length - 1) : p);
  return '${parts.join('. ')}.';
}
