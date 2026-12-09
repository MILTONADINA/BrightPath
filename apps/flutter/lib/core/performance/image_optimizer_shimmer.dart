import 'package:material_ui/material_ui.dart';

// ---------------------------------------------------------------------------
// ImageFrame — wrapper that renders an ImageProvider with placeholder
// ---------------------------------------------------------------------------

class ImageFrame extends StatelessWidget {
  final ImageProvider provider;
  final double width;
  final double height;
  final BorderRadius? borderRadius;
  final BoxFit fit;
  final Widget placeholder;
  final VoidCallback onError;

  const ImageFrame({
    super.key,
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
class ShimmerBox extends StatefulWidget {
  final double width;
  final double height;
  final BorderRadius? borderRadius;

  const ShimmerBox({
    super.key,
    required this.width,
    required this.height,
    this.borderRadius,
  });

  @override
  State<ShimmerBox> createState() => _ShimmerBoxState();
}

class _ShimmerBoxState extends State<ShimmerBox>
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
