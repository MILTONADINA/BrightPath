// test/core/offline/fr022_offline_approval_draft_test.dart
//
// FR-022 (BP-OFFLINE-APPROVAL-DRAFT-001): an approval decided offline is a
// retained draft. It is never auto-committed on reconnect, and a generic drain
// never replays it under the bypassed operation authority.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/offline_approval_draft.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import 'sync_service_test_helpers.dart';

void main() {
  SyncOperation draft({String id = 'draft-1'}) => approvalDraftOperation(
        id: id,
        tenantId: 'tenant-1',
        userId: 'user-1',
        approvalId: 'approval-42',
        policyVersion: 'policy-v3',
        stateVersion: 'state-v9',
        payload: const {'decision': 'approve'},
      );

  group('FR-022 offline approval draft', () {
    test('a draft is retained and never replayed by the drain', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([draft()]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();

      expect(processed, 0);
      expect(api.calls, isEmpty);
      expect(queue.all.single.id, 'draft-1');
      expect(queue.all.single.status, SyncStatus.pending);
      expect(queue.all.single.table, kApprovalDraftTable);
    });

    test('reconnect does not auto-commit a draft', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([draft()]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue(connectivityRestored: true);
      await service.processQueue(force: true);

      expect(api.calls, isEmpty);
      expect(queue.all.single.status, SyncStatus.pending);
    });

    test('the draft holds back only itself; ordinary work still drains',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([
        draft(),
        makeOp(id: 'grade-1', type: SyncOperationType.create),
      ]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();

      expect(processed, 1);
      expect(api.calls, ['POST /sync/record/grades']);
      expect(queue.all.map((op) => op.id), ['draft-1']);
    });

    test('a changed policy or state is reported as changed authority', () {
      final op = draft();
      expect(
        approvalDraftReview(
          op,
          currentPolicyVersion: 'policy-v4',
          currentStateVersion: 'state-v9',
        ),
        ApprovalDraftReview.changedAuthority,
      );
      expect(
        approvalDraftReview(
          op,
          currentPolicyVersion: 'policy-v3',
          currentStateVersion: 'state-v10',
        ),
        ApprovalDraftReview.changedAuthority,
      );
    });

    test('unchanged policy and state still require explicit review', () {
      expect(
        approvalDraftReview(
          draft(),
          currentPolicyVersion: 'policy-v3',
          currentStateVersion: 'state-v9',
        ),
        ApprovalDraftReview.reviewRequired,
      );
    });
  });
}
