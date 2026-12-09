// ADR-012 F8 / NATIVE-SESSION-AC-002: the discard confirmation names the count
// and only an explicit "Log out" returns true.
import 'package:brightpath/core/auth/unsynced_intent_count.dart';
import 'package:brightpath/features/auth/widgets/logout_discard_dialog.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Future<bool?> _open(WidgetTester tester, Future<void> Function() act) async {
  bool? result;
  await tester.pumpWidget(
    MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Builder(
        builder: (context) => TextButton(
          onPressed: () async => result = await confirmLogoutDiscard(
            context,
            const UnsyncedIntentCount(unsent: 2, indeterminate: 1),
          ),
          child: const Text('open'),
        ),
      ),
    ),
  );
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
  expect(find.text('3 unsynced changes on this device'), findsOneWidget);
  await act();
  await tester.pumpAndSettle();
  return result;
}

void main() {
  testWidgets(
      'F8 NATIVE-SESSION-AC-002 discard dialog names the count and returns '
      'true only on Log out', (tester) async {
    expect(await _open(tester, () => tester.tap(find.text('Log out'))), isTrue);
  });

  testWidgets('F8 NATIVE-SESSION-AC-002 cancel keeps work: returns false',
      (tester) async {
    expect(await _open(tester, () => tester.tap(find.text('Cancel'))), isFalse);
  });

  testWidgets('F8 NATIVE-SESSION-AC-002 dismissing the dialog returns false',
      (tester) async {
    expect(
      await _open(tester, () => tester.tapAt(const Offset(5, 5))),
      isFalse,
    );
  });
}
