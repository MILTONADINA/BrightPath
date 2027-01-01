import 'package:material_ui/material_ui.dart';

import '../../core/offline/intent/intent_record.dart';
import '../../core/offline/sync_attention_state.dart';
import '../../core/offline/unified_attention/unified_offline_counts.dart';
import '../offline/presentation/screens/offline_section_entries.dart';
import '../offline/presentation/widgets/offline_work_notices.dart';
import 'offline_attention_states.dart';
import 'saved_work_tile.dart';

/// The list body of "Needs attention": the queue's cards, then every item of
/// the unified projection that has no card, so nothing the Offline section
/// counts is hidden here (feature 57 FR-024, FR-025). "Nothing needs
/// attention" is said only when every store was read and none holds work.
class OfflineAttentionList extends StatelessWidget {
  const OfflineAttentionList({
    super.key,
    required this.cards,
    required this.saved,
    required this.card,
    required this.onRetry,
    this.apart,
  });

  /// Rows that are no school's work, listed after the rest.
  final Widget? apart;

  /// The attention items of the device queue.
  final List<SyncAttentionItem> cards;
  final OfflineWorkView saved;
  final Widget Function(SyncAttentionItem item) card;
  final VoidCallback onRetry;

  /// Saved items without a card, those needing a person first.
  List<OfflineWorkRow> get _others {
    final carded = {for (final item in cards) item.operationId};
    final counts = saved.counts;
    final items = [
      if (counts is UnifiedOfflineCounts)
        for (final item in counts.items)
          if (!carded.contains(item.intentId)) item,
    ];
    return [
      ...items.where((item) => item.state != OfflineWorkState.waiting),
      ...items.where((item) => item.state == OfflineWorkState.waiting),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final others = _others;
    final unread = saved.read == OfflineWorkRead.incomplete;
    final counts = saved.counts;
    final stopped = counts is UnifiedOfflineCounts
        ? counts.stoppedIntents
        : const <String, IntentState>{};
    if (cards.isEmpty && others.isEmpty && !unread && apart == null) {
      return saved.read == OfflineWorkRead.checking
          ? const AttentionLoadingView()
          : const AttentionEmptyView();
    }
    final rows = <Widget>[
      if (unread) OfflineWorkUnavailableNotice(onRetry: onRetry),
      for (final item in cards) card(item),
      for (final item in others)
        SavedWorkTile(item: item, stopped: stopped[item.intentId]),
      if (apart != null) apart!,
    ];
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: rows.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (context, index) => rows[index],
    );
  }
}
