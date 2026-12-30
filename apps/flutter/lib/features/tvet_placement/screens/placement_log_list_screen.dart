import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../application/placement_log_custody.dart';
import '../domain/placement_log_draft.dart';
import '../domain/placement_log_state.dart';
import '../providers/placement_log_providers.dart';
import '../widgets/placement_log_notices.dart';
import '../widgets/placement_log_state_chip.dart';
import 'placement_log_entry_form_screen.dart';

/// Learner's locally held placement log entries for one placement
/// (FR-014 / US-92.7). Shows only this owner's rows on this phone, newest
/// first, at most 100; server-side history and attestations are portal-only.
class PlacementLogListScreen extends ConsumerWidget {
  const PlacementLogListScreen({super.key, required this.placementId});

  final String placementId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final enabled = ref.watch(placementLogEnabledProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Placement log')),
      body: enabled
          ? _Body(placementId: placementId)
          : const Center(child: PlacementLogDisabledNotice()),
      floatingActionButton: enabled
          ? FloatingActionButton.extended(
              onPressed: () => _openForm(context, ref),
              icon: const Icon(Icons.add),
              label: const Text('New entry'),
              tooltip: 'Add a placement log entry',
            )
          : null,
    );
  }

  Future<void> _openForm(BuildContext context, WidgetRef ref) async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (_) => PlacementLogEntryFormScreen(placementId: placementId),
      ),
    );
    ref.invalidate(placementLogEntriesProvider(placementId));
    ref.invalidate(placementLogUnsyncedCountProvider);
  }
}

class _Body extends ConsumerWidget {
  const _Body({required this.placementId});

  final String placementId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final entries = ref.watch(placementLogEntriesProvider(placementId));
    final unsynced = ref.watch(placementLogUnsyncedCountProvider).value;
    return Column(
      children: [
        PlacementLogClaimBanner(unsynced: unsynced),
        Expanded(
          child: entries.when(
            loading: () => const _Skeleton(),
            error: (_, __) => _Error(
              onRetry: () =>
                  ref.invalidate(placementLogEntriesProvider(placementId)),
            ),
            data: (rows) => rows.isEmpty
                ? const _Empty()
                : ListView.separated(
                    padding: const EdgeInsets.only(bottom: 96),
                    itemCount: rows.length,
                    separatorBuilder: (_, __) => const Divider(height: 1),
                    itemBuilder: (_, i) =>
                        _EntryTile(draft: rows[i], placementId: placementId),
                  ),
          ),
        ),
      ],
    );
  }
}

class _EntryTile extends ConsumerWidget {
  const _EntryTile({required this.draft, required this.placementId});

  final PlacementLogDraft draft;
  final String placementId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = draft.content;
    return ListTile(
      minVerticalPadding: 12,
      title: Text(c.entryDate),
      subtitle: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(c.activities, maxLines: 2, overflow: TextOverflow.ellipsis),
          const SizedBox(height: 4),
          PlacementLogStateChip(state: draft.state),
        ],
      ),
      trailing: draft.state == PlacementLogState.locallySaved
          ? TextButton(
              onPressed: () => _markReady(ref),
              child: const Text('Send when online'),
            )
          : null,
    );
  }

  Future<void> _markReady(WidgetRef ref) async {
    final owner = ref.read(placementLogOwnerProvider);
    if (owner == null) return;
    await ref.read(placementLogServiceProvider).markReadyToSend(owner, draft);
    ref.invalidate(placementLogEntriesProvider(placementId));
  }
}

class _Skeleton extends StatelessWidget {
  const _Skeleton();

  @override
  Widget build(BuildContext context) {
    final color = Theme.of(context).colorScheme.surfaceContainerHighest;
    return Semantics(
      label: 'Loading entries',
      child: ListView(
        children: List.generate(
          4,
          (_) => Container(
            height: 64,
            margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            color: color,
          ),
        ),
      ),
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty();

  @override
  Widget build(BuildContext context) => const Padding(
    padding: EdgeInsets.all(16),
    child: Center(
      child: Text(
        'No entries on this phone yet.\n$placementLogOtherDeviceNotice',
        textAlign: TextAlign.center,
      ),
    ),
  );
}

class _Error extends StatelessWidget {
  const _Error({required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Center(
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Text('Could not read entries on this phone.'),
        const SizedBox(height: 8),
        FilledButton(onPressed: onRetry, child: const Text('Try again')),
      ],
    ),
  );
}
