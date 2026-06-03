import 'package:flutter/material.dart';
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
  int _currentIndex = 0;

  void _navigateTo(int index, BuildContext ctx) {
    setState(() => _currentIndex = index);
    ctx.go(appDestinations[index].route);
  }

  @override
  Widget build(BuildContext context) {
    final screenSize = context.screenSize;

    // Build keyboard shortcut actions
    final shortcutActions = <Type, Action<Intent>>{
      NavigateIntent: CallbackAction<NavigateIntent>(
        onInvoke: (intent) => _navigateTo(intent.index, context),
      ),
    };

    final shell = switch (screenSize) {
      ScreenSize.mobile => MobileShell(
          currentIndex: _currentIndex,
          onDestinationSelected: (i) => _navigateTo(i, context),
          child: widget.child,
        ),
      ScreenSize.tablet => TabletShell(
          currentIndex: _currentIndex,
          onDestinationSelected: (i) => _navigateTo(i, context),
          child: widget.child,
        ),
      ScreenSize.desktop => DesktopShell(
          currentIndex: _currentIndex,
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
