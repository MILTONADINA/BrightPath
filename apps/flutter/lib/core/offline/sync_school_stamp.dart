import '../auth/sync_session_fence.dart';
import 'sync_operation.dart';

const syncSchoolUnconfirmedMessage =
    'Nothing was saved on this phone: your school could not be confirmed. '
    'Sign in again, or ask your school to check your account.';

/// A record refused at creation (feature 27 FR-005, school binding).
class SyncSchoolUnconfirmed extends StateError {
  SyncSchoolUnconfirmed() : super(syncSchoolUnconfirmedMessage);
}

/// Binds a new record to its school before the queue stores it.
///
/// The signed-in school is stamped only on a record of the signed-in person
/// and tenant. An unpublished fence is the mode before auth runs, which only
/// tests reach: the app marks the fence before its first frame.
SyncOperation stampOperationSchool(SyncOperation operation) {
  if (operation.organizationId.isNotEmpty ||
      !SyncSessionFence.hasKnownSessionScope) {
    return operation;
  }
  final school = SyncSessionFence.organizationId;
  if (school == null ||
      school.isEmpty ||
      operation.userId != SyncSessionFence.userId ||
      operation.tenantId != SyncSessionFence.tenantId) {
    throw SyncSchoolUnconfirmed();
  }
  return operation.copyWith(organizationId: school);
}

/// A row of this person and tenant that was written with no school.
bool isUnmatchedRow(SyncOperation op, String? userId, String? tenantId) =>
    op.organizationId.isEmpty &&
    op.status != SyncStatus.committed &&
    userId != null &&
    tenantId != null &&
    op.userId == userId &&
    op.tenantId == tenantId;
