import 'package:material_ui/material_ui.dart';

/// Screen size breakpoints aligned with BrightPath UX_SPEC.md
/// Mobile  : < 600px  — phone layout with bottom navigation
/// Tablet  : 600–1024px — master-detail layout, NavigationRail
/// Desktop : > 1024px — sidebar + main content + optional detail panel
enum ScreenSize { mobile, tablet, desktop }

class Breakpoints {
  static const double tablet = 600;
  static const double desktop = 1024;
}

extension ScreenSizeContext on BuildContext {
  double get screenWidth => MediaQuery.of(this).size.width;

  ScreenSize get screenSize {
    final w = screenWidth;
    if (w < Breakpoints.tablet) return ScreenSize.mobile;
    if (w < Breakpoints.desktop) return ScreenSize.tablet;
    return ScreenSize.desktop;
  }

  bool get isMobile => screenSize == ScreenSize.mobile;
  bool get isTablet => screenSize == ScreenSize.tablet;
  bool get isDesktop => screenSize == ScreenSize.desktop;

  /// True when the layout should show side navigation instead of bottom nav.
  bool get useSideNav => !isMobile;
}

/// A widget that builds different layouts based on screen width.
///
/// Usage:
/// ```dart
/// ResponsiveBuilder(
///   mobile: (context) => MobileView(),
///   tablet: (context) => TabletView(),
///   desktop: (context) => DesktopView(),
/// )
/// ```
///
/// Omitting [tablet] falls back to [mobile].
/// Omitting [desktop] falls back to [tablet] then [mobile].
class ResponsiveBuilder extends StatelessWidget {
  final WidgetBuilder mobile;
  final WidgetBuilder? tablet;
  final WidgetBuilder? desktop;

  const ResponsiveBuilder({
    super.key,
    required this.mobile,
    this.tablet,
    this.desktop,
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;

        if (width >= Breakpoints.desktop && desktop != null) {
          return desktop!(context);
        }
        if (width >= Breakpoints.tablet && tablet != null) {
          return tablet!(context);
        }
        return mobile(context);
      },
    );
  }
}

/// Convenience widget: two-pane master-detail layout for tablet/desktop.
///
/// On mobile, only [master] is shown (detail navigation is handled by the
/// router pushing a new screen).  On tablet/desktop, [master] and [detail]
/// are shown side by side.
class MasterDetailLayout extends StatelessWidget {
  final Widget master;
  final Widget? detail;

  /// Width fraction for the master panel (0.0–1.0).  Defaults to 0.38.
  final double masterFraction;

  /// Minimum pixel width of the master panel.
  final double masterMinWidth;

  const MasterDetailLayout({
    super.key,
    required this.master,
    this.detail,
    this.masterFraction = 0.38,
    this.masterMinWidth = 280,
  });

  @override
  Widget build(BuildContext context) {
    if (context.isMobile) {
      // On mobile, just show the master list — the router handles detail push.
      return master;
    }

    return Row(
      children: [
        // Master panel
        SizedBox(
          width: (MediaQuery.of(context).size.width * masterFraction)
              .clamp(masterMinWidth, 480),
          child: master,
        ),

        // Divider
        const VerticalDivider(width: 1, thickness: 1),

        // Detail panel
        Expanded(
          child: detail ??
              Center(
                child: Text(
                  'Select an item',
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                ),
              ),
        ),
      ],
    );
  }
}
