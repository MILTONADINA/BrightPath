import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/auth/auth_service.dart';
import '../../core/offline/sync_operation.dart';
import '../../core/offline/sync_service.dart' show syncQueueProvider;
import '../../l10n/l10n_context.dart';
import '../../l10n/sync/sync_l10n.dart';
import '../../shared/widgets/sync_accept_server_refresh.dart';
import '../../shared/widgets/sync_conflict_row.dart';
import '../sync_repair/data/sync_conflict_decisions.dart';
import '../sync_repair/data/sync_conflict_discard.dart';
import '../sync_repair/widgets/sync_conflict_discard_warning.dart';
import '../sync_repair/widgets/sync_repair_reset_warning.dart';
import 'unmatched_work_discard.dart';

/// One school-less row: it can be copied, or deleted after a warning.
class UnmatchedWorkTile extends ConsumerStatefulWidget {
  const UnmatchedWorkTile({super.key, required this.operation});

  final SyncOperation operation;

  @override
  ConsumerState<UnmatchedWorkTile> createState() => _UnmatchedWorkTileState();
}

class _UnmatchedWorkTileState extends ConsumerState<UnmatchedWorkTile> {
  bool _busy = false;

  Future<void> _copy() async {
    final messenger = ScaffoldMessenger.of(context);
    final done = context.l10n.syncRepairExportDone;
    await Clipboard.setData(
      ClipboardData(text: buildConflictCopyText(widget.operation)),
    );
    messenger.showSnackBar(SnackBar(content: Text(done)));
  }

  Future<void> _delete() async {
    // This tile leaves the list when its row is removed.
    final messenger = ScaffoldMessenger.of(context);
    final container = ProviderScope.containerOf(context, listen: false);
    final syncL10n = context.syncL10n;
    UnmatchedOwner? currentOwner() {
      final auth = container.read(authProvider);
      final userId = auth.user?.id;
      final tenantId = auth.tenantId;
      if (userId == null || tenantId == null) return null;
      return (userId: userId, tenantId: tenantId);
    }

    final owner = currentOwner();
    if (owner == null) return;
    final change = describeConflictedChange(widget.operation);
    final choice = await showSyncConflictDiscardWarning(
      context,
      change: change,
      title: syncL10n.syncUnmatchedDeleteTitle,
      warning: syncL10n.syncUnmatchedDeleteWarning(change),
    );
    if (!mounted || choice == null) return;
    if (choice == SyncRepairResetChoice.export) return _copy();
    setState(() => _busy = true);
    final outcome = await discardUnmatchedChange(
      warned: widget.operation,
      owner: owner,
      currentOwner: currentOwner,
      queue: ref.read(syncQueueProvider),
      reloadEditors: (row) => refreshBeforeAcceptingServer(ref, row),
      log: ref.read(conflictDecisionLogProvider),
    );
    if (mounted) setState(() => _busy = false);
    final message = switch (outcome) {
      ConflictDiscardOutcome.done => syncL10n.syncUnmatchedDeleted,
      ConflictDiscardOutcome.alreadyHandled =>
        syncL10n.syncConflictAlreadyHandled,
      ConflictDiscardOutcome.failed => syncL10n.syncRepairDeleteFailed,
      ConflictDiscardOutcome.editorCouldNotReload =>
        syncL10n.syncConflictCloseEditorFirst,
      ConflictDiscardOutcome.principalChanged => null,
    };
    if (message != null) {
      messenger.showSnackBar(SnackBar(content: Text(message)));
    }
  }

  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(describeConflictedChange(widget.operation)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: [
                  OutlinedButton(
                    key: ValueKey('unmatched-copy-${widget.operation.id}'),
                    onPressed: _copy,
                    child: Text(context.l10n.syncRepairExport),
                  ),
                  TextButton(
                    key: ValueKey('unmatched-delete-${widget.operation.id}'),
                    onPressed: _busy ? null : _delete,
                    child: Text(context.l10n.syncRepairResetConfirm),
                  ),
                ],
              ),
            ],
          ),
        ),
      );
}
