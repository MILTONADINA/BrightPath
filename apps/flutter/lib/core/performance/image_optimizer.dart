import 'package:material_ui/material_ui.dart';
import 'image_optimizer_cache.dart';
import 'image_optimizer_shimmer.dart';

// Re-export the cache helpers and shimmer utilities so callers importing
// image_optimizer.dart continue to see `supabaseThumbUrl`, `appImageCache`, etc.
export 'image_optimizer_cache.dart'
    show supabaseThumbUrl, appImageCache, ImageLruCache;
export 'image_optimizer_shimmer.dart' show ShimmerBox;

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
class OptimizedNetworkImage extends StatefulWidget {
  final String url;
  final double width;
  final double height;
  final BorderRadius? borderRadius;
  final BoxFit fit;

  /// Icon shown when the url is empty or the image fails to load.
  /// Defaults to a person silhouette (the avatar use case).
  final IconData errorIcon;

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
    this.errorIcon = Icons.person,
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
    return ShimmerBox(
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
      child: Icon(
        widget.errorIcon,
        color: Colors.grey.shade400,
        size: widget.width * 0.5,
      ),
    );
  }

  void _markError() {
    // ImageFrame fires onError from its errorBuilder (i.e. mid-build);
    // defer the rebuild to avoid markNeedsBuild-during-build.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && !_hasError) setState(() => _hasError = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_hasError) return _errorIcon();

    if (!_isVisible && widget.lazyLoad) {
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
              setState(() => _isVisible = true);
            }
          });
          return _shimmer();
        },
      );
    }

    if (widget.url.isEmpty) return _errorIcon();

    final cached = appImageCache.get(_thumbUrl);
    final provider = cached ?? NetworkImage(_thumbUrl);
    if (cached == null) appImageCache.put(_thumbUrl, provider);

    return ImageFrame(
      provider: provider,
      width: widget.width,
      height: widget.height,
      borderRadius: widget.borderRadius,
      fit: widget.fit,
      placeholder: _shimmer(),
      onError: _markError,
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
