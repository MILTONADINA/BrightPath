/// Locale rendering helpers (feature-40, FR-012 / BP-UX-LOCALE-RENDERING-001).
///
/// Latin identifiers (invoice numbers, admission numbers, references) placed in an
/// Arabic or other right-to-left paragraph are reordered by the bidi algorithm
/// unless isolated. Wrapping them in a left-to-right isolate keeps the characters in
/// their written order and keeps them copyable as-is. The isolate marks are
/// invisible, so the text the user copies is the identifier itself.
library;

/// U+2066 LEFT-TO-RIGHT ISOLATE.
const String _leftToRightIsolate = '\u2066';

/// U+2069 POP DIRECTIONAL ISOLATE.
const String _popDirectionalIsolate = '\u2069';

/// Wraps [identifier] in a left-to-right isolate. Returns '' for an empty
/// identifier and does not wrap an identifier twice.
String isolateLatinIdentifier(String identifier) {
  if (identifier.isEmpty) return '';
  if (identifier.startsWith(_leftToRightIsolate) &&
      identifier.endsWith(_popDirectionalIsolate)) {
    return identifier;
  }
  return '$_leftToRightIsolate$identifier$_popDirectionalIsolate';
}

/// Removes the isolate marks added by [isolateLatinIdentifier], so the value that
/// is copied or stored is always the bare identifier.
String stripIdentifierIsolation(String text) {
  return text
      .replaceAll(_leftToRightIsolate, '')
      .replaceAll(_popDirectionalIsolate, '');
}
