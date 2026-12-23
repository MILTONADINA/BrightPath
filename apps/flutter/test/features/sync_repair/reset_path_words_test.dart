// test/features/sync_repair/reset_path_words_test.dart
//
// The banner's and the reset warning's words come from the app localisation.
// Every one is marked here, so a hard-coded English string is visible.

import 'package:material_ui/material_ui.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations_en.dart';

import 'reset_path_host.dart';

class _Marked extends AppLocalizationsEn {
  @override
  String syncBannerFailedCount(int count) => '[failed $count]';
  @override
  String get syncBannerDismiss => '[dismiss]';
  @override
  String get syncBannerReviewSemantics => '[review changes]';
  @override
  String get syncStatusReview => '[review]';
  @override
  String get syncBannerCopy => '[copy]';
  @override
  String get retry => '[retry]';
  @override
  String get syncBannerDiscard => '[discard]';
  @override
  String get syncBannerCopied => '[copied]';
  @override
  String syncResetWarningLoss(int count) => '[loss $count]';
  @override
  String syncResetWarningKept(int count) => '[kept $count]';
  @override
  String get syncResetWarningCopyFirst => '[copy first]';
  @override
  String get syncRepairRpoStatement => '[rpo]';
}

class _MarkedDelegate extends LocalizationsDelegate<AppLocalizations> {
  const _MarkedDelegate();

  @override
  bool isSupported(Locale locale) => true;

  @override
  Future<AppLocalizations> load(Locale locale) =>
      SynchronousFuture<AppLocalizations>(_Marked());

  @override
  bool shouldReload(_MarkedDelegate old) => false;
}

void main() {
  testWidgets('the banner and the reset warning use the app localisation',
      (tester) async {
    captureClipboard();
    await pumpBannerApp(
      tester,
      queue: await mixedQueue(),
      server: AdvisoryServer(),
      delegates: const [
        _MarkedDelegate(),
        ...AppLocalizations.localizationsDelegates,
      ],
    );

    for (final word in [
      '[failed 1]',
      '[review]',
      '[copy]',
      '[retry]',
      '[discard]',
    ]) {
      expect(find.text(word), findsOneWidget, reason: word);
    }
    expect(find.byTooltip('[dismiss]'), findsOneWidget);
    expect(
      find.byWidgetPredicate(
        (widget) =>
            widget is Text && widget.semanticsLabel == '[review changes]',
      ),
      findsOneWidget,
    );

    await tester.tap(find.text('[copy]'));
    await tester.pumpAndSettle();
    expectAnnounced(find.text('[copied]'));
    await drainMessages(tester);

    await tester.tap(find.text('[discard]'));
    await tester.pumpAndSettle();
    expect(find.text('[rpo]'), findsOneWidget);
    await openResetWarning(tester);
    expect(
      find.text('[loss 1] [kept 1] [copy first]\n\n[rpo]'),
      findsOneWidget,
    );
  });

  test('the English recovery statement is the one the advisory discloses', () {
    // The server is sent the constant as what the user was shown.
    expect(
      AppLocalizationsEn().syncRepairRpoStatement,
      kUnsyncedDataRpoStatement,
    );
  });
}
