import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/performance/image_optimizer.dart';
import 'package:brightpath/core/performance/image_optimizer_shimmer.dart';

// Coverage-focused tests for image_optimizer.dart. These exercise branches
// not hit by the existing url/cache/widget tests:
//  - the lazy-load visibility check (LayoutBuilder + postFrameCallback)
//  - the cached-provider render path (appImageCache.get returns non-null)
//  - the uncached NetworkImage render path with a non-empty url
//  - the empty-url error-icon path while visible
//  - ImageFrame frameBuilder / errorBuilder behaviour
//  - ShimmerBox animation lifecycle
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  const storageUrl =
      'https://example.supabase.co/storage/v1/object/public/img.png';

  setUp(() {
    // Each test starts from a clean shared cache so seeding/asserts are
    // deterministic and don't leak across tests.
    appImageCache.clear();
  });

  tearDown(() {
    appImageCache.clear();
  });

  // Helper: compute the exact thumb URL the widget will look up in the cache.
  // Mirrors _OptimizedNetworkImageState._thumbUrl (2x for high-DPI).
  String thumbFor(String url, double w, double h) => supabaseThumbUrl(
        url,
        width: w.round() * 2,
        height: h.round() * 2,
      );

  group('OptimizedNetworkImage lazy-load visibility', () {
    testWidgets('lazy image shows shimmer then becomes visible after frame',
        (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedNetworkImage(
              url: storageUrl,
              width: 64,
              height: 64,
            ),
          ),
        ),
      );

      // First build: not yet visible -> LayoutBuilder + shimmer placeholder.
      expect(find.byType(ShimmerBox), findsWidgets);

      // A single pump flushes the postFrameCallback (which flips _isVisible
      // true because the box is on-screen, dy < h+200) and the resulting
      // setState rebuild. We deliberately do NOT advance virtual time further:
      // the NetworkImage stream would resolve to a 400 in tests and fire the
      // errorBuilder, and asserting that error path belongs to the dedicated
      // ImageFrame errorBuilder test below — not here.
      await tester.pump();

      // After becoming visible the widget renders an ImageFrame
      // (which itself shows the shimmer as a placeholder until a frame loads).
      expect(find.byType(OptimizedNetworkImage), findsOneWidget);
      expect(find.byType(ImageFrame), findsOneWidget);
      // The thumb url is cached as a side-effect of the now-visible build.
      expect(appImageCache.get(thumbFor(storageUrl, 64, 64)), isNotNull);
    });

    testWidgets('non-lazy image renders ImageFrame immediately', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedNetworkImage(
              url: storageUrl,
              width: 80,
              height: 80,
              lazyLoad: false,
            ),
          ),
        ),
      );

      // lazyLoad false => _isVisible true in initState => image path on 1st build.
      expect(find.byType(ImageFrame), findsOneWidget);
      expect(appImageCache.get(thumbFor(storageUrl, 80, 80)), isNotNull);
    });
  });

  group('OptimizedNetworkImage cache + error paths', () {
    testWidgets('uses pre-seeded cached provider (cache-hit branch)',
        (tester) async {
      // Pre-seed the exact key the widget computes so the cached != null
      // branch is taken instead of constructing a fresh NetworkImage.
      final key = thumbFor(storageUrl, 100, 100);
      const seeded = NetworkImage('https://seeded.example/cached.png');
      appImageCache.put(key, seeded);

      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedNetworkImage(
              url: storageUrl,
              width: 100,
              height: 100,
              lazyLoad: false,
            ),
          ),
        ),
      );

      expect(find.byType(ImageFrame), findsOneWidget);
      // The cached provider should be exactly the one rendered.
      final frame = tester.widget<ImageFrame>(find.byType(ImageFrame));
      expect(frame.provider, same(seeded));
    });

    testWidgets('empty url while visible renders error icon', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedNetworkImage(
              url: '',
              width: 48,
              height: 48,
              lazyLoad: false, // visible immediately -> hits url.isEmpty branch
            ),
          ),
        ),
      );

      // Error icon path: a person Icon fallback, no ImageFrame.
      expect(find.byIcon(Icons.person), findsOneWidget);
      expect(find.byType(ImageFrame), findsNothing);
    });

    testWidgets('forwards fit and borderRadius into ImageFrame',
        (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: OptimizedNetworkImage(
              url: storageUrl,
              width: 70,
              height: 70,
              lazyLoad: false,
              fit: BoxFit.contain,
              borderRadius: BorderRadius.circular(12),
            ),
          ),
        ),
      );

      final frame = tester.widget<ImageFrame>(find.byType(ImageFrame));
      expect(frame.fit, BoxFit.contain);
      expect(frame.borderRadius, BorderRadius.circular(12));
      expect(frame.width, 70);
      expect(frame.height, 70);
    });
  });

  group('OptimizedAvatar', () {
    testWidgets('renders OptimizedNetworkImage with circular radius for url',
        (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedAvatar(
              imageUrl: storageUrl,
              initials: 'MA',
              radius: 30,
            ),
          ),
        ),
      );

      expect(find.byType(OptimizedNetworkImage), findsOneWidget);
      final img =
          tester.widget<OptimizedNetworkImage>(find.byType(OptimizedNetworkImage));
      // radius 30 => size 60 passed through as width/height.
      expect(img.width, 60);
      expect(img.height, 60);
      expect(img.borderRadius, BorderRadius.circular(30));
    });

    testWidgets('applies custom backgroundColor on initials fallback',
        (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedAvatar(
              imageUrl: null,
              initials: 'qz',
              backgroundColor: Colors.teal,
            ),
          ),
        ),
      );

      // First initial uppercased.
      expect(find.text('Q'), findsOneWidget);
      // The fallback container should use the supplied background color.
      final container = tester.widget<Container>(
        find
            .ancestor(
              of: find.text('Q'),
              matching: find.byType(Container),
            )
            .first,
      );
      final decoration = container.decoration! as BoxDecoration;
      expect(decoration.color, Colors.teal);
      expect(decoration.shape, BoxShape.circle);
    });
  });

  group('ImageFrame', () {
    testWidgets('errorBuilder invokes onError and shows placeholder',
        (tester) async {
      var errorCalled = false;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ImageFrame(
              // A NetworkImage with an unresolvable host fails to load in tests,
              // driving the errorBuilder branch.
              provider: const NetworkImage('https://invalid.invalid/none.png'),
              width: 40,
              height: 40,
              borderRadius: BorderRadius.circular(8),
              fit: BoxFit.cover,
              placeholder: const Text('placeholder-shown'),
              onError: () => errorCalled = true,
            ),
          ),
        ),
      );

      // Let the image fail to load; errorBuilder should run.
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));

      expect(errorCalled, isTrue);
      expect(find.text('placeholder-shown'), findsOneWidget);
    });

    testWidgets('renders placeholder via frameBuilder before a frame arrives',
        (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ImageFrame(
              provider: const NetworkImage('https://example.supabase.co/x.png'),
              width: 40,
              height: 40,
              borderRadius: null, // exercises BorderRadius.zero fallback
              fit: BoxFit.fill,
              placeholder: const Text('frame-placeholder'),
              onError: () {},
            ),
          ),
        ),
      );

      // No frame has been produced yet -> placeholder shown.
      expect(find.text('frame-placeholder'), findsOneWidget);
      expect(find.byType(ClipRRect), findsOneWidget);
    });
  });

  group('ShimmerBox', () {
    testWidgets('animates and disposes cleanly', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ShimmerBox(
              width: 100,
              height: 20,
              borderRadius: BorderRadius.circular(4),
            ),
          ),
        ),
      );

      expect(find.byType(ShimmerBox), findsOneWidget);

      // Advance the repeating animation a couple of frames.
      await tester.pump(const Duration(milliseconds: 300));
      await tester.pump(const Duration(milliseconds: 600));

      // Replace the widget tree to trigger dispose() of the controller.
      await tester.pumpWidget(
        const MaterialApp(home: Scaffold(body: SizedBox())),
      );
      expect(find.byType(ShimmerBox), findsNothing);
    });

    testWidgets('renders without a borderRadius', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: ShimmerBox(width: 50, height: 50),
          ),
        ),
      );
      expect(find.byType(ShimmerBox), findsOneWidget);
    });
  });
}
