import 'dart:ui' show Locale;

import '../../l10n/app_localizations_generated/l10n/app_localizations_sync.dart';
import '../auth/sync_session_fence.dart';
import 'native_operation_catalogue.dart';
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

/// Whether an online action is sent with no journal entry: its operation is in
/// the native catalogue and the signed-in person, whose record it is, has no
/// school (feature 27 FR-005). Everything else takes the journal, which refuses
/// an uncatalogued operation, another owner's record and a session that is
/// still restoring.
bool sendsWithoutJournal(SyncOperation operation) {
  if (catalogueOperationIdOf(operation) == null ||
      operation.organizationId.isNotEmpty ||
      !SyncSessionFence.hasKnownSessionScope) {
    return false;
  }
  final school = SyncSessionFence.organizationId;
  return (school == null || school.isEmpty) &&
      operation.userId == SyncSessionFence.userId &&
      operation.tenantId == SyncSessionFence.tenantId;
}

/// The English of `syncNotSentNothingSaved`, for a result made outside a
/// widget; a widget shows the key itself.
String get notSentNothingSaved =>
    lookupSyncLocalizations(const Locale('en')).syncNotSentNothingSaved;

/// A row of this person and tenant that was written with no school.
bool isUnmatchedRow(SyncOperation op, String? userId, String? tenantId) =>
    op.organizationId.isEmpty &&
    op.status != SyncStatus.committed &&
    userId != null &&
    tenantId != null &&
    op.userId == userId &&
    op.tenantId == tenantId;
