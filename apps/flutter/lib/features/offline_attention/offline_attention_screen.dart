import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/offline/connectivity_monitor.dart';
import '../../core/offline/sync_attention_state.dart';
import '../../core/offline/sync_operation.dart';
import '../../core/offline/unified_attention/unified_offline_counts.dart';
import '../offline/presentation/screens/offline_section_entries.dart';
import 'attention_copy.dart';
import 'attention_export.dart';
import 'offline_attention_actions.dart';
import 'offline_attention_card.dart';
import 'offline_attention_list.dart';
import 'offline_attention_provider.dart';
import 'offline_attention_routes_paths.dart';
import 'offline_attention_states.dart';
import 'unmatched_work_section.dart';

/// Feature 25 (FR-006, US-25.2) "Needs attention": every retained failed,
/// conflicted and indeterminate intent with its preserved work and one safe
/// typed next action. States: loading, empty, typed error, offline (labelled
/// local) and denied/revoked. No card offers a delete.
class OfflineAttentionScreen extends ConsumerStatefulWidget {
  const OfflineAttentionScreen({super.key});

  @override
  ConsumerState<OfflineAttentionScreen> createState() =>
      _OfflineAttentionScreenState();
}

class _OfflineAttentionScreenState
    extends ConsumerState<OfflineAttentionScreen> {
  final Set<String> _busy = {};

  Future<void> _run(SyncAttentionItem item) async {
    if (_busy.contains(item.operationId)) return;
    setState(() => _busy.add(item.operationId));
    try {
      await OfflineAttentionActions(context, ref).run(item);
    } finally {
      if (mounted) setState(() => _busy.remove(item.operationId));
    }
  }

  @override
  Widget build(BuildContext context) {
    final snapshot = ref.watch(offlineAttentionProvider);
    final saved = ref.watch(offlineWorkViewProvider);
    final interfaceOnline = ref.watch(isOnlineProvider);
    final hasItems = snapshot.value?.isEmpty == false;
    return Scaffold(
      appBar: AppBar(
        title: const Text(attentionTitle),
        actions: [
          if (hasItems)
            IconButton(
              key: const ValueKey('attention-copy-all'),
              tooltip: attentionCopyDetails,
              icon: const Icon(Icons.copy_all_outlined),
              onPressed: () => copyAttentionDetails(context, ref),
            ),
        ],
      ),
      body: SafeArea(
        child: snapshot.when(
          loading: () => const AttentionLoadingView(),
          // An unreadable queue still shows what the other stores hold, and
          // says the list may be short.
          error: (_, __) => _savedItems(saved)
              ? _list(
                  const [],
                  (counts: saved.counts, read: OfflineWorkRead.incomplete),
                )
              : const AttentionErrorView(),
          data: (data) => _body(data, saved, interfaceOnline),
        ),
      ),
    );
  }

  bool _savedItems(OfflineWorkView saved) {
    final counts = saved.counts;
    return counts is UnifiedOfflineCounts && counts.items.isNotEmpty;
  }

  Widget _list(
    List<SyncAttentionItem> items,
    OfflineWorkView saved, [
    List<SyncOperation> unmatched = const [],
  ]) =>
      OfflineAttentionList(
        cards: items,
        saved: saved,
        apart: unmatched.isEmpty ? null : UnmatchedWorkSection(rows: unmatched),
        onRetry: () {
          ref.invalidate(offlineOperationCountsProvider);
          ref.invalidate(offlineAttentionProvider);
        },
        card: (item) => OfflineAttentionCard(
          item: item,
          busy: _busy.contains(item.operationId),
          onAction: () => _run(item),
        ),
      );

  Widget _body(
    OfflineAttentionSnapshot data,
    OfflineWorkView saved,
    bool interfaceOnline,
  ) {
    if (data.access == AttentionAccess.denied) {
      return AttentionDeniedView(
        onSupport: () => context.push(supportPathFor(null)),
      );
    }
    return Column(
      children: [
        AttentionLocalLabel(interfaceOnline: interfaceOnline),
        Expanded(child: _list(data.items, saved, data.unmatched)),
      ],
    );
  }
}
