// test/features/sync_conflicts/us57_5_conflict_screen_test.dart
//
// US-57.5 — Resolve declared conflicts without erasing evidence. The screen
// shows both versions with an explicit conflict, offers no generic win, says a
// resolution never publishes a grade, and resolves only after confirmation
// through the versioned route. Written, not run.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/sync_conflicts/data/sync_conflict_api.dart';
import 'package:brightpath/features/sync_conflicts/data/sync_conflict_models.dart';
import 'package:brightpath/features/sync_conflicts/screens/sync_conflict_screen.dart';
import 'package:brightpath/features/sync_repair/sync_repair_policy.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';

final _en = lookupAppLocalizations(const Locale('en'));
const _id = '0b9c5f0e-0000-4000-8000-000000000001';

class _FakeConflictApi implements SyncConflictApi {
  _FakeConflictApi(this.view);

  final SyncConflictView? view;
  final sent = <SyncConflictResolutionIntent>[];

  @override
  Future<SyncConflictView?> fetch(String conflictId) async => view;

  @override
  Future<SyncConflictResolveOutcome> resolve(
    SyncConflictResolutionIntent intent,
  ) async {
    sent.add(intent);
    return SyncConflictResolveOutcome.resolved;
  }
}

SyncConflictView _view() => SyncConflictView.tryParse({
      'conflict_id': _id,
      'conflict_class': 'NONCOMMUTATIVE_EDIT',
      'authored_version': {'score': 71},
      'server_version': {'score': 64},
      'state': 'OPEN',
      'resolution_version': 1,
      'resolutions': const <Object>[],
    })!;

Widget _host(_FakeConflictApi api, SyncRepairPolicy policy) => ProviderScope(
      overrides: [
        syncConflictApiProvider.overrideWithValue(api),
        syncRepairPolicyProvider.overrideWithValue(policy),
      ],
      child: const MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: SyncConflictScreen(conflictId: _id),
      ),
    );

void main() {
  group('US-57.5 conflict screen', () {
    testWidgets('shows both versions and an explicit open conflict',
        (tester) async {
      await tester.pumpWidget(
        _host(_FakeConflictApi(_view()), SyncRepairPolicy.denyAll),
      );
      await tester.pumpAndSettle();
      expect(find.text(_en.syncConflictStateOpen), findsOneWidget);
      expect(find.byKey(const ValueKey('conflict-authored-version')),
          findsOneWidget,);
      expect(find.byKey(const ValueKey('conflict-server-version')),
          findsOneWidget,);
      expect(find.textContaining('71'), findsOneWidget);
      expect(find.textContaining('64'), findsOneWidget);
      expect(find.byKey(const ValueKey('conflict-no-grade-publish')),
          findsOneWidget,);
    });

    testWidgets('deny by default: no resolve action is offered',
        (tester) async {
      final api = _FakeConflictApi(_view());
      await tester.pumpWidget(_host(api, SyncRepairPolicy.denyAll));
      await tester.pumpAndSettle();
      expect(find.text(_en.syncActionNotEnabled), findsOneWidget);
      expect(find.text(_en.syncConflictApplyAuthored), findsNothing);
      expect(api.sent, isEmpty);
    });

    testWidgets('resolution needs confirmation and names the version',
        (tester) async {
      final api = _FakeConflictApi(_view());
      await tester.pumpWidget(
        _host(api, const SyncRepairPolicy(resolveConflicts: true)),
      );
      await tester.pumpAndSettle();
      await tester
          .tap(find.byKey(const ValueKey('conflict-action-APPLY_AUTHORED')));
      await tester.pumpAndSettle();
      expect(find.text(_en.syncConflictConfirmTitle), findsOneWidget);
      expect(api.sent, isEmpty, reason: 'nothing is sent before confirmation');
      await tester.tap(
          find.widgetWithText(FilledButton, _en.syncConflictApplyAuthored),);
      await tester.pumpAndSettle();
      expect(api.sent.single.resolutionVersion, 1);
      expect(api.sent.single.action, SyncConflictAction.applyAuthored);
    });

    testWidgets('a missing conflict reads not found', (tester) async {
      await tester.pumpWidget(
        _host(_FakeConflictApi(null), SyncRepairPolicy.denyAll),
      );
      await tester.pumpAndSettle();
      expect(find.text(_en.syncConflictNotFound), findsOneWidget);
    });
  });
}
