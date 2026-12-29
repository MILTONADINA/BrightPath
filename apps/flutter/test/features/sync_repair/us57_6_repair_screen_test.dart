// test/features/sync_repair/us57_6_repair_screen_test.dart
//
// US-57.6 — Repair local state and show honest sync status. The repair screen
// discloses the unsynced count, the recovery point and the RPO statement,
// reports another principal's intents only as locked, lists attention with a
// typed next action, and warns accessibly before a destructive reset.
// Written, not run.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import 'package:brightpath/features/sync_repair/data/sync_repair_api.dart';
import 'package:brightpath/features/sync_repair/data/sync_repair_scope.dart';
import 'package:brightpath/features/sync_repair/providers/sync_repair_providers.dart';
import 'package:brightpath/features/sync_repair/screens/sync_repair_screen.dart';
import 'package:brightpath/features/sync_repair/sync_repair_policy.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';

import '../../helpers/fake_auth_notifier.dart';
import 'reset_path_host.dart' show mixedQueue;

final _en = lookupAppLocalizations(const Locale('en'));

class _FakeRepairApi implements SyncRepairApi {
  final sent = <SyncRepairIntent>[];

  @override
  Future<SyncRepairAdvisory?> acknowledge(SyncRepairIntent intent) async {
    sent.add(intent);
    return null;
  }
}

SyncOperation _op(String id, String userId, SyncStatus status) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'grades',
      entityId: 'entity-$id',
      data: {'id': 'entity-$id'},
      tenantId: 'tenant-1',
      organizationId: 'org-a',
      userId: userId,
      status: status,
      timestamp: 1700000000000,
    );

SyncRepairScope _scope() => buildSyncRepairScope(
      operations: [
        _op('own-failed', 'user-a', SyncStatus.failed),
        _op('own-conflict', 'user-a', SyncStatus.conflicted),
        _op('foreign', 'user-b', SyncStatus.pending),
      ],
      tenantId: 'tenant-1',
      userId: 'user-a',
      schoolId: 'org-a',
    );

Widget _host(
  SyncRepairPolicy policy,
  _FakeRepairApi api, {
  SyncQueueManager? queue,
}) =>
    ProviderScope(
      overrides: [
        if (queue != null) syncQueueProvider.overrideWithValue(queue),
        authProvider.overrideWith(
          () => FakeAuthNotifier(
            fakeUserId: 'user-a',
            fakeOrganizationId: 'org-a',
          ),
        ),
        syncRepairScopeProvider.overrideWithValue(_scope()),
        syncRepairPolicyProvider.overrideWithValue(policy),
        syncRepairApiProvider.overrideWithValue(api),
      ],
      child: const MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: SyncRepairScreen(),
      ),
    );

void main() {
  group('US-57.6 repair screen', () {
    testWidgets('discloses unsynced count, recovery point and RPO',
        (tester) async {
      await tester
          .pumpWidget(_host(SyncRepairPolicy.denyAll, _FakeRepairApi()));
      expect(find.text(_en.syncRepairUnsyncedCount(2)), findsOneWidget);
      expect(
        find.byKey(const ValueKey('repair-recovery-point')),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey('repair-rpo-statement')),
        findsOneWidget,
      );
      expect(find.text(_en.syncRepairLocked(1)), findsOneWidget);
    });

    testWidgets('attention items show a typed next action, not a delete',
        (tester) async {
      await tester
          .pumpWidget(_host(SyncRepairPolicy.denyAll, _FakeRepairApi()));
      expect(find.text(_en.syncNextCopyThenDiscard), findsOneWidget);
      expect(find.text(_en.syncNextReviewConflict), findsOneWidget);
    });

    testWidgets('deny by default: no export, quarantine or reset',
        (tester) async {
      await tester
          .pumpWidget(_host(SyncRepairPolicy.denyAll, _FakeRepairApi()));
      expect(find.text(_en.syncActionNotEnabled), findsOneWidget);
      expect(find.byKey(const ValueKey('repair-reset')), findsNothing);
      expect(find.byKey(const ValueKey('repair-export')), findsNothing);
      expect(find.byKey(const ValueKey('repair-quarantine')), findsNothing);
    });

    testWidgets('reset warns accessibly and cancel sends nothing',
        (tester) async {
      final handle = tester.ensureSemantics();
      final api = _FakeRepairApi();
      await tester.pumpWidget(
        _host(const SyncRepairPolicy(resetFailed: true), api),
      );
      await tester.tap(find.byKey(const ValueKey('repair-reset')));
      await tester.pumpAndSettle();
      expect(find.text(_en.syncRepairResetWarningTitle), findsWidgets);
      expect(
        find.bySemanticsLabel(RegExp('Warning: deleting permanently removes')),
        findsOneWidget,
      );
      await tester.tap(find.text(_en.syncRepairCancel));
      await tester.pumpAndSettle();
      expect(api.sent, isEmpty);
      handle.dispose();
    });

    testWidgets('an unacknowledged reset deletes nothing and says so',
        (tester) async {
      final api = _FakeRepairApi();
      await tester.pumpWidget(
        _host(
          const SyncRepairPolicy(resetFailed: true),
          api,
          queue: await mixedQueue(),
        ),
      );
      await tester.tap(find.byKey(const ValueKey('repair-reset')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(_en.syncRepairResetConfirm));
      await tester.pumpAndSettle();
      expect(api.sent, hasLength(1));
      expect(find.text(_en.syncRepairAdvisoryFailed), findsOneWidget);
    });
  });
}
