// Feature 40 FR-002 (BP-UX-ACCESSIBILITY-001): text scale to 200 percent.
//
// A fixed-height strip that holds text clips once the user scales text.
// [scaledExtent] grows such a height with the active [TextScaler] so the
// content (and any primary action inside it) is never clipped.
import 'package:flutter/widgets.dart';

/// [base] dp scaled by the ambient text scaler, never smaller than [base].
double scaledExtent(BuildContext context, double base) {
  final scaled = MediaQuery.textScalerOf(context).scale(base);
  return scaled < base ? base : scaled;
}
