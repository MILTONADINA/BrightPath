// test/features/sync_repair/attention_school_scope_test.dart
//
// "Needs attention" shows only the signed-in school's rows (feature 41 FR-009,
// local custody screens), so it can be opened without a capability.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/features/offline_attention/offline_attention_provider.dart';

import '../../helpers/fake_secure_storage.dart';
import 'conflict_exit_host.dart' show conflictedOp;

/// The same teacher's conflicted rows of two schools, and one with no school.
final _rows = <SyncOperation>[
  conflictedOp('this-school'),
  conflictedOp('other-school', schoolId: 'org-b'),
  conflictedOp('no-school', schoolId: ''),
];

Future<void> _signIn({String? school}) async {
  final storage = FakeSecureStorage();
  await writeSyncSessionUserFence(storage, 'user-a');
  await writeSyncSessionTenantFence(storage, 'tenant-1');
  await writeSyncSessionOrganizationFence(storage, school);
  addTearDown(() => clearSyncSessionFence(storage));
}

Set<String> _shown() => buildAttentionSnapshot(
      _rows,
      scopeKnown: true,
      userId: SyncSessionFence.userId,
      tenantId: SyncSessionFence.tenantId,
    ).operations.keys.toSet();

void main() {
  test('only the signed-in school is listed; a row with no school is not',
      () async {
    await _signIn(school: 'org-a');
    expect(_shown(), {'this-school'});

    await _signIn(school: 'org-b');
    expect(_shown(), {'other-school'});
  });

  test('a session with no school is shown nothing', () async {
    await _signIn(school: null);
    expect(_shown(), isEmpty);
  });
}
