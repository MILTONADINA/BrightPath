import 'package:material_ui/material_ui.dart';

// ---------------------------------------------------------------------------
// Default state widgets
// ---------------------------------------------------------------------------

class DefaultLoadingState extends StatelessWidget {
  const DefaultLoadingState({super.key});

  @override
  Widget build(BuildContext context) {
    return const Center(
      child: Padding(
        padding: EdgeInsets.all(32),
        child: CircularProgressIndicator.adaptive(),
      ),
    );
  }
}

class DefaultEmptyState extends StatelessWidget {
  const DefaultEmptyState({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.inbox_outlined,
            size: 48,
            color: theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.4),
          ),
          const SizedBox(height: 12),
          Text(
            'Nothing here yet',
            style: theme.textTheme.bodyMedium?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}

class BottomLoader extends StatelessWidget {
  const BottomLoader({super.key});

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.symmetric(vertical: 16),
      child: Center(child: CircularProgressIndicator.adaptive()),
    );
  }
}

// ---------------------------------------------------------------------------
// KeepAliveItem — opt-in keep-alive for expensive list items
// ---------------------------------------------------------------------------

/// Wrap expensive list items in this widget to prevent them from being
/// destroyed when scrolled just out of view.
///
/// Use sparingly — keeping too many items alive defeats the purpose of a
/// builder list. Good candidates: rows that load avatars or do heavy layout.
class KeepAliveItem extends StatefulWidget {
  final Widget child;
  const KeepAliveItem({super.key, required this.child});

  @override
  State<KeepAliveItem> createState() => _KeepAliveItemState();
}

class _KeepAliveItemState extends State<KeepAliveItem>
    with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  @override
  Widget build(BuildContext context) {
    super.build(context); // Required by AutomaticKeepAliveClientMixin.
    return widget.child;
  }
}
