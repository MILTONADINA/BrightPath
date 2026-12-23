import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/offline/sync_operation.dart';
import '../../../core/offline/sync_service.dart' show syncQueueProvider;
import '../../../l10n/l10n_context.dart';
import '../../../l10n/sync/sync_l10n.dart';
import '../../../shared/widgets/sync_accept_server_refresh.dart';
import '../../../shared/widgets/sync_conflict_row.dart';
import '../data/sync_conflict_decisions.dart';
import '../data/sync_conflict_discard.dart';
import 'sync_conflict_discard_warning.dart';
import 'sync_repair_reset_warning.dart';

/// "Use the server version" on one conflicted row the server cannot resolve.
class SyncConflictDiscardButton extends ConsumerStatefulWidget {
  const SyncConflictDiscardButton({super.key, required this.operation});

  final SyncOperation operation;

  @override
  ConsumerState<SyncConflictDiscardButton> createState() =>
      _SyncConflictDiscardButtonState();
}

class _SyncConflictDiscardButtonState
    extends ConsumerState<SyncConflictDiscardButton> {
  bool _busy = false;

  Future<void> _useServer() async {
    // The row, and this button with it, leaves the list when it is removed.
    final messenger = ScaffoldMessenger.of(context);
    final container = ProviderScope.containerOf(context, listen: false);
    final l10n = context.l10n;
    final syncL10n = context.syncL10n;
    ConflictOwner? currentOwner() {
      final auth = container.read(authProvider);
      return conflictOwnerOf(
        auth.user?.id,
        auth.tenantId,
        auth.organizationId,
      );
    }

    void say(String message) =>
        messenger.showSnackBar(SnackBar(content: Text(message)));

    final owner = currentOwner();
    if (owner == null) return;
    final choice = await showSyncConflictDiscardWarning(
      context,
      change: describeConflictedChange(widget.operation),
    );
    if (!mounted || choice == null) return;
    if (choice == SyncRepairResetChoice.export) {
      await Clipboard.setData(
        ClipboardData(text: buildConflictCopyText(widget.operation)),
      );
      return say(l10n.syncRepairExportDone);
    }
    setState(() => _busy = true);
    final outcome = await discardConflictedChange(
      warned: widget.operation,
      owner: owner,
      currentOwner: currentOwner,
      queue: ref.read(syncQueueProvider),
      reloadEditors: (row) => refreshBeforeAcceptingServer(ref, row),
      log: ref.read(conflictDecisionLogProvider),
    );
    if (mounted) setState(() => _busy = false);
    switch (outcome) {
      case ConflictDiscardOutcome.done:
        say(syncL10n.syncConflictDiscarded);
      case ConflictDiscardOutcome.alreadyHandled:
        say(syncL10n.syncConflictAlreadyHandled);
      case ConflictDiscardOutcome.failed:
        say(syncL10n.syncRepairDeleteFailed);
      case ConflictDiscardOutcome.editorCouldNotReload:
        say(syncL10n.syncConflictCloseEditorFirst);
      case ConflictDiscardOutcome.principalChanged:
        break;
    }
  }

  @override
  Widget build(BuildContext context) => OutlinedButton.icon(
        icon: const Icon(Icons.cloud_download_outlined),
        label: Text(context.syncL10n.syncConflictUseServer),
        onPressed: _busy ? null : _useServer,
      );
}
