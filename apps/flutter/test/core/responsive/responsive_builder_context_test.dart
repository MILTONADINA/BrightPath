import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/responsive/responsive_builder.dart';

void main() {
  /// Helper that forces a specific MediaQuery width via MediaQuery.fromView override.
  Widget withWidth(double width, Widget child) {
    return MaterialApp(
      home: MediaQuery(
        data: MediaQueryData(size: Size(width, 800)),
        child: child,
      ),
    );
  }

  group('ScreenSizeContext extension', () {
    testWidgets('isMobile returns true for width < 600', (tester) async {
      late BuildContext capturedCtx;
      await tester.pumpWidget(
        withWidth(
          400,
          Builder(builder: (ctx) {
            capturedCtx = ctx;
            return const SizedBox.shrink();
          },),
        ),
      );
      expect(capturedCtx.isMobile, isTrue);
      expect(capturedCtx.isTablet, isFalse);
      expect(capturedCtx.isDesktop, isFalse);
    });

    testWidgets('isTablet returns true for width in [600, 1024)', (tester) async {
      late BuildContext capturedCtx;
      await tester.pumpWidget(
        withWidth(
          800,
          Builder(builder: (ctx) {
            capturedCtx = ctx;
            return const SizedBox.shrink();
          },),
        ),
      );
      expect(capturedCtx.isTablet, isTrue);
      expect(capturedCtx.isMobile, isFalse);
      expect(capturedCtx.isDesktop, isFalse);
    });

    testWidgets('isDesktop returns true for width >= 1024', (tester) async {
      late BuildContext capturedCtx;
      await tester.pumpWidget(
        withWidth(
          1200,
          Builder(builder: (ctx) {
            capturedCtx = ctx;
            return const SizedBox.shrink();
          },),
        ),
      );
      expect(capturedCtx.isDesktop, isTrue);
    });

    testWidgets('useSideNav is false on mobile', (tester) async {
      late BuildContext capturedCtx;
      await tester.pumpWidget(
        withWidth(
          375,
          Builder(builder: (ctx) {
            capturedCtx = ctx;
            return const SizedBox.shrink();
          },),
        ),
      );
      expect(capturedCtx.useSideNav, isFalse);
    });

    testWidgets('useSideNav is true on tablet', (tester) async {
      late BuildContext capturedCtx;
      await tester.pumpWidget(
        withWidth(
          768,
          Builder(builder: (ctx) {
            capturedCtx = ctx;
            return const SizedBox.shrink();
          },),
        ),
      );
      expect(capturedCtx.useSideNav, isTrue);
    });
  });

  group('MasterDetailLayout', () {
    Widget withMQ(double width, Widget child) {
      return MaterialApp(
        home: MediaQuery(
          data: MediaQueryData(size: Size(width, 800)),
          child: child,
        ),
      );
    }

    testWidgets('shows only master on mobile', (tester) async {
      await tester.pumpWidget(
        withMQ(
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
        withMQ(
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
        withMQ(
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
