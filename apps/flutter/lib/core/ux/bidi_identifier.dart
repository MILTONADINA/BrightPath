// Feature 40 FR-012 / US-40.3 (BP-UX-LOCALE-RENDERING-001).
//
// A Latin identifier (invoice, admission or receipt number) shown inside
// right-to-left text must keep its own left-to-right order, stay copyable and
// be announced as the plain identifier. The identifier is first stripped of
// any embedded bidi control characters so a stored value cannot break out of
// its isolate and reorder the surrounding sentence (Trojan-Source style).
import 'package:material_ui/material_ui.dart';

import '../../i18n/locale_rendering.dart';

/// ALM, LRM, RLM, LRE..RLO, LRI..PDI.
final RegExp _bidiControls = RegExp('[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]');

/// [raw] without bidi control characters, trimmed.
String sanitizeIdentifier(String raw) =>
    raw.replaceAll(_bidiControls, '').trim();

/// [raw] sanitized and wrapped in FIRST STRONG ISOLATE / POP DIRECTIONAL
/// ISOLATE, for interpolation into a localized sentence.
String isolatedInline(String raw) => isolateIdentifier(sanitizeIdentifier(raw));

/// A standalone identifier rendered left-to-right in any ambient direction.
///
/// The visual text is isolated; the semantics label is the bare identifier
/// (optionally prefixed by a localized field name supplied by the caller),
/// so a screen reader never reads the isolate controls.
class BidiIsolatedIdentifier extends StatelessWidget {
  const BidiIsolatedIdentifier(
    this.identifier, {
    super.key,
    this.fieldLabel,
    this.style,
  });

  final String identifier;

  /// Localized field name, e.g. "Invoice number"; comes from the caller's
  /// l10n, never hard-coded here.
  final String? fieldLabel;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) {
    final clean = sanitizeIdentifier(identifier);
    final label = fieldLabel == null ? clean : '${fieldLabel!}: $clean';
    // The selectable text keeps its copy action in the semantics tree; its
    // label replaces the isolated string so the controls are never read.
    // Long-press-to-copy makes this a touch target, so it gets 48 dp
    // (FR-002) and starts at the ambient start edge.
    return Semantics(
      container: true,
      textDirection: TextDirection.ltr,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
        child: Align(
          alignment: AlignmentDirectional.centerStart,
          widthFactor: 1,
          heightFactor: 1,
          child: Directionality(
            textDirection: TextDirection.ltr,
            child: SelectableText(
              isolateIdentifier(clean),
              style: style,
              textDirection: TextDirection.ltr,
              semanticsLabel: label,
              maxLines: 1,
            ),
          ),
        ),
      ),
    );
  }
}

/// A localized sentence (ambient direction) that embeds one identifier.
///
/// [template] holds `{id}` where the identifier goes. The sentence follows
/// the ambient [Directionality]; only the identifier is isolated.
class SentenceWithIdentifier extends StatelessWidget {
  const SentenceWithIdentifier({
    super.key,
    required this.template,
    required this.identifier,
    this.style,
  });

  final String template;
  final String identifier;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) {
    final clean = sanitizeIdentifier(identifier);
    return Text(
      template.replaceAll('{id}', isolateIdentifier(clean)),
      style: style,
      semanticsLabel: template.replaceAll('{id}', clean),
    );
  }
}
