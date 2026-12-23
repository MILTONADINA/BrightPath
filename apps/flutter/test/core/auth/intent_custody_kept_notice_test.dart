// ADR-012 7.1, criterion AC5: when unsent work cannot be counted, the person
// is told in plain words that it stays on this phone before they sign out.
import 'package:brightpath/core/auth/unsynced_intent_count.dart';
import 'package:brightpath/features/auth/widgets/logout_prompt.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

const _notice = 'We could not check for work that has not been sent. If you '
    'sign out, that work is kept on this phone. It is not deleted.';

Future<bool? Function()> _ask(WidgetTester tester) async {
  bool? result;
  await tester.pumpWidget(
    ProviderScope(
      child: MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Consumer(
          builder: (context, ref, _) => TextButton(
            onPressed: () async {
              result = await logoutPromptFor(context, ref)(
                UnsyncedIntentCount.unreadable,
              );
            },
            child: const Text('open'),
          ),
        ),
      ),
    ),
  );
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
  return () => result;
}

void main() {
  testWidgets(
      'ADR-012 7.1 intent custody AC5: the notice says unsent work is kept and '
      'shows no count; Log out goes on', (tester) async {
    final result = await _ask(tester);
    expect(find.text(_notice), findsOneWidget);
    expect(find.textContaining('unsynced changes'), findsNothing);
    expect(find.text('Sync first'), findsNothing);

    await tester.tap(find.text('Log out'));
    await tester.pumpAndSettle();
    expect(result(), isTrue);
  });

  testWidgets(
      'ADR-012 7.1 intent custody AC5: Cancel on the notice keeps the session',
      (tester) async {
    final result = await _ask(tester);
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(result(), isFalse);
  });
}
