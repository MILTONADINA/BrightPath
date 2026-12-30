import 'package:material_ui/material_ui.dart';

import '../../core/offline/typed_operation_record.dart';
import '../../offline/offline_copy.dart';

/// Feature 39 FR-002 / Screen Requirements (native): copy for the typed
/// outbox. Local intent is "waiting to upload", never "saved"; only a record
/// the server confirmed (`done`) is gone from this list.

export '../../offline/offline_copy.dart' show kDeviceLossRpoStatement;

/// Journey nouns for the per-journey banner. Only the spec's own example is
/// named; every other journey uses the neutral noun.
const Map<String, String> kJourneyNouns = {'attendance': 'attendance mark'};

String journeyKeyOf(String catalogueOperationId) =>
    catalogueOperationId.split('.').first;

String journeyNoun(String catalogueOperationId) =>
    kJourneyNouns[journeyKeyOf(catalogueOperationId)] ?? 'change';

/// "2 attendance marks waiting to upload".
String journeyWaitingLabel(int count, String noun) =>
    '$count ${count == 1 ? noun : '${noun}s'} waiting to upload';

const String kOutboxTitle = 'Waiting to upload';
const String kOutboxEmpty =
    'Nothing is waiting on this device. Changes you make online are sent '
    'straight away.';
const String kOutboxLoadError =
    'Waiting changes could not be read from this device. Close and reopen '
    'the app; if this keeps happening, contact your administrator.';
const String kOutboxRevokedLock =
    'Locked because your access changed. Sign in again. Nothing waiting here '
    'will be sent; copy the details to keep a record.';
const String kOutboxWindowLock =
    'Locked because this device was offline for longer than allowed. Nothing '
    'waiting here will be sent; copy the details to keep a record.';
const String kOutboxLocked = kLockedMessage;

/// Text label per state (never colour alone).
String stateLabel(OutboxState s) => switch (s) {
  OutboxState.pending => 'Pending: waiting to upload',
  OutboxState.sending => 'Uploading now',
  OutboxState.conflict => 'Conflict: needs your review',
  OutboxState.indeterminate => 'Upload result unknown',
  OutboxState.done => 'Uploaded',
  OutboxState.locked => 'Locked: will not be sent',
};

IconData stateIcon(OutboxState s) => switch (s) {
  OutboxState.pending => Icons.schedule,
  OutboxState.sending => Icons.cloud_upload_outlined,
  OutboxState.conflict => Icons.call_split,
  OutboxState.indeterminate => Icons.help_outline,
  OutboxState.done => Icons.cloud_done_outlined,
  OutboxState.locked => Icons.lock_outline,
};

/// The one recovery action offered for a state; null when none applies.
String? recoveryLabel(OutboxRecoveryAction a) => switch (a) {
  OutboxRecoveryAction.none => null,
  OutboxRecoveryAction.retry => 'Try upload now',
  OutboxRecoveryAction.reviewConflict => 'Review conflict',
  OutboxRecoveryAction.reconcile => 'Check upload result',
  OutboxRecoveryAction.export => 'Copy details',
};

/// Pending records get "Try upload now" (the record recovery is `none`
/// because it is not stuck yet).
OutboxRecoveryAction actionFor(OutboxOperationRecord r) =>
    r.state == OutboxState.pending ? OutboxRecoveryAction.retry : r.recovery;

/// Export text: identifiers and state only; the payload stays on device.
String recordDetails(OutboxOperationRecord r) =>
    'Operation: ${r.catalogueOperationId}\n'
    'Intent: ${r.intentId}\n'
    'Created on device: ${r.authoredAt.toIso8601String()}\n'
    'State: ${stateLabel(r.state)}\n'
    '${r.lastError == null ? '' : 'Reason: ${r.lastError}\n'}';
