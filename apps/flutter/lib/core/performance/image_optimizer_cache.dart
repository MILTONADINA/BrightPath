import 'dart:collection';
import 'package:material_ui/material_ui.dart';

// ---------------------------------------------------------------------------
// Supabase image transform URL helper
// ---------------------------------------------------------------------------

/// Appends Supabase Storage image-transform query parameters to [url].
///
/// If [url] is not a Supabase Storage URL the original url is returned
/// unchanged, so it is safe to call this on any image URL.
///
/// Reference: https://supabase.com/docs/guides/storage/serving/image-transformations
String supabaseThumbUrl(String url, {required int width, int? height}) {
  if (url.isEmpty) return url;

  // Only append params for Supabase Storage object URLs.
  if (!url.contains('/storage/v1/object/')) return url;

  final separator = url.contains('?') ? '&' : '?';
  final h = height != null ? '&height=$height' : '';
  return '$url${separator}width=$width$h&resize=cover&quality=80';
}

// ---------------------------------------------------------------------------
// LRU image memory cache
// ---------------------------------------------------------------------------

/// A fixed-capacity LRU cache for decoded [ImageProvider] instances.
///
/// Capped at [maxSize] entries (default 50) to control memory on 2 GB RAM
/// devices. When the cap is reached the least-recently-used entry is evicted.
class ImageLruCache {
  final int maxSize;

  ImageLruCache({this.maxSize = 50});

  // LinkedHashMap preserves insertion order; we move accessed entries to end.
  final LinkedHashMap<String, ImageProvider> _cache =
      LinkedHashMap<String, ImageProvider>();

  ImageProvider? get(String key) {
    final value = _cache.remove(key);
    if (value == null) return null;
    // Re-insert at the end (most recently used).
    _cache[key] = value;
    return value;
  }

  void put(String key, ImageProvider provider) {
    if (_cache.containsKey(key)) {
      _cache.remove(key);
    } else if (_cache.length >= maxSize) {
      // Evict least-recently-used (first entry).
      _cache.remove(_cache.keys.first);
    }
    _cache[key] = provider;
  }

  void clear() => _cache.clear();

  int get length => _cache.length;
}

/// Global shared cache — one instance for the whole app.
/// Named [appImageCache] to avoid shadowing Flutter's built-in [imageCache] global.
final appImageCache = ImageLruCache(maxSize: 50);
