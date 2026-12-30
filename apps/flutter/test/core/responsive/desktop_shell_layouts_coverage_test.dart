// test/core/responsive/desktop_shell_layouts_coverage_test.dart
//
// Coverage-focused widget tests for the responsive shell layout widgets in
// lib/core/responsive/desktop_shell_layouts.dart.
//
// The sibling desktop_shell_test.dart drives the layouts indirectly through
// AppShell + MediaQuery, but explicitly leaves the DesktopShell branch and the
// MobileShell/TabletShell `onDestinationSelected` callbacks untested (it notes
// overflow constraints in the limited test viewport). This file renders each
// layout widget directly with a generous surface size so the desktop branch,
// the sidebar sub-widgets, and the tap callbacks all execute.
//
// These widgets are pure StatelessWidgets with no provider/API dependencies,
// so no ProviderScope/fake API is required.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/responsive/desktop_shell_layouts.dart';
import 'package:brightpath/core/responsive/desktop_shell_destinations.dart';

/// Wraps [child] in a MaterialApp so Material/Theme/Directionality ancestors
/// exist.
///
/// [textScale] shrinks rendered text. The widget test font ("Ahem"-style) draws
/// every glyph as a fixed box that is much wider than a real font, so the
/// hard-coded 200px desktop sidebar overflows with the title/labels at 1.0x.
/// A sub-1.0 scale lets the real, shipping layout render headlessly without a
/// font-metric-only RenderFlex overflow, while keeping every finder valid
/// (find.text matches regardless of scale).
Widget _wrap(Widget child, {double textScale = 1.0}) => MaterialApp(
      home: MediaQuery(
        data: MediaQueryData(textScaler: TextScaler.linear(textScale)),
        child: child,
      ),
    );

void main() {
  // A roomy surface so DesktopShell's 200px sidebar + content row and the
  // tablet rail don't overflow the default 800x600 test window.
  setUp(() {});

  group('MobileShell', () {
    testWidgets('renders a NavigationBar with all destinations and child',
        (tester) async {
      var selected = -1;
      await tester.pumpWidget(_wrap(
        MobileShell(
          currentIndex: 0,
          onDestinationSelected: (i) => selected = i,
          child: const Text('mobile-content'),
        ),
      ),);
      await tester.pump();

      expect(find.byType(NavigationBar), findsOneWidget);
      expect(find.text('mobile-content'), findsOneWidget);
      expect(
        find.byType(NavigationDestination),
        findsNWidgets(appDestinations.length),
      );

      // Tap a destination to exercise the onDestinationSelected callback.
      await tester.tap(find.text('Grades'));
      await tester.pump();
      expect(selected, 2);
    });
  });

  group('TabletShell', () {
    testWidgets('renders a NavigationRail, divider, and child; fires callback',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(900, 1000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      var selected = -1;
      await tester.pumpWidget(_wrap(
        TabletShell(
          currentIndex: 1,
          onDestinationSelected: (i) => selected = i,
          child: const Text('tablet-content'),
        ),
        textScale: 0.6,
      ),);
      await tester.pump();

      expect(find.byType(NavigationRail), findsOneWidget);
      expect(find.byType(VerticalDivider), findsOneWidget);
      expect(find.text('tablet-content'), findsOneWidget);

      // NavigationRailDestination is a config object, not a widget in the tree,
      // so it is never findable. The rail renders one NavigationIndicator per
      // destination (Material 3 default useIndicator), so count those instead.
      expect(
        find.byType(NavigationIndicator),
        findsNWidgets(appDestinations.length),
      );

      // The selected index controls which label shows (labelType.selected),
      // but the Home rail destination icon is always present.
      await tester.tap(find.byIcon(Icons.home_outlined).first);
      await tester.pump();
      expect(selected, 0);
    });
  });

  group('DesktopShell', () {
    testWidgets(
        'renders extended sidebar (header, rail, hint), divider, and child',
        (tester) async {
      // Large surface so the 200px sidebar + content + extended rail labels
      // lay out without overflow.
      await tester.binding.setSurfaceSize(const Size(1280, 1000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      var selected = -1;
      await tester.pumpWidget(_wrap(
        DesktopShell(
          currentIndex: 0,
          onDestinationSelected: (i) => selected = i,
          child: const Text('desktop-content'),
        ),
        // The 200px sidebar header ("BrightPath" + icon) and extended rail
        // labels overflow with the wide fixed-box test font at 1.0x; shrink to
        // render the real layout headlessly without a font-metric overflow.
        textScale: 0.6,
      ),);
      await tester.pump();

      // Sidebar header brand.
      expect(find.byType(SidebarHeader), findsOneWidget);
      expect(find.text('BrightPath'), findsOneWidget);
      expect(find.byIcon(Icons.school), findsOneWidget);

      // Keyboard shortcuts hint.
      expect(find.byType(ShortcutsHint), findsOneWidget);
      expect(find.text('Ctrl+1–5 to navigate'), findsOneWidget);

      // Extended rail shows every destination label.
      expect(find.byType(NavigationRail), findsOneWidget);
      for (final d in appDestinations) {
        expect(find.text(d.label), findsWidgets);
      }

      // Divider + main content.
      expect(find.byType(VerticalDivider), findsOneWidget);
      expect(find.text('desktop-content'), findsOneWidget);

      // Tap a labeled rail destination to fire the callback.
      await tester.tap(find.text('Messages').first);
      await tester.pump();
      expect(selected, 3);
    });
  });

  group('SidebarHeader (standalone)', () {
    testWidgets('renders school icon and BrightPath title', (tester) async {
      late ThemeData theme;
      await tester.pumpWidget(_wrap(
        Builder(builder: (ctx) {
          theme = Theme.of(ctx);
          return SidebarHeader(theme: theme);
        },),
      ),);
      await tester.pump();

      expect(find.byIcon(Icons.school), findsOneWidget);
      expect(find.text('BrightPath'), findsOneWidget);
    });
  });

  group('ShortcutsHint (standalone)', () {
    testWidgets('renders the navigation hint text', (tester) async {
      await tester.pumpWidget(_wrap(
        Builder(builder: (ctx) => ShortcutsHint(theme: Theme.of(ctx))),
      ),);
      await tester.pump();

      expect(find.text('Ctrl+1–5 to navigate'), findsOneWidget);
    });
  });
}
