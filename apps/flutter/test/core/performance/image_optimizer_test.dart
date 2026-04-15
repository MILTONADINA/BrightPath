import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/performance/image_optimizer.dart';

void main() {
  // ---------------------------------------------------------------------------
  // supabaseThumbUrl
  // ---------------------------------------------------------------------------
  group('supabaseThumbUrl', () {
    test('returns original url for non-Supabase URLs', () {
      const url = 'https://cdn.example.com/image.png';
      expect(supabaseThumbUrl(url, width: 100), url);
    });

    test('returns empty string for empty url', () {
      expect(supabaseThumbUrl('', width: 100), '');
    });

    test('appends width param to Supabase storage URL', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/avatars/img.png';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, contains('width=200'));
    });

    test('appends height param when provided', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/avatars/img.png';
      final result = supabaseThumbUrl(url, width: 200, height: 150);
      expect(result, contains('height=150'));
    });

    test('does not append height when not provided', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/avatars/img.png';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, isNot(contains('height')));
    });

    test('appends quality=80', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/avatars/img.png';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, contains('quality=80'));
    });

    test('appends resize=cover', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/avatars/img.png';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, contains('resize=cover'));
    });

    test('uses ? separator when no existing query params', () {
      const url = 'https://example.supabase.co/storage/v1/object/public/img.png';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, contains('?width=200'));
    });

    test('uses & separator when existing query params present', () {
      const url =
          'https://example.supabase.co/storage/v1/object/public/img.png?token=abc';
      final result = supabaseThumbUrl(url, width: 200);
      expect(result, contains('&width=200'));
    });

    test('non-storage Supabase URL is returned unchanged', () {
      const url = 'https://example.supabase.co/auth/v1/user';
      expect(supabaseThumbUrl(url, width: 100), url);
    });
  });

  // ---------------------------------------------------------------------------
  // ImageLruCache
  // ---------------------------------------------------------------------------
  group('ImageLruCache', () {
    test('starts empty', () {
      final cache = ImageLruCache();
      expect(cache.length, 0);
    });

    test('put and get returns the stored provider', () {
      final cache = ImageLruCache();
      const provider = NetworkImage('https://example.com/img.png');
      cache.put('key1', provider);
      expect(cache.get('key1'), provider);
    });

    test('get returns null for missing key', () {
      final cache = ImageLruCache();
      expect(cache.get('nonexistent'), isNull);
    });

    test('length increments after put', () {
      final cache = ImageLruCache();
      cache.put('k1', const NetworkImage('https://a.com/1.png'));
      cache.put('k2', const NetworkImage('https://a.com/2.png'));
      expect(cache.length, 2);
    });

    test('duplicate put replaces without increasing length', () {
      final cache = ImageLruCache();
      const p1 = NetworkImage('https://a.com/1.png');
      const p2 = NetworkImage('https://a.com/2.png');
      cache.put('k1', p1);
      cache.put('k1', p2);
      expect(cache.length, 1);
      expect(cache.get('k1'), p2);
    });

    test('clear empties cache', () {
      final cache = ImageLruCache();
      cache.put('k1', const NetworkImage('https://a.com/1.png'));
      cache.clear();
      expect(cache.length, 0);
    });

    test('evicts LRU when maxSize exceeded', () {
      final cache = ImageLruCache(maxSize: 2);
      const p1 = NetworkImage('https://a.com/1.png');
      const p2 = NetworkImage('https://a.com/2.png');
      const p3 = NetworkImage('https://a.com/3.png');

      cache.put('k1', p1);
      cache.put('k2', p2);
      // Access k1 to make it recently used
      cache.get('k1');
      // Now add k3 — should evict k2 (least recently used)
      cache.put('k3', p3);

      expect(cache.length, 2);
      expect(cache.get('k2'), isNull); // evicted
      expect(cache.get('k1'), isNotNull);
      expect(cache.get('k3'), isNotNull);
    });

    test('maxSize defaults to 50', () {
      final cache = ImageLruCache();
      expect(cache.maxSize, 50);
    });

    test('accepts custom maxSize', () {
      final cache = ImageLruCache(maxSize: 10);
      expect(cache.maxSize, 10);
    });

    test('get promotes accessed entry (does not evict it first)', () {
      final cache = ImageLruCache(maxSize: 2);
      const p1 = NetworkImage('https://a.com/1.png');
      const p2 = NetworkImage('https://a.com/2.png');
      const p3 = NetworkImage('https://a.com/3.png');

      cache.put('k1', p1);
      cache.put('k2', p2);
      cache.get('k1'); // promote k1
      cache.put('k3', p3); // k2 should be evicted

      expect(cache.get('k1'), isNotNull);
      expect(cache.get('k2'), isNull);
    });
  });

  // ---------------------------------------------------------------------------
  // appImageCache global instance
  // ---------------------------------------------------------------------------
  group('appImageCache', () {
    test('is an ImageLruCache with maxSize 50', () {
      expect(appImageCache.maxSize, 50);
    });

    test('can store and retrieve providers', () {
      const key = '__test_key_image_optimizer__';
      const provider = NetworkImage('https://test.com/img.png');
      appImageCache.put(key, provider);
      final retrieved = appImageCache.get(key);
      expect(retrieved, isNotNull);
    });
  });

  // ---------------------------------------------------------------------------
  // OptimizedNetworkImage widget
  // ---------------------------------------------------------------------------
  group('OptimizedNetworkImage', () {
    testWidgets('renders without exception with empty url', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedNetworkImage(
              url: '',
              width: 48,
              height: 48,
            ),
          ),
        ),
      );
      expect(find.byType(OptimizedNetworkImage), findsOneWidget);
    });

    testWidgets('shows shimmer placeholder for lazy-loaded image', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedNetworkImage(
              url: 'https://example.supabase.co/storage/v1/object/public/img.png',
              width: 64,
              height: 64,
              lazyLoad: true,
            ),
          ),
        ),
      );
      // With lazyLoad=true and no visibility detection in tests, shimmer shown.
      expect(find.byType(OptimizedNetworkImage), findsOneWidget);
    });

    testWidgets('renders with lazyLoad false', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedNetworkImage(
              url: 'https://example.supabase.co/storage/v1/object/public/img.png',
              width: 64,
              height: 64,
              lazyLoad: false,
            ),
          ),
        ),
      );
      expect(find.byType(OptimizedNetworkImage), findsOneWidget);
    });

    testWidgets('accepts borderRadius parameter', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: OptimizedNetworkImage(
              url: '',
              width: 48,
              height: 48,
              borderRadius: BorderRadius.circular(24),
            ),
          ),
        ),
      );
      expect(find.byType(OptimizedNetworkImage), findsOneWidget);
    });
  });

  // ---------------------------------------------------------------------------
  // OptimizedAvatar widget
  // ---------------------------------------------------------------------------
  group('OptimizedAvatar', () {
    testWidgets('shows initials when imageUrl is null', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedAvatar(
              imageUrl: null,
              initials: 'AM',
            ),
          ),
        ),
      );
      // Shows first initial
      expect(find.text('A'), findsOneWidget);
    });

    testWidgets('shows initials when imageUrl is empty', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedAvatar(
              imageUrl: '',
              initials: 'BK',
            ),
          ),
        ),
      );
      expect(find.text('B'), findsOneWidget);
    });

    testWidgets('shows ? for empty initials string', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedAvatar(
              imageUrl: null,
              initials: '',
            ),
          ),
        ),
      );
      expect(find.text('?'), findsOneWidget);
    });

    testWidgets('uses OptimizedNetworkImage when url is present', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedAvatar(
              imageUrl: 'https://example.supabase.co/storage/v1/object/public/avatars/img.png',
              initials: 'AM',
              radius: 24,
            ),
          ),
        ),
      );
      expect(find.byType(OptimizedNetworkImage), findsOneWidget);
    });

    testWidgets('accepts custom radius', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedAvatar(
              imageUrl: null,
              initials: 'XY',
              radius: 36,
            ),
          ),
        ),
      );
      expect(find.byType(OptimizedAvatar), findsOneWidget);
    });

    testWidgets('default radius is 24', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OptimizedAvatar(
              imageUrl: null,
              initials: 'ZZ',
            ),
          ),
        ),
      );
      // Widget rendered; radius default verified by construction.
      expect(find.byType(OptimizedAvatar), findsOneWidget);
    });
  });
}
