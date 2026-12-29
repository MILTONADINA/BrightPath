// [BP-OFFLINE-CONFLICT-001] FR-020: where keep mine cannot change a submitted
// register, the person is told why in place of the send button.

import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/conflict_resolution_keep_mine.dart'
    show serverVersionUnknownMessage;
import 'package:brightpath/core/offline/conflict_resolution_register.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/shared/widgets/sync_conflict_sheet.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../helpers/fake_secure_storage.dart';
import 'attention_test_helpers.dart';

SyncOperation _register() => SyncOperation(
      id: 'r1',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'register-1',
      data: const {
        'id': 'register-1',
        'date': '2026-07-31',
        'entries': [
          {'student_id': 'student-1', 'status': 'absent'},
        ],
      },
      tenantId: 'tenant-1',
      userId: 'user-1',
      status: SyncStatus.conflicted,
    );

const _submitted = ServerVersion(
  updatedAt: '2026-07-31T08:00:00.000Z',
  record: {
    'status': 'submitted',
    'entries': [
      {'student_id': 'student-1', 'status': 'present'},
    ],
  },
);

final _review =
    find.byKey(const ValueKey('attention-action-reviewConflict-r1'));
final _send = find.byKey(const ValueKey('conflict-keep-mine'));

/// The card shows a spinner while its review is open, so nothing "settles".
Future<void> _openSheet(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(seconds: 1));
}

/// The attention list shows the signed-in school's rows only.
Future<void> _signIn() async {
  final storage = FakeSecureStorage();
  await writeSyncSessionUserFence(storage, 'user-1');
  await writeSyncSessionTenantFence(storage, 'tenant-1');
  await writeSyncSessionOrganizationFence(storage, 'org-1');
  addTearDown(() => clearSyncSessionFence(storage));
}

void main() {
  testWidgets('the review shows why instead of a send button', (tester) async {
    await _signIn();
    final queue = await attentionQueue([_register()]);
    await queue.markConflicted('r1', 'changed', server: _submitted);
    await tester.pumpWidget(attentionApp(queue));
    await tester.pumpAndSettle();

    await tester.tap(_review);
    await _openSheet(tester);

    expect(find.text(registerCorrectionMessage), findsOneWidget);
    expect(_send, findsNothing);
    expect(queue.conflictedCount, 1);
  });

  testWidgets('a register submitted while the review is open says why',
      (tester) async {
    await _signIn();
    final queue = await attentionQueue([_register()]);
    await queue.markConflicted(
      'r1',
      'changed',
      server: const ServerVersion(updatedAt: '2026-07-31T07:00:00.000Z'),
    );
    await tester.pumpWidget(attentionApp(queue));
    await tester.pumpAndSettle();
    await tester.tap(_review);
    await _openSheet(tester);

    await queue.markConflicted('r1', 'changed', server: _submitted);
    await tester.tap(_send);
    await tester.pumpAndSettle();

    expect(find.text(registerCorrectionMessage), findsOneWidget);
    expect(find.textContaining('already updated'), findsNothing);
    expect(queue.pendingCount, 0);
    expect(queue.conflictedCount, 1);
  });

  testWidgets('with no known server version the review says so',
      (tester) async {
    await _signIn();
    final queue = await attentionQueue([_register()]);
    await tester.pumpWidget(attentionApp(queue));
    await tester.pumpAndSettle();

    await tester.tap(_review);
    await _openSheet(tester);

    expect(find.text(serverVersionUnknownMessage), findsOneWidget);
    expect(_send, findsNothing);
    expect(queue.conflictedCount, 1);
  });

  testWidgets('the sync sheet says why keep mine did not apply',
      (tester) async {
    await _signIn();
    final queue = await attentionQueue([_register()]);
    await queue.markConflicted('r1', 'changed', server: _submitted);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SyncConflictSheet(
            conflicts: queue.all,
            onKeepMine: (_) async => SyncConflictResolution.stays,
            onReview: () {},
          ),
        ),
      ),
    );

    await tester.tap(find.text('Keep my changes'));
    await tester.pumpAndSettle();

    expect(find.text(registerCorrectionMessage), findsOneWidget);
    expect(find.textContaining('Nothing was changed'), findsNothing);
  });
}
