import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'responsive_builder.dart';

/// Navigation destination model shared between bottom nav and side rail.
class AppDestination {
  final String label;
  final IconData icon;
  final IconData selectedIcon;
  final String route;

  const AppDestination({
    required this.label,
    required this.icon,
    required this.selectedIcon,
    required this.route,
  });
}

/// Canonical list of top-level destinations.
const appDestinations = [
  AppDestination(
    label: 'Home',
    icon: Icons.home_outlined,
    selectedIcon: Icons.home,
    route: '/home',
  ),
  AppDestination(
    label: 'Attendance',
    icon: Icons.checklist_outlined,
    selectedIcon: Icons.checklist,
    route: '/attendance',
  ),
  AppDestination(
    label: 'Grades',
    icon: Icons.grade_outlined,
    selectedIcon: Icons.grade,
    route: '/grades',
  ),
  AppDestination(
    label: 'Messages',
    icon: Icons.message_outlined,
    selectedIcon: Icons.message,
    route: '/messages',
  ),
  AppDestination(
    label: 'Timetable',
    icon: Icons.schedule_outlined,
    selectedIcon: Icons.schedule,
    route: '/timetable',
  ),
];

/// Map keyboard shortcuts: Ctrl+1…Ctrl+5 → destinations 0…4
final _shortcutMap = {
  for (int i = 0; i < appDestinations.length; i++)
    LogicalKeySet(LogicalKeyboardKey.control, _digitKey(i + 1)):
        _NavigateIntent(i),
};

LogicalKeyboardKey _digitKey(int n) {
  const keys = [
    LogicalKeyboardKey.digit1,
    LogicalKeyboardKey.digit2,
    LogicalKeyboardKey.digit3,
    LogicalKeyboardKey.digit4,
    LogicalKeyboardKey.digit5,
  ];
  return keys[n - 1];
}

class _NavigateIntent extends Intent {
  final int index;
  const _NavigateIntent(this.index);
}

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
      _NavigateIntent: CallbackAction<_NavigateIntent>(
        onInvoke: (intent) => _navigateTo(intent.index, context),
      ),
    };

    final shell = switch (screenSize) {
      ScreenSize.mobile => _MobileShell(
          currentIndex: _currentIndex,
          onDestinationSelected: (i) => _navigateTo(i, context),
          child: widget.child,
        ),
      ScreenSize.tablet => _TabletShell(
          currentIndex: _currentIndex,
          onDestinationSelected: (i) => _navigateTo(i, context),
          child: widget.child,
        ),
      ScreenSize.desktop => _DesktopShell(
          currentIndex: _currentIndex,
          onDestinationSelected: (i) => _navigateTo(i, context),
          child: widget.child,
        ),
    };

    return Shortcuts(
      shortcuts: _shortcutMap,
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

// ── Mobile Shell ────────────────────────────────────────────────────────

class _MobileShell extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onDestinationSelected;
  final Widget child;

  const _MobileShell({
    required this.currentIndex,
    required this.onDestinationSelected,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: child,
      bottomNavigationBar: NavigationBar(
        selectedIndex: currentIndex,
        onDestinationSelected: onDestinationSelected,
        destinations: appDestinations
            .map((d) => NavigationDestination(
                  icon: Icon(d.icon),
                  selectedIcon: Icon(d.selectedIcon),
                  label: d.label,
                ))
            .toList(),
      ),
    );
  }
}

// ── Tablet Shell ─────────────────────────────────────────────────────────

class _TabletShell extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onDestinationSelected;
  final Widget child;

  const _TabletShell({
    required this.currentIndex,
    required this.onDestinationSelected,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: Row(
        children: [
          NavigationRail(
            extended: false,
            selectedIndex: currentIndex,
            onDestinationSelected: onDestinationSelected,
            labelType: NavigationRailLabelType.selected,
            backgroundColor: theme.colorScheme.surface,
            destinations: appDestinations
                .map((d) => NavigationRailDestination(
                      icon: Icon(d.icon),
                      selectedIcon: Icon(d.selectedIcon),
                      label: Text(d.label),
                    ))
                .toList(),
          ),
          const VerticalDivider(width: 1, thickness: 1),
          Expanded(child: child),
        ],
      ),
    );
  }
}

// ── Desktop Shell ────────────────────────────────────────────────────────

class _DesktopShell extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onDestinationSelected;
  final Widget child;

  const _DesktopShell({
    required this.currentIndex,
    required this.onDestinationSelected,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      body: Row(
        children: [
          // Extended navigation rail with labels
          SizedBox(
            width: 200,
            child: Column(
              children: [
                // App logo / title area
                _SidebarHeader(theme: theme),

                // Navigation destinations
                Expanded(
                  child: NavigationRail(
                    extended: true,
                    minExtendedWidth: 200,
                    selectedIndex: currentIndex,
                    onDestinationSelected: onDestinationSelected,
                    backgroundColor: theme.colorScheme.surface,
                    destinations: appDestinations
                        .map((d) => NavigationRailDestination(
                              icon: Icon(d.icon),
                              selectedIcon: Icon(d.selectedIcon),
                              label: Text(d.label),
                            ))
                        .toList(),
                  ),
                ),

                // Keyboard shortcuts hint
                _ShortcutsHint(theme: theme),
              ],
            ),
          ),

          const VerticalDivider(width: 1, thickness: 1),

          // Main content
          Expanded(child: child),
        ],
      ),
    );
  }
}

// ── Sidebar sub-widgets ──────────────────────────────────────────────────

class _SidebarHeader extends StatelessWidget {
  final ThemeData theme;

  const _SidebarHeader({required this.theme});

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 64,
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Row(
        children: [
          Icon(Icons.school, color: theme.colorScheme.primary, size: 28),
          const SizedBox(width: 12),
          Text(
            'BrightPath',
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.bold,
              color: theme.colorScheme.primary,
            ),
          ),
        ],
      ),
    );
  }
}

class _ShortcutsHint extends StatelessWidget {
  final ThemeData theme;

  const _ShortcutsHint({required this.theme});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(12),
      child: Text(
        'Ctrl+1–5 to navigate',
        style: theme.textTheme.labelSmall?.copyWith(
          color: theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.6),
        ),
        textAlign: TextAlign.center,
      ),
    );
  }
}
