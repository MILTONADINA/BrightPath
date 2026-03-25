import 'dart:collection';
import 'package:flutter/material.dart';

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

// ---------------------------------------------------------------------------
// OptimizedNetworkImage — lazy-loading image with shimmer placeholder
// ---------------------------------------------------------------------------

/// A network image widget that:
/// - Shows a shimmer placeholder while loading.
/// - Uses Supabase thumbnail transforms to request appropriately sized images.
/// - Caches [ImageProvider]s in [appImageCache] (LRU, max 50 entries).
/// - Degrades gracefully: falls back to an icon on error, never throws.
///
/// Lazy loading is handled by [Visibility] — when [lazyLoad] is true the
/// image network request is deferred until the widget is visible on screen.
///
/// Example:
/// ```dart
/// OptimizedNetworkImage(
///   url: student.photoUrl,
///   width: 48,
///   height: 48,
///   borderRadius: BorderRadius.circular(24),
/// )
/// ```
class OptimizedNetworkImage extends StatefulWidget {
  final String url;
  final double width;
  final double height;
  final BorderRadius? borderRadius;
  final BoxFit fit;

  /// When true, the widget checks its own visibility before issuing the
  /// network request. Set false for images that are always above the fold.
  final bool lazyLoad;

  const OptimizedNetworkImage({
    super.key,
    required this.url,
    required this.width,
    required this.height,
    this.borderRadius,
    this.fit = BoxFit.cover,
    this.lazyLoad = true,
  });

  @override
  State<OptimizedNetworkImage> createState() => _OptimizedNetworkImageState();
}

class _OptimizedNetworkImageState extends State<OptimizedNetworkImage> {
  bool _isVisible = false;
  bool _hasError = false;

  String get _thumbUrl => supabaseThumbUrl(
        widget.url,
        width: widget.width.round() * 2, // 2× for high-DPI screens
        height: widget.height.round() * 2,
      );

  @override
  void initState() {
    super.initState();
    // If lazy loading is disabled, start loading immediately.
    if (!widget.lazyLoad) _isVisible = true;
  }

  Widget _shimmer() {
    return _ShimmerBox(
      width: widget.width,
      height: widget.height,
      borderRadius: widget.borderRadius,
    );
  }

  Widget _errorIcon() {
    return Container(
      width: widget.width,
      height: widget.height,
      decoration: BoxDecoration(
        color: Colors.grey.shade200,
        borderRadius: widget.borderRadius,
      ),
      child: Icon(Icons.person, color: Colors.grey.shade400, size: widget.width * 0.5),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_hasError) return _errorIcon();

    if (!_isVisible && widget.lazyLoad) {
      // Use VisibilityDetector-lite: listen for first layout inside viewport.
      return LayoutBuilder(
        builder: (context, constraints) {
          // Schedule visibility check on next frame.
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (!mounted) return;
            final box = context.findRenderObject();
            if (box == null || box is! RenderBox || !box.hasSize) return;
            final position = box.localToGlobal(Offset.zero);
            final screenHeight = MediaQuery.of(context).size.height;
            if (position.dy < screenHeight + 200) {
              // within 200px of viewport — load now
              setState(() => _isVisible = true);
            }
          });
          return _shimmer();
        },
      );
    }

    if (widget.url.isEmpty) return _errorIcon();

    final cached = appImageCache.get(_thumbUrl);
    if (cached != null) {
      // Cache hit — paint immediately.
      return _ImageFrame(
        provider: cached,
        width: widget.width,
        height: widget.height,
        borderRadius: widget.borderRadius,
        fit: widget.fit,
        placeholder: _shimmer(),
        onError: () => setState(() => _hasError = true),
      );
    }

    // Cache miss — build provider and store.
    final provider = NetworkImage(_thumbUrl);
    appImageCache.put(_thumbUrl, provider);

    return _ImageFrame(
      provider: provider,
      width: widget.width,
      height: widget.height,
      borderRadius: widget.borderRadius,
      fit: widget.fit,
      placeholder: _shimmer(),
      onError: () => setState(() => _hasError = true),
    );
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

class _ImageFrame extends StatelessWidget {
  final ImageProvider provider;
  final double width;
  final double height;
  final BorderRadius? borderRadius;
  final BoxFit fit;
  final Widget placeholder;
  final VoidCallback onError;

  const _ImageFrame({
    required this.provider,
    required this.width,
    required this.height,
    required this.borderRadius,
    required this.fit,
    required this.placeholder,
    required this.onError,
  });

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: borderRadius ?? BorderRadius.zero,
      child: Image(
        image: provider,
        width: width,
        height: height,
        fit: fit,
        frameBuilder: (context, child, frame, _) {
          if (frame == null) return placeholder;
          return child;
        },
        errorBuilder: (context, error, _) {
          onError();
          return placeholder;
        },
      ),
    );
  }
}

/// Animated shimmer loading placeholder — no external package required.
class _ShimmerBox extends StatefulWidget {
  final double width;
  final double height;
  final BorderRadius? borderRadius;

  const _ShimmerBox({
    required this.width,
    required this.height,
    this.borderRadius,
  });

  @override
  State<_ShimmerBox> createState() => _ShimmerBoxState();
}

class _ShimmerBoxState extends State<_ShimmerBox>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<double> _animation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    )..repeat();
    _animation = Tween<double>(begin: -1.5, end: 1.5).animate(
      CurvedAnimation(parent: _controller, curve: Curves.easeInOut),
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final baseColor = Colors.grey.shade300;
    final highlightColor = Colors.grey.shade100;

    return AnimatedBuilder(
      animation: _animation,
      builder: (context, _) {
        return Container(
          width: widget.width,
          height: widget.height,
          decoration: BoxDecoration(
            borderRadius: widget.borderRadius,
            gradient: LinearGradient(
              begin: Alignment(_animation.value - 1, 0),
              end: Alignment(_animation.value, 0),
              colors: [baseColor, highlightColor, baseColor],
            ),
          ),
        );
      },
    );
  }
}

// ---------------------------------------------------------------------------
// Convenience: Avatar with shimmer (common pattern in BrightPath screens)
// ---------------------------------------------------------------------------

/// A circular avatar that falls back to initials when [imageUrl] is null or empty.
class OptimizedAvatar extends StatelessWidget {
  final String? imageUrl;
  final String initials;
  final double radius;
  final Color? backgroundColor;

  const OptimizedAvatar({
    super.key,
    required this.imageUrl,
    required this.initials,
    this.radius = 24,
    this.backgroundColor,
  });

  @override
  Widget build(BuildContext context) {
    final size = radius * 2;
    final url = imageUrl ?? '';

    if (url.isNotEmpty) {
      return OptimizedNetworkImage(
        url: url,
        width: size,
        height: size,
        borderRadius: BorderRadius.circular(radius),
      );
    }

    // Fallback: initials circle.
    final theme = Theme.of(context);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: backgroundColor ?? theme.colorScheme.primaryContainer,
        shape: BoxShape.circle,
      ),
      child: Center(
        child: Text(
          initials.isNotEmpty ? initials[0].toUpperCase() : '?',
          style: TextStyle(
            color: theme.colorScheme.onPrimaryContainer,
            fontWeight: FontWeight.bold,
            fontSize: radius * 0.75,
          ),
        ),
      ),
    );
  }
}
