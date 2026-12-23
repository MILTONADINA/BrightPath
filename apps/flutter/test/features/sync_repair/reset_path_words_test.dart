// INV-VERIFY-024-CLASS: Enumerates every Dart file under lib that registers the main localisation delegate and asserts each registers the sync one.
// test/features/sync_repair/reset_path_words_test.dart
//
// The banner's and the reset warning's words come from the app localisation.
// Every one is marked here, so a hard-coded English string is visible.

import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations_en.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations_sync_en.dart';
import 'package:brightpath/l10n/sync/sync_l10n.dart';

import 'reset_path_host.dart';

class _Marked extends AppLocalizationsEn {
  @override
  String get syncStatusReview => '[review]';
  @override
  String get retry => '[retry]';
}

class _MarkedSync extends SyncLocalizationsEn {
  @override
  String syncBannerFailedCount(int count) => '[failed $count]';
  @override
  String get syncBannerDismiss => '[dismiss]';
  @override
  String get syncBannerReviewSemantics => '[review changes]';
  @override
  String get syncBannerCopy => '[copy]';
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

class _Fixed<T> extends LocalizationsDelegate<T> {
  const _Fixed(this.value);

  final T value;

  @override
  bool isSupported(Locale locale) => true;

  @override
  Future<T> load(Locale locale) => SynchronousFuture<T>(value);

  @override
  bool shouldReload(_Fixed<T> old) => false;
}

void main() {
  testWidgets('the banner and the reset warning use the app localisation',
      (tester) async {
    captureClipboard();
    await pumpBannerApp(
      tester,
      queue: await mixedQueue(),
      server: AdvisoryServer(),
      delegates: [
        _Fixed<AppLocalizations>(_Marked()),
        _Fixed<SyncLocalizations>(_MarkedSync()),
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
      SyncLocalizationsEn().syncRepairRpoStatement,
      kUnsyncedDataRpoStatement,
    );
  });

  test('every app registration of the main delegate registers the sync one',
      () {
    final productionSources = Directory('lib').listSync(recursive: true);
    final registering = [
      for (final file in productionSources)
        if (file is File &&
            file.path.endsWith('.dart') &&
            !file.path.contains('app_localizations_generated') &&
            file.readAsStringSync().contains('  AppLocalizations.delegate,'))
          file,
    ];
    expect(registering, hasLength(greaterThan(1)));
    for (final file in registering) {
      expect(
        file.readAsStringSync(),
        contains('SyncLocalizations.delegate,'),
        reason: file.path,
      );
    }
  });
}
