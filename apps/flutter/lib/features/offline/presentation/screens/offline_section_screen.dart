import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../l10n/l10n_context.dart';
import 'offline_operation_tile.dart';
import 'offline_section_empty_state.dart';
import 'offline_section_entries.dart';

/// Native Offline section (feature 27 US-27.4, BP-NATIVE-OFFLINE-BOUNDARY-001).
///
/// Lists only the operations the release profile admits, each with its
/// status (ready, queued, needs attention, needs connection). Unadmitted
/// operations are absent; with nothing admitted (V1) it shows the empty
/// state. A settlement entry says it needs a connection and is pending
/// reconciliation; nothing here ever says "saved".
class OfflineSectionScreen extends ConsumerWidget {
  const OfflineSectionScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final entries = ref.watch(offlineSectionEntriesProvider);
    final l10n = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l10n.offlineSectionTitle)),
      body: entries.isEmpty
          ? const OfflineSectionEmptyState()
          : ListView(
              key: const Key('offline-section-list'),
              children: [
                Padding(
                  padding: const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 8),
                  child: Text(
                    l10n.offlineSectionIntro,
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                ),
                for (final entry in entries) OfflineOperationTile(entry: entry),
              ],
            ),
    );
  }
}
