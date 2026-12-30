import 'package:material_ui/material_ui.dart';
import 'desktop_shell_destinations.dart';

// ── Mobile Shell ────────────────────────────────────────────────────────

class MobileShell extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onDestinationSelected;
  final Widget child;

  const MobileShell({
    super.key,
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
                ),)
            .toList(),
      ),
    );
  }
}

// ── Tablet Shell ─────────────────────────────────────────────────────────

class TabletShell extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onDestinationSelected;
  final Widget child;

  const TabletShell({
    super.key,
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
                    ),)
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

class DesktopShell extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onDestinationSelected;
  final Widget child;

  const DesktopShell({
    super.key,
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
                SidebarHeader(theme: theme),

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
                            ),)
                        .toList(),
                  ),
                ),

                // Keyboard shortcuts hint
                ShortcutsHint(theme: theme),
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

class SidebarHeader extends StatelessWidget {
  final ThemeData theme;

  const SidebarHeader({super.key, required this.theme});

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

class ShortcutsHint extends StatelessWidget {
  final ThemeData theme;

  const ShortcutsHint({super.key, required this.theme});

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
