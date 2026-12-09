import 'package:brightpath/i18n/locale_rendering.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('BPA-UX-ACCESSIBILITY D3', () {
    testWidgets(
        'BP-UX-LOCALE-RENDERING-AC-001: Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats',
        (tester) async {
      expect(localeActive('FIRST_SCHOOL_PORTAL_V1', 'en'), isTrue);
      expect(localeActive('FIRST_SCHOOL_PORTAL_V1', 'ar'), isFalse);
      expect(localeActive('FIRST_SCHOOL_PORTAL_V1', 'am'), isFalse);
      expect(directionOf('ar'), TextDirection.rtl);
      expect(directionOf('am'), TextDirection.ltr);

      const machine = TranslationReceipt(
        locale: 'am',
        reviewerId: 'reviewer',
        artifactDigest:
            'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        machineTranslated: true,
        reviewedFonts: ['Inter'],
        directionVerified: true,
        formatsVerified: true,
        recoveryStringsComplete: true,
      );
      expect(receiptDefects(machine, 'am'),
          containsAll(<String>['machine_translation', 'inter_only_fonts']),);

      final invoice = isolateIdentifier('INV-2026-0001');
      await tester.pumpWidget(MaterialApp(
        home: Directionality(
          textDirection: TextDirection.rtl,
          child: Text('رقم الفاتورة $invoice'),
        ),
      ),);
      expect(find.textContaining('INV-2026-0001'), findsOneWidget);
      expect(invoice.startsWith('\u2068') && invoice.endsWith('\u2069'), isTrue);
    });
  });
}
