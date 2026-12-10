// Feature 40 FR-016 / US-40.3 (BP-UX-PLAIN-CONTENT-001): person names.
//
// Mirrors backend/src/common/ux/ux-plain-content.helper.ts so native display
// and validation agree with the server (which stays authoritative):
//   - a single-part name is valid; nothing requires a given/family split,
//     honorific, Western order or Latin script;
//   - bound: 100 UTF-16 code units, the existing DTO bound;
//   - dense lists truncate the visible name (by grapheme cluster, so
//     Ethiopic syllables and combining marks are never split) while the full
//     name stays the accessible name.
import 'package:material_ui/material_ui.dart';

const int kPersonNameMaxLength = 100;
const int kListNameMaxChars = 32;

/// C0 controls and DEL, as in the backend `CONTROL` pattern.
final RegExp _control = RegExp('[\u0000-\u001f\u007f]');

@immutable
class NameVerdict {
  const NameVerdict.ok() : ok = true, reason = null;
  const NameVerdict.rejected(String this.reason) : ok = false;

  final bool ok;
  final String? reason;
}

/// A display name: one part or many, any script.
NameVerdict validatePersonName(String name) {
  final n = name.trim();
  if (n.isEmpty) return const NameVerdict.rejected('empty');
  if (n.length > kPersonNameMaxLength) {
    return const NameVerdict.rejected('too_long');
  }
  if (_control.hasMatch(n)) {
    return const NameVerdict.rejected('control_character');
  }
  return const NameVerdict.ok();
}

/// Name parts where only one part is required (given OR family).
NameVerdict validateNameParts({String? givenName, String? familyName}) {
  final present = [givenName, familyName]
      .whereType<String>()
      .where((p) => p.trim().isNotEmpty)
      .toList(growable: false);
  if (present.isEmpty) return const NameVerdict.rejected('empty');
  for (final p in present) {
    final v = validatePersonName(p);
    if (!v.ok) return v;
  }
  return const NameVerdict.ok();
}

/// Joins the parts that exist, in the order the record stores them; a
/// single-part name is returned unchanged (no placeholder surname).
String composeDisplayName({String? givenName, String? familyName}) => [
  givenName,
  familyName,
].whereType<String>().map((p) => p.trim()).where((p) => p.isNotEmpty).join(' ');

@immutable
class ListDisplayName {
  const ListDisplayName(this.display, this.accessibleName);
  final String display;
  final String accessibleName;
  bool get truncated => display != accessibleName;
}

/// Truncate for a dense list; the full name stays the accessible name.
ListDisplayName listDisplayName(String name, {int max = kListNameMaxChars}) {
  final full = name.trim();
  final chars = full.characters;
  if (max < 2 || chars.length <= max) return ListDisplayName(full, full);
  return ListDisplayName('${chars.take(max - 1)}…', full);
}

/// A person's name for lists, cards and headers.
///
/// One line, truncated with an ellipsis; the semantics label is always the
/// full stored name, so truncation never changes what a screen reader hears.
/// The name follows the ambient direction (an Arabic name in an RTL screen
/// renders RTL) and is never split, reordered or prefixed.
class PersonNameText extends StatelessWidget {
  const PersonNameText(
    this.name, {
    super.key,
    this.maxChars = kListNameMaxChars,
    this.style,
  });

  final String name;
  final int maxChars;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) {
    final shown = listDisplayName(name, max: maxChars);
    return Text(
      shown.display,
      style: style,
      maxLines: 1,
      softWrap: false,
      overflow: TextOverflow.ellipsis,
      semanticsLabel: shown.accessibleName,
    );
  }
}
