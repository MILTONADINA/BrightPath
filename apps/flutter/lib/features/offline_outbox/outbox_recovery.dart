import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/offline/typed_operation_record.dart';
import 'outbox_copy.dart';
import 'outbox_providers.dart';

/// Feature 39 Screen Requirements: one recovery action per state.
/// - pending -> try upload now (typed drain, same bound key)
/// - conflict -> review (details, copy); never a silent overwrite
/// - indeterminate -> check upload result (resend the SAME key; the server
///   reconciles, never a second effect)
/// - locked -> copy details (export); never sent, never dropped
Future<void> runRecovery(
  BuildContext context,
  WidgetRef ref,
  OutboxOperationRecord record,
) async {
  switch (actionFor(record)) {
    case OutboxRecoveryAction.retry:
    case OutboxRecoveryAction.reconcile:
      await _drain(context, ref);
    case OutboxRecoveryAction.reviewConflict:
      await _reviewConflict(context, record);
    case OutboxRecoveryAction.export:
      await copyRecordDetails(context, record);
    case OutboxRecoveryAction.none:
      return;
  }
}

Future<void> _drain(BuildContext context, WidgetRef ref) async {
  final drain = ref.read(typedOutboxDrainProvider);
  if (drain == null) {
    _announce(
      context,
      'Upload is not available yet. Your change is still waiting on this '
      'device and has not been sent.',
    );
    return;
  }
  final done = await drain.drain();
  ref.invalidate(outboxRecordsProvider);
  if (!context.mounted) return;
  _announce(
    context,
    done == 0
        ? 'Nothing was uploaded. Your changes are still waiting on this device.'
        : '$done ${done == 1 ? 'change' : 'changes'} uploaded.',
  );
}

Future<void> copyRecordDetails(
  BuildContext context,
  OutboxOperationRecord record,
) async {
  await Clipboard.setData(ClipboardData(text: recordDetails(record)));
  if (context.mounted) _announce(context, 'Details copied');
}

Future<void> _reviewConflict(
  BuildContext context,
  OutboxOperationRecord record,
) => showDialog<void>(
  context: context,
  builder: (dialogContext) => AlertDialog(
    title: const Text('Conflict: not sent'),
    content: SingleChildScrollView(
      child: Text(
        'This change was not applied because the record changed on the '
        'server or the request did not match an earlier one. It is kept '
        'on this device.\n\n${recordDetails(record)}',
      ),
    ),
    actions: [
      TextButton(
        style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
        onPressed: () => copyRecordDetails(dialogContext, record),
        child: const Text('Copy details'),
      ),
      FilledButton(
        style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
        onPressed: () => Navigator.pop(dialogContext),
        child: const Text('Close'),
      ),
    ],
  ),
);

/// SnackBar content is announced by TalkBack/VoiceOver as a live region.
void _announce(BuildContext context, String message) {
  ScaffoldMessenger.maybeOf(context)?.showSnackBar(
    SnackBar(content: Semantics(liveRegion: true, child: Text(message))),
  );
}
