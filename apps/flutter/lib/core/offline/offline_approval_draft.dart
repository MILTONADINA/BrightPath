import 'sync_operation.dart';

/// Queue table for offline approval drafts (FR-022, BP-OFFLINE-APPROVAL-DRAFT-001).
/// An approval captured offline is a draft: it is retained on the device and
/// is never replayed automatically on reconnect.
const kApprovalDraftTable = 'approval_drafts';

/// Builds a draft that records the policy and state versions in force when the
/// approver decided offline. Those versions are the fresh-state baseline that a
/// later review compares against.
SyncOperation approvalDraftOperation({
  required String id,
  required String tenantId,
  required String userId,
  required String approvalId,
  required String policyVersion,
  required String stateVersion,
  Map<String, dynamic> payload = const {},
}) {
  return SyncOperation(
    id: id,
    type: SyncOperationType.create,
    table: kApprovalDraftTable,
    entityId: approvalId,
    data: {
      ...payload,
      'policy_version': policyVersion,
      'state_version': stateVersion,
    },
    tenantId: tenantId,
    userId: userId,
  );
}

bool isApprovalDraft(SyncOperation op) => op.table == kApprovalDraftTable;

enum ApprovalDraftReview {
  /// Policy or state changed since the draft was captured. Stays a draft.
  changedAuthority,

  /// Policy and state are unchanged, but an explicit review is still required
  /// before any commit. Stays a draft.
  reviewRequired,
}

/// Classifies a retained draft against the current policy and state. The
/// result is never a commit. Operation-specific authority and a fresh-state
/// review run in the explicit review path, not in the drain.
ApprovalDraftReview approvalDraftReview(
  SyncOperation op, {
  required String currentPolicyVersion,
  required String currentStateVersion,
}) {
  final changed = op.data['policy_version'] != currentPolicyVersion ||
      op.data['state_version'] != currentStateVersion;
  return changed
      ? ApprovalDraftReview.changedAuthority
      : ApprovalDraftReview.reviewRequired;
}
