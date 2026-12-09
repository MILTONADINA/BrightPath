import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/performance/image_optimizer.dart';

void main() {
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
}
