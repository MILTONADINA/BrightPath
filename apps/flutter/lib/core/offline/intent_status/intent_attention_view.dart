import 'package:material_ui/material_ui.dart';

import '../../database/app_database.dart' show OfflineIntent;
import '../intent/intent_record.dart';
import 'intent_status_copy.dart';
import 'intent_status_record.dart';

/// Status key shown for a typed intent that needs a person (ADR-012 section
/// 6, feature 57 FR-013/FR-024). A server rejection after a scope change is
/// "held, access changed", never hidden; a conflict asks for review; an
/// unknown outcome warns against repeating. Null for work that needs no one.
IntentStatusKey? attentionStatusKey(IntentState state) => switch (state) {
      IntentState.conflicted => IntentStatusKey.conflicted,
      IntentState.unauthorized ||
      IntentState.changedAuthority =>
        IntentStatusKey.quarantined,
      IntentState.rejected ||
      IntentState.unsupportedVersion =>
        IntentStatusKey.failed,
      IntentState.indeterminate => IntentStatusKey.indeterminate,
      IntentState.queued ||
      IntentState.sending ||
      IntentState.pending ||
      IntentState.committed =>
        null,
    };

/// Renders the typed-intent attention list (`IntentStore.watchAttention`) so
/// a rejected synced intent is visible with its loss boundary. Text plus icon,
/// never colour alone; no record data is shown.
///
/// It carries its own [Material] surface and bounded height because the host
/// ([SyncStatusBanner]) sits above the Navigator, where nothing else provides
/// a Material ancestor for [ListTile].
class IntentAttentionView extends StatelessWidget {
  final Stream<List<OfflineIntent>> attention;

  const IntentAttentionView({super.key, required this.attention});

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<List<OfflineIntent>>(
      stream: attention,
      builder: (context, snapshot) {
        final keys = (snapshot.data ?? const <OfflineIntent>[])
            .map((row) => attentionStatusKey(IntentState.fromName(row.state)))
            .whereType<IntentStatusKey>()
            .toList();
        if (keys.isEmpty) return const SizedBox.shrink();
        return Material(
          color: Theme.of(context).colorScheme.surfaceContainerHigh,
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.sizeOf(context).height * 0.35,
            ),
            child: ListView(
              shrinkWrap: true,
              children: [
                for (final key in keys)
                  ListTile(
                    leading: Icon(_iconFor(key)),
                    title: Text(statusText(key)),
                    subtitle: Text(boundaryText(key)),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}

IconData _iconFor(IntentStatusKey key) => switch (key) {
      IntentStatusKey.conflicted => Icons.call_split,
      IntentStatusKey.quarantined => Icons.lock_outline,
      IntentStatusKey.indeterminate => Icons.help_outline,
      _ => Icons.error_outline,
    };
