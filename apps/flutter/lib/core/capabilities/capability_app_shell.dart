import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../responsive/desktop_shell_destinations.dart';
import '../responsive/responsive_builder.dart';
import 'capability_admission.dart';
import 'capability_copy.dart';
import 'capability_destination_rules.dart';
import 'capability_projection.dart';
import 'capability_providers.dart';

/// Shell whose navigation is a projection of `GET /me/capabilities`
/// (feature 41 FR-009, FR-010). Destinations whose operation is not admitted
/// are absent (not disabled, not hidden-but-focusable). Role labels never add
/// one. Material requires two or more destinations for a bar or rail, so with
/// fewer the shell shows none and explains why in text.
class CapabilityAppShell extends ConsumerWidget {
  final Widget child;
  final List<AppDestination> destinations;

  const CapabilityAppShell({
    super.key,
    required this.child,
    this.destinations = appDestinations,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final snapshot = watchCapabilitySnapshot(ref);
    // The same rule source the router and the `/home` gate admit with, so a
    // bound rule can never make deep-link admission and navigation disagree.
    final admitted = admittedDestinations<AppDestination>(
      destinations,
      snapshot.projection,
      snapshot.context,
      routeOf: (d) => d.route,
      rules: ref.watch(nativeCapabilityRulesProvider),
    );
    final notice = capabilityNoticeText(
      snapshot.projection.usability(snapshot.context),
    );
    final location = GoRouterState.of(context).uri.path;
    final matched = admitted.indexWhere(
      (d) => location == d.route || location.startsWith('${d.route}/'),
    );
    final index = matched >= 0 ? matched : 0;
    final showNav = admitted.length >= 2;
    void go(int i) => context.go(admitted[i].route);

    final body = Column(
      children: [
        if (notice != null) CapabilityNotice(text: notice),
        Expanded(child: child),
      ],
    );

    if (context.screenSize == ScreenSize.mobile) {
      return Scaffold(
        body: body,
        bottomNavigationBar: showNav
            ? NavigationBar(
                selectedIndex: index,
                onDestinationSelected: go,
                destinations: [
                  for (final d in admitted)
                    NavigationDestination(
                      icon: Icon(d.icon),
                      selectedIcon: Icon(d.selectedIcon),
                      label: d.label,
                    ),
                ],
              )
            : null,
      );
    }
    final extended = context.screenSize == ScreenSize.desktop;
    return Scaffold(
      body: Row(
        children: [
          if (showNav) ...[
            NavigationRail(
              selectedIndex: index,
              onDestinationSelected: go,
              extended: extended,
              labelType: extended
                  ? NavigationRailLabelType.none
                  : NavigationRailLabelType.all,
              destinations: [
                for (final d in admitted)
                  NavigationRailDestination(
                    icon: Icon(d.icon),
                    selectedIcon: Icon(d.selectedIcon),
                    label: Text(d.label),
                  ),
              ],
            ),
            const VerticalDivider(width: 1, thickness: 1),
          ],
          Expanded(child: body),
        ],
      ),
    );
  }
}

/// Text notice for a projection that cannot admit anything. Announced once
/// as a live region; the icon is decorative and colour carries no meaning.
class CapabilityNotice extends StatelessWidget {
  final String text;

  const CapabilityNotice({super.key, required this.text});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Material(
      color: theme.colorScheme.surfaceContainerHighest,
      child: SafeArea(
        bottom: false,
        child: Semantics(
          container: true,
          liveRegion: true,
          label: text,
          excludeSemantics: true,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            child: Row(
              children: [
                Icon(
                  Icons.info_outline,
                  size: 20,
                  color: theme.colorScheme.onSurfaceVariant,
                ),
                const SizedBox(width: 12),
                Expanded(child: Text(text, style: theme.textTheme.bodyMedium)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Exposed for tests: the destinations the shell would render.
List<AppDestination> capabilityShellDestinations(
  CapabilityProjection projection,
  CapabilityContext context, {
  List<AppDestination> destinations = appDestinations,
}) =>
    admittedDestinations<AppDestination>(
      destinations,
      projection,
      context,
      routeOf: (d) => d.route,
    );
