// test/features/sync_repair/fr024_attention_wiring_test.dart
//
// FR-024 (BP-OFFLINE-REPAIR-001) wiring: a 409, 401, timeout or exhausted
// retry budget never deletes the intent; the repair view lists it as visible
// attention with a safe typed next action and the RPO statement. Written,
// not run.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/features/sync_repair/data/sync_repair_scope.dart';
import 'package:brightpath/features/sync_repair/widgets/sync_next_action_label.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';

SyncOperation _op(
  String id, {
  SyncStatus status = SyncStatus.pending,
  String? lastError,
  int? connectivityRetryNotBeforeAt,
}) =>
    SyncOperation(
      id: id,
      type: SyncOperationType.update,
      table: 'attendance_records',
      entityId: 'entity-$id',
      data: {'id': 'entity-$id'},
      tenantId: 'tenant-1',
      organizationId: 'org-a',
      userId: 'user-a',
      status: status,
      lastError: lastError,
      connectivityRetryNotBeforeAt: connectivityRetryNotBeforeAt,
    );

void main() {
  final en = lookupAppLocalizations(const Locale('en'));
  final ops = [
    _op('conflict-409', status: SyncStatus.conflicted),
    _op('auth-401', lastError: kAuthenticationRequiredNote),
    _op('timeout', connectivityRetryNotBeforeAt: 99),
    _op('exhausted', status: SyncStatus.failed),
    _op('fresh'),
  ];

  test('every unresolved class stays listed with its typed next action', () {
    final scope = buildSyncRepairScope(
      operations: ops,
      tenantId: 'tenant-1',
      userId: 'user-a',
      schoolId: 'org-a',
    );
    final byId = {
      for (final item in scope.attention) item.operation.id: item.nextAction,
    };
    expect(byId['conflict-409'], SyncNextAction.reviewConflict);
    expect(byId['auth-401'], SyncNextAction.signInAgain);
    expect(byId['timeout'], SyncNextAction.retryWhenOnline);
    expect(byId['exhausted'], SyncNextAction.copyThenDiscard);
    expect(byId.containsKey('fresh'), isFalse);
    // Building the view preserves every intent (nothing is deleted).
    expect(scope.unsyncedCount, ops.length);
  });

  test('every typed next action has distinct localized copy', () {
    final labels = {
      for (final action in SyncNextAction.values)
        localizedSyncNextAction(en, action),
    };
    expect(labels, hasLength(SyncNextAction.values.length));
  });

  test('the RPO statement claims no recovery of lost bytes', () {
    expect(kUnsyncedDataRpoStatement, contains('cannot be recovered'));
  });
}
