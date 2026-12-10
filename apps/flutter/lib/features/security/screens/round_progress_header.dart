import 'package:material_ui/material_ui.dart';

import '../models/round_view.dart';

/// Header copy for a round. Only server-supplied progress or state is shown.
class RoundProgressCopy {
  static const unavailable =
      'Server progress is unavailable right now. Only the server decides the '
      "round's state.";
  static const loading = 'Loading round progress';

  /// Server-computed state labels. Shown only while the server answered.
  static String state(RoundServerState state) => switch (state) {
    RoundServerState.completed =>
      'Server state: every required checkpoint meets the round rule',
    RoundServerState.flagged =>
      'Server state: flagged - some observations do not meet the round rule',
    RoundServerState.incomplete => 'Server state: incomplete',
  };
}

IconData _iconFor(RoundServerState state) => switch (state) {
  RoundServerState.completed => Icons.verified_outlined,
  RoundServerState.flagged => Icons.flag_outlined,
  RoundServerState.incomplete => Icons.pending_outlined,
};

/// The round's progress line. During an outage the server state is stale, so
/// only the last server count is shown and no state is claimed (FR-008).
class RoundProgressHeader extends StatelessWidget {
  const RoundProgressHeader({
    super.key,
    required this.view,
    required this.loading,
    required this.outage,
    required this.pendingCount,
  });

  final RoundView? view;
  final bool loading;
  final bool outage;
  final int pendingCount;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (loading) {
      return const LinearProgressIndicator(
        semanticsLabel: RoundProgressCopy.loading,
      );
    }
    final current = view;
    if (current == null) {
      return Text(
        RoundProgressCopy.unavailable,
        style: theme.textTheme.bodyMedium,
      );
    }
    return Semantics(
      container: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            outage
                ? 'Last server count: ${current.progress}'
                : current.progress,
            style: theme.textTheme.titleMedium,
          ),
          if (!outage) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                Icon(_iconFor(current.state)),
                const SizedBox(width: 8),
                Expanded(child: Text(RoundProgressCopy.state(current.state))),
              ],
            ),
          ],
          if (pendingCount > 0) ...[
            const SizedBox(height: 4),
            Text(
              '$pendingCount not yet counted by the server',
              style: theme.textTheme.bodySmall,
            ),
          ],
        ],
      ),
    );
  }
}
