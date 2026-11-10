import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/i18n/locale_rendering.dart';

void main() {
  // FR-012 / BP-UX-LOCALE-RENDERING-001. This group proves only the bidi-isolation
  // facet of the anchor BPA-UX-ACCESSIBILITY D3 BP-UX-LOCALE-RENDERING-AC-001. The
  // reviewed-font, Ethiopic-string and number/date/currency facets are NOT proved here
  // (no font asset is bundled; see the feature-40 report). Do not read this group as
  // closing the anchor.
  group('BPA-UX-LOCALE-RENDERING-001 (FR-012): bidi isolation of Latin identifiers', () {
    test('wraps an identifier in LRI...PDI so RTL text keeps its order', () {
      final out = isolateLatinIdentifier('INV-2026-0042');
      expect(out, '\u2066INV-2026-0042\u2069');
    });

    test('stripping the marks returns the exact identifier for copy', () {
      const identifier = 'ADM-2026/001';
      final isolated = isolateLatinIdentifier(identifier);
      expect(stripIdentifierIsolation(isolated), identifier);
    });

    test('an empty identifier stays empty and gets no marks', () {
      expect(isolateLatinIdentifier(''), '');
    });

    test('isolating twice does not nest the marks', () {
      final once = isolateLatinIdentifier('REF-7');
      expect(isolateLatinIdentifier(once), once);
    });

    test('an Arabic sentence keeps the isolated identifier intact', () {
      const arabic = 'الفاتورة رقم ';
      const identifier = 'INV-99';
      final sentence = '$arabic${isolateLatinIdentifier(identifier)}';
      expect(sentence.contains(identifier), isTrue);
      expect(stripIdentifierIsolation(sentence), '$arabic$identifier');
    });
  });
}
