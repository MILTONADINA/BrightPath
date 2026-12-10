import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n_context.dart';
import '../data/sync_conflict_models.dart';

/// Both retained versions, shown verbatim and labelled. Nothing is merged or
/// hidden, and neither version is styled as the winner (FR-021, US-57.5).
class SyncConflictVersions extends StatelessWidget {
  const SyncConflictVersions({super.key, required this.view});

  final SyncConflictView view;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final authored = _VersionPanel(
      key: const ValueKey('conflict-authored-version'),
      title: l10n.syncConflictAuthoredVersion,
      fields: view.authoredVersion,
      emptyText: l10n.syncConflictNoServerVersion,
    );
    final server = _VersionPanel(
      key: const ValueKey('conflict-server-version'),
      title: l10n.syncConflictServerVersion,
      fields: view.serverVersion,
      emptyText: l10n.syncConflictNoServerVersion,
    );
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth >= 560) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: authored),
              const SizedBox(width: 12),
              Expanded(child: server),
            ],
          );
        }
        return Column(
          children: [authored, const SizedBox(height: 12), server],
        );
      },
    );
  }
}

class _VersionPanel extends StatelessWidget {
  const _VersionPanel({
    super.key,
    required this.title,
    required this.fields,
    required this.emptyText,
  });

  final String title;
  final Map<String, Object?>? fields;
  final String emptyText;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final entries = fields?.entries
            .where((e) => !e.key.startsWith('_'))
            .toList(growable: false) ??
        const <MapEntry<String, Object?>>[];
    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Semantics(
              header: true,
              child: Text(title, style: theme.textTheme.titleSmall),
            ),
            const SizedBox(height: 8),
            if (fields == null)
              Text(emptyText, style: theme.textTheme.bodySmall)
            else
              for (final entry in entries)
                Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: Text.rich(
                    TextSpan(
                      children: [
                        TextSpan(
                          text: '${entry.key}: ',
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                        TextSpan(text: '${entry.value ?? '—'}'),
                      ],
                    ),
                  ),
                ),
          ],
        ),
      ),
    );
  }
}

/// Append-only resolution history: every prior decision stays visible.
class SyncConflictHistory extends StatelessWidget {
  const SyncConflictHistory({super.key, required this.view});

  final SyncConflictView view;

  @override
  Widget build(BuildContext context) {
    if (view.resolutions.isEmpty) return const SizedBox.shrink();
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            context.l10n.syncConflictHistory,
            style: theme.textTheme.titleSmall,
          ),
        ),
        for (final entry in view.resolutions)
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: Text('#${entry.resolutionVersion}'),
            title: Text(entry.action),
            subtitle: Text(entry.resolvedAt),
          ),
      ],
    );
  }
}
