// Feature 40 FR-002 (BP-UX-ACCESSIBILITY-001): reduced motion, 48 dp
// targets and a visible focus ring on native screens.
import 'package:material_ui/material_ui.dart';

import 'semantic_status_tokens.dart';

/// Minimum interactive dimension on native (UX_SPEC section 7): 48 dp.
const double kMinTapTarget = kMinInteractiveDimension;

/// Whether the platform asked for reduced motion.
bool reduceMotion(BuildContext context) =>
    MediaQuery.maybeDisableAnimationsOf(context) ?? false;

/// [normal] unless reduced motion is on, in which case non-essential motion
/// is skipped entirely (zero duration), never just shortened.
Duration motionDuration(BuildContext context, Duration normal) =>
    reduceMotion(context) ? Duration.zero : normal;

/// Expands [child]'s hit area to at least 48 x 48 dp without changing its
/// visual size, for custom controls that are not Material buttons.
class MinTapTarget extends StatelessWidget {
  const MinTapTarget({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: const BoxConstraints(
      minWidth: kMinTapTarget,
      minHeight: kMinTapTarget,
    ),
    child: Center(widthFactor: 1, heightFactor: 1, child: child),
  );
}

/// A labelled custom tap control: 48 dp, a semantics button with [label],
/// keyboard focusable and activatable, with the token focus ring.
class AccessibleTapControl extends StatefulWidget {
  const AccessibleTapControl({
    super.key,
    required this.label,
    required this.onPressed,
    required this.child,
  });

  final String label;
  final VoidCallback? onPressed;
  final Widget child;

  @override
  State<AccessibleTapControl> createState() => _AccessibleTapControlState();
}

class _AccessibleTapControlState extends State<AccessibleTapControl> {
  bool _focused = false;

  @override
  Widget build(BuildContext context) {
    final tokens = BrightPathStatusTokens.of(context);
    final enabled = widget.onPressed != null;
    return Semantics(
      container: true,
      button: true,
      enabled: enabled,
      label: widget.label,
      onTap: widget.onPressed,
      child: FocusableActionDetector(
        enabled: enabled,
        onShowFocusHighlight: (v) => setState(() => _focused = v),
        actions: {
          ActivateIntent: CallbackAction<ActivateIntent>(
            onInvoke: (_) {
              widget.onPressed?.call();
              return null;
            },
          ),
        },
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: widget.onPressed,
          excludeFromSemantics: true,
          child: AnimatedContainer(
            duration: motionDuration(
              context,
              const Duration(milliseconds: 150),
            ),
            constraints: const BoxConstraints(
              minWidth: kMinTapTarget,
              minHeight: kMinTapTarget,
            ),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(8),
              border: Border.all(
                color: _focused ? tokens.focusRing : Colors.transparent,
                width: tokens.focusRingWidth,
              ),
            ),
            // Sized to the child (never stretched to the parent), min 48 dp.
            child: Center(
              widthFactor: 1,
              heightFactor: 1,
              child: ExcludeSemantics(child: widget.child),
            ),
          ),
        ),
      ),
    );
  }
}
