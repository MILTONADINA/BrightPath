import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../l10n/app_localizations_generated/l10n/app_localizations.dart';
import '../../../l10n/l10n_context.dart';
import '../../sync_repair/sync_repair_policy.dart';
import '../data/sync_conflict_api.dart';
import '../data/sync_conflict_models.dart';
import '../data/sync_conflict_resolver.dart';
import '../widgets/sync_conflict_versions.dart';

/// Conflict review (FR-021, US-57.5): both the authored and the server version
/// with an explicit conflict, resolved only through the versioned resolution
/// route under the resolver's current authority. A resolution never publishes
/// a grade; a queued draft stays a draft.
class SyncConflictScreen extends ConsumerStatefulWidget {
  const SyncConflictScreen({super.key, required this.conflictId});

  final String conflictId;

  @override
  ConsumerState<SyncConflictScreen> createState() => _SyncConflictScreenState();
}

class _SyncConflictScreenState extends ConsumerState<SyncConflictScreen> {
  late final SyncConflictResolver _resolver = SyncConflictResolver(
    ref.read(syncConflictApiProvider),
    ref.read(syncRepairPolicyProvider),
  );
  bool _busy = false;

  Future<void> _resolve(
      SyncConflictView view, SyncConflictAction action,) async {
    final l10n = context.l10n;
    final confirmed = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: Text(l10n.syncConflictConfirmTitle),
            content: Semantics(
              liveRegion: true,
              child: Text(
                '${l10n.syncConflictConfirmBody(view.nextResolutionVersion)}'
                '\n\n${l10n.syncConflictNoGradePublish}',
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogContext, false),
                child: Text(l10n.syncRepairCancel),
              ),
              FilledButton(
                onPressed: () => Navigator.pop(dialogContext, true),
                child: Text(_actionLabel(l10n, action)),
              ),
            ],
          ),
        ) ??
        false;
    if (!confirmed || !mounted) return;
    setState(() => _busy = true);
    final outcome = await _resolver.resolve(view, action);
    if (!mounted) return;
    setState(() => _busy = false);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(_outcomeText(l10n, outcome))),
    );
    if (outcome != SyncConflictResolveOutcome.notRecorded &&
        outcome != SyncConflictResolveOutcome.notPermitted) {
      ref.invalidate(syncConflictProvider(widget.conflictId));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final conflictAsync = ref.watch(syncConflictProvider(widget.conflictId));
    final policy = ref.watch(syncRepairPolicyProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l10n.syncConflictTitle)),
      body: conflictAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (_, __) => _Message(text: l10n.syncConflictNotRecorded),
        data: (view) => view == null
            ? _Message(text: l10n.syncConflictNotFound)
            : ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Semantics(
                    liveRegion: true,
                    child: Chip(
                      avatar: const Icon(Icons.call_split, size: 18),
                      label: Text(
                        view.isOpen
                            ? l10n.syncConflictStateOpen
                            : l10n.syncConflictStateResolved,
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(l10n.syncConflictExplicit),
                  const SizedBox(height: 4),
                  Text(
                    l10n.syncConflictNoGradePublish,
                    key: const ValueKey('conflict-no-grade-publish'),
                  ),
                  const SizedBox(height: 16),
                  SyncConflictVersions(view: view),
                  const SizedBox(height: 16),
                  SyncConflictHistory(view: view),
                  if (view.isOpen && !policy.resolveConflicts)
                    Text(l10n.syncActionNotEnabled),
                  if (view.isOpen && policy.resolveConflicts) ...[
                    const SizedBox(height: 8),
                    for (final action in SyncConflictAction.values)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: OutlinedButton(
                          key: ValueKey('conflict-action-${action.wire}'),
                          onPressed:
                              _busy ? null : () => _resolve(view, action),
                          child: Text(_actionLabel(l10n, action)),
                        ),
                      ),
                  ],
                ],
              ),
      ),
    );
  }
}

String _actionLabel(AppLocalizations l10n, SyncConflictAction action) =>
    switch (action) {
      SyncConflictAction.keepServer => l10n.syncConflictKeepServer,
      SyncConflictAction.applyAuthored => l10n.syncConflictApplyAuthored,
    };

String _outcomeText(AppLocalizations l10n, SyncConflictResolveOutcome o) =>
    switch (o) {
      SyncConflictResolveOutcome.resolved => l10n.syncConflictResolved,
      SyncConflictResolveOutcome.stale => l10n.syncConflictStale,
      SyncConflictResolveOutcome.forbidden => l10n.syncConflictForbidden,
      SyncConflictResolveOutcome.notFound => l10n.syncConflictNotFound,
      SyncConflictResolveOutcome.notRecorded => l10n.syncConflictNotRecorded,
      SyncConflictResolveOutcome.notPermitted => l10n.syncActionNotEnabled,
    };

class _Message extends StatelessWidget {
  const _Message({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(text, textAlign: TextAlign.center),
        ),
      );
}
