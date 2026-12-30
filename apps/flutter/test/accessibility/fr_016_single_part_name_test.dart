// FR-016 (BP-UX-PLAIN-CONTENT-001): single-part names, non-Western
// addresses and configurable family labels remain valid; plain-language
// errors avoid blame; emergency text inserts no unsupported safety fact.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/ux/person_name_display.dart';
import 'package:brightpath/core/ux/plain_content.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'native_a11y_harness.dart';

void main() {
  group('$kNativeA11yReport FR-016', () {
    test('FR-016: a single-part name is valid and displayed unchanged', () {
      expect(validatePersonName('Wanjiru').ok, isTrue);
      expect(validatePersonName('ኃይሌ').ok, isTrue);
      expect(validatePersonName('محمد').ok, isTrue);
      expect(validateNameParts(givenName: 'Wanjiru').ok, isTrue);
      expect(validateNameParts(familyName: 'Okonkwo').ok, isTrue);
      expect(composeDisplayName(givenName: 'Wanjiru'), 'Wanjiru');
      expect(
        composeDisplayName(givenName: '  ', familyName: 'Okonkwo'),
        'Okonkwo',
      );
    });

    test('FR-016: names reject only empty, control or over-bound input', () {
      expect(validatePersonName('   ').reason, 'empty');
      expect(validatePersonName('a' * 100).ok, isTrue);
      expect(validatePersonName('a' * 101).reason, 'too_long');
      expect(validatePersonName('Ama\u0007').reason, 'control_character');
      expect(validateNameParts().reason, 'empty');
    });

    test('FR-016: non-Western addresses and family labels stay valid', () {
      expect(
        validateAddressLines(['Plot 14, behind the Catholic church', 'Kibera'])
            .ok,
        isTrue,
      );
      expect(validateAddressLines(['حي النصر', 'الخرطوم']).ok, isTrue);
      expect(validateAddressLines(['ቦሌ ክፍለ ከተማ']).ok, isTrue);
      expect(
        validateAddressLines(List.filled(7, 'x')).reason,
        'too_many_lines',
      );
      for (final label in ['Guardian', 'Aunt', 'Grandmother', 'Bibi', 'خالة']) {
        expect(validateFamilyLabel(label).ok, isTrue, reason: label);
      }
      expect(validateFamilyLabel('x' * 41).reason, 'too_long');
    });

    test('FR-016: error copy avoids blame', () {
      expect(
        isBlameFree('We could not save the register. Your entries are kept.'),
        isTrue,
      );
      expect(isBlameFree('You entered an invalid date.'), isFalse);
      expect(isBlameFree('Invalid input'), isFalse);
      final en = jsonDecode(
        File('lib/l10n/app_en.arb').readAsStringSync(),
      ) as Map<String, Object?>;
      expect(blamefulArbKeys(en), isEmpty);
    });

    test('FR-016: emergency text states only record-bound facts', () {
      expect(
        emergencyTemplateVerdict(
          'Message from {school_name}: please contact the office.',
          ['school_name'],
        ).ok,
        isTrue,
      );
      expect(
        emergencyTemplateVerdict('All students are safe.', const []).reason,
        'unsupported_safety_fact',
      );
      expect(
        emergencyTemplateVerdict('{casualty_count} reported', [
          'school_name',
        ]).reason,
        'unknown_fact:casualty_count',
      );
    });

    testWidgets(
      'FR-016: a long name truncates in lists but keeps the full accessible name',
      (tester) async {
        usePhoneSurface(tester);
        final handle = tester.ensureSemantics();
        final longName = 'Nkosazana ' * 11; // 110 characters before trim
        await tester.pumpWidget(
          a11yHarness(
            child: Scaffold(
              body: PersonNameText(longName, key: const Key('n')),
            ),
          ),
        );
        final shown = listDisplayName(longName);
        expect(shown.truncated, isTrue);
        expect(shown.display.characters.length, kListNameMaxChars);
        expect(find.text(shown.display), findsOneWidget);
        expect(find.bySemanticsLabel(longName.trim()), findsOneWidget);
        expect(tester.takeException(), isNull);
        handle.dispose();
      },
    );

    test(
      'FR-016: truncation never splits an Ethiopic or combined grapheme',
      () {
        final name = 'ዘ' * 40;
        final shown = listDisplayName(name, max: 10);
        expect(shown.display.characters.length, 10);
        expect(shown.display.endsWith('…'), isTrue);
        final combining = 'Á' * 40; // A + combining acute
        final c = listDisplayName(combining, max: 10);
        expect(c.display.characters.take(9).every((g) => g == 'Á'), isTrue);
      },
    );
  });
}
