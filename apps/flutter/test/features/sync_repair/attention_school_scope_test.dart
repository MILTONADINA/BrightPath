// test/features/sync_repair/attention_school_scope_test.dart
//
// "Needs attention" shows only the signed-in school's rows (feature 41 FR-009,
// local custody screens), so it can be opened without a capability.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/features/offline_attention/offline_attention_provider.dart';

import '../../helpers/fake_secure_storage.dart';

SyncOperation _conflicted(String id, String school) => SyncOperation(
      id: id,
      type: SyncOperationType.update,
      table: 'grades',
      entityId: 'entity-$id',
      tenantId: 'tenant-1',
      organizationId: school,
      userId: 'user-a',
      status: SyncStatus.conflicted,
      data: const {'marks_obtained': 88},
    );

/// The same teacher's conflicted rows of two schools, and one with no school.
final _rows = <SyncOperation>[
  _conflicted('this-school', 'org-a'),
  _conflicted('other-school', 'org-b'),
  _conflicted('no-school', ''),
];

Future<void> _signIn({String? school}) async {
  final storage = FakeSecureStorage();
  await writeSyncSessionUserFence(storage, 'user-a');
  await writeSyncSessionTenantFence(storage, 'tenant-1');
  await writeSyncSessionOrganizationFence(storage, school);
  addTearDown(() => clearSyncSessionFence(storage));
}

OfflineAttentionSnapshot _snapshot() => buildAttentionSnapshot(
      _rows,
      scopeKnown: true,
      userId: SyncSessionFence.userId,
      tenantId: SyncSessionFence.tenantId,
    );

/// The rows listed as the school's work.
Set<String> _shown() => _snapshot().operations.keys.toSet();

/// The rows listed apart, as matching no school.
Set<String> _apart() => {for (final op in _snapshot().unmatched) op.id};

void main() {
  test(
      'only the signed-in school is listed as its work; a row with no school '
      'is listed apart', () async {
    await _signIn(school: 'org-a');
    expect(_shown(), {'this-school'});
    expect(_apart(), {'no-school'});

    await _signIn(school: 'org-b');
    expect(_shown(), {'other-school'});
    expect(_apart(), {'no-school'});
  });

  test(
      'a session with no school is shown no school work, only its own '
      'school-less row, apart', () async {
    await _signIn(school: null);
    expect(_shown(), isEmpty);
    expect(_apart(), {'no-school'});
  });
}
