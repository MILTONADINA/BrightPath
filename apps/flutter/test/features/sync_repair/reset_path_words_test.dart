// test/features/sync_repair/reset_path_words_test.dart
//
// The banner's and the reset warning's words come from the app localisation.
// Every one is marked here, so a hard-coded English string is visible.

import 'package:material_ui/material_ui.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/app_root.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import 'package:brightpath/core/realtime/event_feed_lifecycle.dart';
import 'package:brightpath/core/realtime/event_feed_provider.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/features/offline_preload/providers/offline_preload_providers.dart';
import 'package:brightpath/startup_recovery.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations_en.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations_sync_en.dart';
import 'package:brightpath/l10n/sync/sync_l10n.dart';

import 'conflict_exit_host.dart' show emptyQueue;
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

  testWidgets('the app root offers the sync words where its screens are',
      (tester) async {
    final queue = await emptyQueue();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          routerProvider.overrideWith(
            (ref) => GoRouter(
              routes: [
                GoRoute(path: '/', builder: (_, __) => const SizedBox()),
              ],
            ),
          ),
          partitionFenceSyncProvider.overrideWith((ref) async => null),
          durableEventFeedProvider.overrideWith((ref) => null),
          syncQueueProvider.overrideWithValue(queue),
          isOnlineProvider.overrideWithValue(true),
        ],
        child: const BrightPathApp(),
      ),
    );
    await tester.pump();

    final context = tester.element(find.byType(EventFeedLifecycle));
    expect(_syncWordsAt(context), isNotNull);
  });

  testWidgets('the startup recovery app offers them too', (tester) async {
    await tester.pumpWidget(StartupRecovery(onRetry: () async {}));
    await tester.pumpAndSettle();

    expect(_syncWordsAt(tester.element(find.byType(Scaffold))), isNotNull);
  });
}

/// The registered sync words at [context]; null when the app registers none
/// there, where a widget would fall back to English.
SyncLocalizations? _syncWordsAt(BuildContext context) =>
    Localizations.of<SyncLocalizations>(context, SyncLocalizations);
