import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'desktop_shell_destinations.dart';
import 'desktop_shell_layouts.dart';
import 'responsive_builder.dart';

// Re-export destinations so existing imports of desktop_shell.dart still find
// `appDestinations` and `AppDestination`.
export 'desktop_shell_destinations.dart' show AppDestination, appDestinations;

/// The main application shell.
///
/// - Mobile  (<600 px) : bottom [NavigationBar]
/// - Tablet (600-1024 px) : collapsed [NavigationRail] (icons only)
/// - Desktop (>1024 px) : expanded [NavigationRail] with labels
///
/// Keyboard shortcuts (desktop): Ctrl+1 through Ctrl+5 switch sections.
class AppShell extends StatefulWidget {
  final Widget child;

  const AppShell({super.key, required this.child});

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  void _navigateTo(int index, BuildContext ctx) {
    // No local index state: the route change rebuilds the shell and the
    // highlight is re-derived from the live location (below).
    ctx.go(appDestinations[index].route);
  }

  @override
  Widget build(BuildContext context) {
    final screenSize = context.screenSize;

    // R65: derive the highlighted destination from the LIVE router location, not
    // a local _currentIndex that only updated on a nav tap. A deep-link (push
    // notification) or a context.go from a dashboard quick-link otherwise left
    // the wrong tab highlighted while showing a different screen.
    final location = GoRouterState.of(context).uri.toString();
    final matched = appDestinations.indexWhere(
      (d) => location == d.route || location.startsWith('${d.route}/'),
    );
    final currentIndex = matched >= 0 ? matched : 0;

    // Build keyboard shortcut actions
    final shortcutActions = <Type, Action<Intent>>{
      NavigateIntent: CallbackAction<NavigateIntent>(
        onInvoke: (intent) => _navigateTo(intent.index, context),
      ),
    };

    final shell = switch (screenSize) {
      ScreenSize.mobile => MobileShell(
          currentIndex: currentIndex,
          onDestinationSelected: (i) => _navigateTo(i, context),
          child: widget.child,
        ),
      ScreenSize.tablet => TabletShell(
          currentIndex: currentIndex,
          onDestinationSelected: (i) => _navigateTo(i, context),
          child: widget.child,
        ),
      ScreenSize.desktop => DesktopShell(
          currentIndex: currentIndex,
          onDestinationSelected: (i) => _navigateTo(i, context),
          child: widget.child,
        ),
    };

    return Shortcuts(
      shortcuts: shellShortcutMap,
      child: Actions(
        actions: shortcutActions,
        child: Focus(
          autofocus: true,
          child: shell,
        ),
      ),
    );
  }
}
