import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/responsive/responsive_builder.dart';

void main() {
  /// Helper: pump a ResponsiveBuilder at a given screen width.
  Future<void> pumpAtWidth(
    WidgetTester tester,
    double width,
    Widget child,
  ) async {
    await tester.binding.setSurfaceSize(Size(width, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(child);
  }

  group('Breakpoints', () {
    test('tablet breakpoint is 600', () {
      expect(Breakpoints.tablet, 600);
    });

    test('desktop breakpoint is 1024', () {
      expect(Breakpoints.desktop, 1024);
    });
  });

  group('ResponsiveBuilder', () {
    testWidgets('renders mobile builder on narrow screen (< 600)',
        (tester) async {
      await pumpAtWidth(
        tester,
        375,
        MaterialApp(
          home: ResponsiveBuilder(
            mobile: (_) => const Text('Mobile'),
            tablet: (_) => const Text('Tablet'),
            desktop: (_) => const Text('Desktop'),
          ),
        ),
      );
      expect(find.text('Mobile'), findsOneWidget);
      expect(find.text('Tablet'), findsNothing);
      expect(find.text('Desktop'), findsNothing);
    });

    testWidgets('renders tablet builder on medium screen (600–1023)',
        (tester) async {
      await pumpAtWidth(
        tester,
        768,
        MaterialApp(
          home: ResponsiveBuilder(
            mobile: (_) => const Text('Mobile'),
            tablet: (_) => const Text('Tablet'),
            desktop: (_) => const Text('Desktop'),
          ),
        ),
      );
      expect(find.text('Tablet'), findsOneWidget);
      expect(find.text('Mobile'), findsNothing);
    });

    testWidgets('renders desktop builder on wide screen (>= 1024)',
        (tester) async {
      await pumpAtWidth(
        tester,
        1280,
        MaterialApp(
          home: ResponsiveBuilder(
            mobile: (_) => const Text('Mobile'),
            tablet: (_) => const Text('Tablet'),
            desktop: (_) => const Text('Desktop'),
          ),
        ),
      );
      expect(find.text('Desktop'), findsOneWidget);
    });

    testWidgets('falls back to mobile when tablet not provided on tablet width',
        (tester) async {
      await pumpAtWidth(
        tester,
        768,
        MaterialApp(
          home: ResponsiveBuilder(
            mobile: (_) => const Text('Mobile'),
          ),
        ),
      );
      expect(find.text('Mobile'), findsOneWidget);
    });

    testWidgets(
        'falls back to tablet when desktop not provided on desktop width',
        (tester) async {
      await pumpAtWidth(
        tester,
        1280,
        MaterialApp(
          home: ResponsiveBuilder(
            mobile: (_) => const Text('Mobile'),
            tablet: (_) => const Text('Tablet'),
          ),
        ),
      );
      expect(find.text('Tablet'), findsOneWidget);
    });
  });
}
