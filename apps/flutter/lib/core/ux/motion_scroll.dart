// Feature 40 FR-002 (BP-UX-ACCESSIBILITY-001): scroll motion that honours
// the platform reduced-motion preference.
//
// `ScrollController.animateTo` asserts a non-zero duration, so a reduced
// motion request cannot simply pass `Duration.zero`; it jumps instead. The
// preference is read from the widget's context BEFORE any post-frame
// callback, so a disposed context is never consulted.
import 'package:flutter/widgets.dart';

import 'motion_and_targets.dart';

/// Moves [controller] to [offset]: an animation of [normal] length, or an
/// immediate jump when [reduce] is true (non-essential motion skipped).
Future<void> moveScrollTo(
  ScrollController controller,
  double offset, {
  required bool reduce,
  Duration normal = const Duration(milliseconds: 300),
  Curve curve = Curves.easeOut,
}) {
  if (!controller.hasClients) return Future<void>.value();
  if (reduce || normal == Duration.zero) {
    controller.jumpTo(offset);
    return Future<void>.value();
  }
  return controller.animateTo(offset, duration: normal, curve: curve);
}

/// After the next frame, moves [controller] to its end, honouring the
/// reduced-motion preference read from [context] now.
void scrollToEndAfterFrame(BuildContext context, ScrollController controller) {
  final reduce = reduceMotion(context);
  WidgetsBinding.instance.addPostFrameCallback((_) {
    if (!controller.hasClients) return;
    moveScrollTo(
      controller,
      controller.position.maxScrollExtent,
      reduce: reduce,
    );
  });
}
