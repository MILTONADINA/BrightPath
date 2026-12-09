import 'package:material_ui/material_ui.dart';
import '../../../shared/widgets/sync_status_indicator.dart';

/// Shared chrome for every role dashboard: branded app bar with the live
/// offline/sync indicator, a time-of-day greeting, and a scrollable body.
/// Keeps each role home screen focused on its own content instead of repeating
/// the same Scaffold/AppBar boilerplate (and the same greeting logic).
class DashboardScaffold extends StatelessWidget {
  final String title;
  final List<Widget> children;
  final List<Widget> appBarActions;

  const DashboardScaffold({
    super.key,
    required this.title,
    required this.children,
    this.appBarActions = const [],
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        actions: [
          const SyncStatusIndicator(),
          const SizedBox(width: 8),
          ...appBarActions,
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: children,
          ),
        ),
      ),
    );
  }
}

/// Time-of-day greeting ("Good morning" before 12:00, "Good afternoon" before
/// 17:00, otherwise "Good evening"). Pure so it can be unit tested.
String greetingFor(DateTime now) {
  if (now.hour < 12) return 'Good morning';
  if (now.hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/// A titled card section with an optional trailing action, matching the
/// existing dashboard card styling.
class DashboardSection extends StatelessWidget {
  final String title;
  final Widget child;
  final Widget? trailing;

  const DashboardSection({
    super.key,
    required this.title,
    required this.child,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  title,
                  style: theme.textTheme.titleMedium
                      ?.copyWith(fontWeight: FontWeight.w600),
                ),
                if (trailing != null) trailing!,
              ],
            ),
            const SizedBox(height: 12),
            child,
          ],
        ),
      ),
    );
  }
}
