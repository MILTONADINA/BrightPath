import 'package:material_ui/material_ui.dart';

import '../../core/offline/conflict_resolution_keep_mine.dart'
    show keepMineRefusal;
import '../../core/offline/sync_queue.dart';
import '../../l10n/sync/sync_l10n.dart';
import 'sync_conflict_row.dart';

enum SyncConflictResolution {
  resolved,
  stale,
  sessionChanged,
  failed,

  /// "Keep mine" sent nothing: the row is still in review.
  stays
}

typedef ResolveSyncConflict = Future<SyncConflictResolution> Function(
  SyncOperation operation,
);

/// Sheet for conflicted offline writes (R7-14). Keep-mine re-applies the local
/// change on top of the server value. Nothing here discards it: the other
/// action opens the conflicts screen.
class SyncConflictSheet extends StatefulWidget {
  const SyncConflictSheet({
    super.key,
    required this.conflicts,
    required this.onKeepMine,
    required this.onReview,
  });

  final List<SyncOperation> conflicts;
  final ResolveSyncConflict onKeepMine;
  final VoidCallback onReview;

  @override
  State<SyncConflictSheet> createState() => _SyncConflictSheetState();
}

class _SyncConflictSheetState extends State<SyncConflictSheet> {
  late final List<SyncOperation> _remaining = [...widget.conflicts]
    ..sort((a, b) {
      final byTime = a.timestamp.compareTo(b.timestamp);
      return byTime != 0 ? byTime : a.id.compareTo(b.id);
    });
  String? _resolvingId;

  /// Shown inside the sheet: a snack bar would sit behind it.
  String? _notice;

  Future<void> _resolve(
    SyncOperation operation,
    ResolveSyncConflict action,
  ) async {
    if (_resolvingId != null) return;
    setState(() {
      _resolvingId = operation.id;
      _notice = null;
    });
    var outcome = SyncConflictResolution.failed;
    try {
      outcome = await action(operation);
    } catch (_) {
      outcome = SyncConflictResolution.failed;
    }
    if (!mounted) return;
    switch (outcome) {
      case SyncConflictResolution.resolved:
        _remaining.removeWhere((op) => op.id == operation.id);
        break;
      case SyncConflictResolution.stale:
        _remaining.removeWhere((op) => op.id == operation.id);
        _showMessage('This change was already updated.');
        break;
      case SyncConflictResolution.sessionChanged:
        _showMessage('Account changed. Reopen sync review.');
        Navigator.of(context).pop();
        return;
      case SyncConflictResolution.failed:
        _showMessage('Could not resolve this change.');
        setState(() => _resolvingId = null);
        return;
      case SyncConflictResolution.stays:
        setState(() {
          _resolvingId = null;
          // Why this row cannot be sent, when the queue knows.
          _notice = keepMineRefusal(operation) ??
              context.syncL10n.syncConflictStaysInReview;
        });
        return;
    }
    if (_remaining.isEmpty) {
      Navigator.of(context).pop();
      return;
    }
    setState(() => _resolvingId = null);
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final count = _remaining.length;
    final label = count == 1 ? 'change' : 'changes';
    return SafeArea(
      child: FractionallySizedBox(
        heightFactor: 0.78,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Icon(Icons.merge_type, color: Colors.amber.shade800),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Sync conflict',
                      style: theme.textTheme.titleMedium
                          ?.copyWith(fontWeight: FontWeight.bold),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Text(
                '$count offline $label could not be saved because the server '
                'has a newer version. Resolve each change separately.',
                style: theme.textTheme.bodyMedium,
              ),
              const SizedBox(height: 12),
              if (_notice != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Semantics(
                    liveRegion: true,
                    child: Text(
                      _notice!,
                      style: theme.textTheme.bodyMedium
                          ?.copyWith(color: theme.colorScheme.error),
                    ),
                  ),
                ),
              Expanded(
                child: ListView.separated(
                  itemCount: _remaining.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    final operation = _remaining[index];
                    return SyncConflictRow(
                      operation: operation,
                      busy: _resolvingId != null,
                      onKeepMine: () => _resolve(operation, widget.onKeepMine),
                      onReview: widget.onReview,
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
