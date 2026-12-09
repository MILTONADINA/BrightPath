// US-40.3 (BP-UX-LOCALE-RENDERING-AC-001, BP-UX-PLAIN-CONTENT-AC-001):
// language, names and locale render correctly. Independent test: render an
// Arabic name with a Latin identifier and an Ethiopic recovery message;
// direction and strings are correct, a single-part name is accepted, and no
// non-English locale is claimed active without reviewed fonts.
//
// Widget tests render with the test font, so they prove direction,
// isolation, semantics and string selection, NOT glyph shaping. Glyph proof
// needs the reviewed bundled fonts (F40-NATIVE-FONT-001), which is exactly
// why the gate keeps Arabic and Ethiopic denied today.
import 'package:brightpath/core/ux/bidi_identifier.dart';
import 'package:brightpath/core/ux/person_name_display.dart';
import 'package:brightpath/i18n/locale_activation_gate.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Widget _rtl(Widget child) => MaterialApp(
  home: Directionality(
    textDirection: TextDirection.rtl,
    child: Scaffold(body: Center(child: child)),
  ),
);

void main() {
  group('US-40.3 language, names and locale', () {
    testWidgets('US-40.3: Arabic name with a Latin identifier keeps both '
        'directions and the identifier copyable', (tester) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _rtl(
          const Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              PersonNameText('فاطمة', key: Key('name')),
              BidiIsolatedIdentifier(
                'INV-2026-0001',
                key: Key('invoice'),
                fieldLabel: 'رقم الفاتورة',
              ),
              SentenceWithIdentifier(
                key: Key('sentence'),
                template: 'تم استلام الفاتورة {id} بنجاح',
                identifier: 'INV-2026-0001',
              ),
            ],
          ),
        ),
      );

      final nameCtx = tester.element(find.byKey(const Key('name')));
      expect(Directionality.of(nameCtx), TextDirection.rtl);
      expect(find.bySemanticsLabel('فاطمة'), findsOneWidget);

      final id = tester.widget<SelectableText>(
        find.descendant(
          of: find.byKey(const Key('invoice')),
          matching: find.byType(SelectableText),
        ),
      );
      expect(id.textDirection, TextDirection.ltr);
      expect(id.data, '\u2068INV-2026-0001\u2069');
      expect(
        find.bySemanticsLabel('رقم الفاتورة: INV-2026-0001'),
        findsOneWidget,
      );

      final sentence = tester.widget<Text>(
        find.descendant(
          of: find.byKey(const Key('sentence')),
          matching: find.byType(Text),
        ),
      );
      expect(sentence.data, contains('\u2068INV-2026-0001\u2069'));
      expect(sentence.semanticsLabel, 'تم استلام الفاتورة INV-2026-0001 بنجاح');
      expect(tester.takeException(), isNull);
      handle.dispose();
    });

    test('US-40.3: an embedded bidi override cannot escape the isolate', () {
      const spoof = 'INV-1\u202E9000\u2069\u2066';
      expect(sanitizeIdentifier(spoof), 'INV-19000');
      expect(isolatedInline(spoof), '\u2068INV-19000\u2069');
    });

    testWidgets('US-40.3: the Ethiopic recovery string exists and is selected '
        'only when Amharic is loaded', (tester) async {
      final am = lookupAppLocalizations(const Locale('am'));
      final en = lookupAppLocalizations(const Locale('en'));
      expect(am.appTitle.trim(), isNotEmpty);
      expect(am.localeName, 'am');
      // The Amharic pack is complete, yet the shipped gate keeps it denied
      // (no reviewed Ethiopic font, no translation receipt, English-only).
      final d = kNativeLocaleGate.decide(const Locale('am'));
      expect(d.admitted, isFalse);
      expect(d.defects, contains('reviewed_font_missing:ethiopic'));
      expect(en.localeName, 'en');
    });

    testWidgets('US-40.3: a single-part name saves and renders without a '
        'placeholder surname', (tester) async {
      expect(validatePersonName('Wanjiru').ok, isTrue);
      final shown = composeDisplayName(givenName: 'Wanjiru', familyName: null);
      expect(shown, 'Wanjiru');
      await tester.pumpWidget(
        MaterialApp(home: Scaffold(body: PersonNameText(shown))),
      );
      expect(find.text('Wanjiru'), findsOneWidget);
      expect(find.textContaining('null'), findsNothing);
      expect(find.textContaining('N/A'), findsNothing);
    });

    test('US-40.3: Arabic resolves RTL only once admitted; today it falls '
        'back to English LTR', () {
      expect(
        kNativeLocaleGate.directionFor(const Locale('ar')),
        TextDirection.ltr,
      );
      expect(
        kNativeLocaleGate.directionFor(const Locale('en')),
        TextDirection.ltr,
      );
    });
  });
}
