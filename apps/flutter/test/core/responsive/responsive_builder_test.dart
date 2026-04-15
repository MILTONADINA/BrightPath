import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/responsive/responsive_builder.dart';

void main() {
  /// Helper: pump a ResponsiveBuilder at a given screen width.
  Future<void> _pumpAtWidth(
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
      await _pumpAtWidth(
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
      await _pumpAtWidth(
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
      await _pumpAtWidth(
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
      await _pumpAtWidth(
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
      await _pumpAtWidth(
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

  group('ScreenSizeContext extension', () {
    /// Helper that forces a specific MediaQuery width via MediaQuery.fromView override.
    Widget _withWidth(double width, Widget child) {
      return MaterialApp(
        home: MediaQuery(
          data: MediaQueryData(size: Size(width, 800)),
          child: child,
        ),
      );
    }

    testWidgets('isMobile returns true for width < 600', (tester) async {
      late BuildContext capturedCtx;
      await tester.pumpWidget(
        _withWidth(
          400,
          Builder(builder: (ctx) {
            capturedCtx = ctx;
            return const SizedBox.shrink();
          }),
        ),
      );
      expect(capturedCtx.isMobile, isTrue);
      expect(capturedCtx.isTablet, isFalse);
      expect(capturedCtx.isDesktop, isFalse);
    });

    testWidgets('isTablet returns true for width in [600, 1024)', (tester) async {
      late BuildContext capturedCtx;
      await tester.pumpWidget(
        _withWidth(
          800,
          Builder(builder: (ctx) {
            capturedCtx = ctx;
            return const SizedBox.shrink();
          }),
        ),
      );
      expect(capturedCtx.isTablet, isTrue);
      expect(capturedCtx.isMobile, isFalse);
      expect(capturedCtx.isDesktop, isFalse);
    });

    testWidgets('isDesktop returns true for width >= 1024', (tester) async {
      late BuildContext capturedCtx;
      await tester.pumpWidget(
        _withWidth(
          1200,
          Builder(builder: (ctx) {
            capturedCtx = ctx;
            return const SizedBox.shrink();
          }),
        ),
      );
      expect(capturedCtx.isDesktop, isTrue);
    });

    testWidgets('useSideNav is false on mobile', (tester) async {
      late BuildContext capturedCtx;
      await tester.pumpWidget(
        _withWidth(
          375,
          Builder(builder: (ctx) {
            capturedCtx = ctx;
            return const SizedBox.shrink();
          }),
        ),
      );
      expect(capturedCtx.useSideNav, isFalse);
    });

    testWidgets('useSideNav is true on tablet', (tester) async {
      late BuildContext capturedCtx;
      await tester.pumpWidget(
        _withWidth(
          768,
          Builder(builder: (ctx) {
            capturedCtx = ctx;
            return const SizedBox.shrink();
          }),
        ),
      );
      expect(capturedCtx.useSideNav, isTrue);
    });
  });

  group('MasterDetailLayout', () {
    Widget _withMQ(double width, Widget child) {
      return MaterialApp(
        home: MediaQuery(
          data: MediaQueryData(size: Size(width, 800)),
          child: child,
        ),
      );
    }

    testWidgets('shows only master on mobile', (tester) async {
      await tester.pumpWidget(
        _withMQ(
          375,
          const MasterDetailLayout(
            master: Text('Master'),
            detail: Text('Detail'),
          ),
        ),
      );
      expect(find.text('Master'), findsOneWidget);
      expect(find.text('Detail'), findsNothing);
    });

    testWidgets('shows both master and detail on tablet', (tester) async {
      await tester.pumpWidget(
        _withMQ(
          768,
          const MasterDetailLayout(
            master: Text('Master'),
            detail: Text('Detail'),
          ),
        ),
      );
      expect(find.text('Master'), findsOneWidget);
      expect(find.text('Detail'), findsOneWidget);
    });

    testWidgets('shows "Select an item" placeholder when detail is null on tablet',
        (tester) async {
      await tester.pumpWidget(
        _withMQ(
          768,
          const MasterDetailLayout(
            master: Text('Master'),
          ),
        ),
      );
      expect(find.text('Select an item'), findsOneWidget);
    });
  });
}
