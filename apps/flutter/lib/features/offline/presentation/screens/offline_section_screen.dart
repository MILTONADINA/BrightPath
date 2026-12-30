import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/offline/native_offline_boundary.dart';
import '../../../../l10n/l10n_context.dart';
import '../widgets/offline_work_notices.dart';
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
///
/// Feature 57 FR-024/FR-025: saved work of an unlisted operation is summarised
/// with a link to "Needs attention", and work that could not be read is said
/// to be unchecked, never shown as none.
class OfflineSectionScreen extends ConsumerWidget {
  const OfflineSectionScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final entries = ref.watch(offlineSectionEntriesProvider);
    final view = ref.watch(offlineWorkViewProvider);
    final unlisted = unlistedOfflineWork(
      view.counts,
      ref.watch(nativeOfflineBoundaryProvider),
    );
    final notices = <Widget>[
      if (view.read == OfflineWorkRead.incomplete)
        OfflineWorkUnavailableNotice(
          onRetry: () => ref.invalidate(offlineOperationCountsProvider),
        ),
      if (unlisted.isNotEmpty) OfflineOtherWorkSummary(work: unlisted),
    ];
    final l10n = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l10n.offlineSectionTitle)),
      body: entries.isEmpty && notices.isEmpty
          ? const OfflineSectionEmptyState()
          : ListView(
              key: entries.isEmpty ? null : const Key('offline-section-list'),
              children: [
                ...notices,
                if (entries.isEmpty)
                  const OfflineSectionEmptyState()
                else ...[
                  Padding(
                    padding:
                        const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 8),
                    child: Text(
                      l10n.offlineSectionIntro,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ),
                  for (final entry in entries)
                    OfflineOperationTile(entry: entry),
                ],
              ],
            ),
    );
  }
}
