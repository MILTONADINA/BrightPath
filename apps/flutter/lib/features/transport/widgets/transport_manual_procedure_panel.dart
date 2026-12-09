import 'package:material_ui/material_ui.dart';

import '../data/transport_copy.dart';

/// FR-008 / FR-010 / US-38.6: the approved manual procedure, pinned whenever a
/// result cannot be confirmed. It replaces any custody or status claim; it
/// never says what the server would have answered.
class TransportManualProcedurePanel extends StatelessWidget {
  final String detail;

  const TransportManualProcedurePanel({
    super.key,
    this.detail = TransportCopy.headcountPrompt,
  });

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      container: true,
      liveRegion: true,
      label: TransportCopy.manualProcedureTitle,
      child: Card(
        key: const Key('transport-manual-procedure'),
        color: scheme.errorContainer,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.pan_tool_outlined, color: scheme.onErrorContainer),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      TransportCopy.notConfirmedManual,
                      style: Theme.of(context).textTheme.titleMedium
                          ?.copyWith(color: scheme.onErrorContainer),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      detail,
                      style: TextStyle(color: scheme.onErrorContainer),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// App-bar action that keeps the manual procedure one tap away at all times.
class TransportManualProcedureAction extends StatelessWidget {
  const TransportManualProcedureAction({super.key});

  @override
  Widget build(BuildContext context) => IconButton(
    key: const Key('transport-manual-procedure-action'),
    tooltip: TransportCopy.manualProcedureTitle,
    iconSize: 28,
    constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
    icon: const Icon(Icons.menu_book_outlined),
    onPressed: () => showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (_) => const SafeArea(
        child: Padding(
          padding: EdgeInsets.all(16),
          child: TransportManualProcedurePanel(),
        ),
      ),
    ),
  );
}

/// FR-006: the physical headcount prompt, always on the manifest.
class TransportHeadcountBanner extends StatelessWidget {
  final String prompt;
  final String progressText;

  const TransportHeadcountBanner({
    super.key,
    required this.prompt,
    required this.progressText,
  });

  @override
  Widget build(BuildContext context) => MaterialBanner(
    key: const Key('transport-headcount-banner'),
    leading: const Icon(Icons.groups_outlined),
    content: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(prompt.isEmpty ? TransportCopy.headcountPrompt : prompt),
        if (progressText.isNotEmpty) ...[
          const SizedBox(height: 4),
          Text(progressText, key: const Key('transport-progress-text')),
        ],
      ],
    ),
    actions: const [SizedBox.shrink()],
  );
}
