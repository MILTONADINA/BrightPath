import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/offline/unified_attention/unified_offline_counts.dart';
import '../../../../l10n/l10n_context.dart';
import '../../../offline_attention/offline_attention_routes_paths.dart'
    show offlineAttentionPath;
import '../offline_work_labels.dart';

/// A store could not be read: the counts may be short, and the user can ask
/// again. Text and icon carry the state, not colour alone.
class OfflineWorkUnavailableNotice extends StatelessWidget {
  const OfflineWorkUnavailableNotice({super.key, required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return _WorkNotice(
      key: const Key('offline-work-unavailable'),
      icon: Icons.help_outline,
      title: l10n.offlineWorkUnavailableTitle,
      lines: [l10n.offlineWorkUnavailableBody],
      actionKey: const Key('offline-work-retry'),
      actionLabel: l10n.tryAgain,
      onAction: onRetry,
    );
  }
}

/// Saved work of operations this release does not list. It is named here so it
/// is never silently dropped, and opens "Needs attention".
class OfflineOtherWorkSummary extends StatelessWidget {
  const OfflineOtherWorkSummary({super.key, required this.work});

  final Map<OfflineWorkState, int> work;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return _WorkNotice(
      key: const Key('offline-other-work'),
      icon: Icons.error_outline,
      title: l10n.offlineStatusNeedsAttention,
      lines: [
        l10n.offlineOtherWorkBody(work.values.fold(0, (sum, n) => sum + n)),
        for (final state in OfflineWorkState.values)
          if (work[state] case final count?)
            offlineWorkStateCount(l10n, state, count),
      ],
      actionKey: const Key('offline-other-work-open'),
      actionLabel: l10n.offlineOtherWorkOpen,
      onAction: () => context.push(offlineAttentionPath),
    );
  }
}

class _WorkNotice extends StatelessWidget {
  const _WorkNotice({
    super.key,
    required this.icon,
    required this.title,
    required this.lines,
    required this.actionKey,
    required this.actionLabel,
    required this.onAction,
  });

  final IconData icon;
  final String title;
  final List<String> lines;
  final Key actionKey;
  final String actionLabel;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      margin: const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 0),
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Semantics(
              container: true,
              liveRegion: true,
              label: [title, ...lines].join('. '),
              excludeSemantics: true,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(icon, color: theme.colorScheme.error),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title, style: theme.textTheme.titleMedium),
                        for (final line in lines)
                          Text(line, style: theme.textTheme.bodyMedium),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: TextButton(
                key: actionKey,
                style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
                onPressed: onAction,
                child: Text(actionLabel),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
