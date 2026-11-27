import 'package:flutter/foundation.dart';

import 'sync_attendance_commit.dart' show attendanceConfiguredCommitTable;
import 'sync_operation.dart';
import 'sync_replay_actions.dart';

/// Closed map from every native offline record kind to its catalogue
/// operation id (feature 27 FR-003, FR-005; BP-NATIVE-OFFLINE-BOUNDARY-001).
///
/// The ids are working labels, in the same form as
/// `paymentSettlementOperationId`, until LB-09 assigns catalogue ids. The map
/// is closed: a record kind that is not listed here has no catalogue
/// operation, so it can never be admitted, queued or stored. Listing a kind
/// here admits nothing; admission comes only from the release profile
/// (`NativeOfflineBoundary`), which admits no operation in V1.
abstract final class NativeCatalogueOperation {
  static const attendanceCommit = 'attendance.capture.commit';
  static const gradeRecord = 'grade.entry.record';
  static const clinicVisitRecord = 'clinic.visit.record';
  static const securityRoundRecord = 'security.round.record';
  static const securityIncidentReport = 'security.incident.report';
  static const conversationStart = 'messaging.conversation.start';
  static const messageSend = 'messaging.message.send';
  static const fileUploadTransfer = 'file.upload.transfer';

  /// Feature 31 configured-session commit (generated
  /// `AttendanceConfiguredCommitController_commit` body). Working label: no
  /// catalogue id is assigned yet and no profile admits it (deny-by-default).
  static const attendanceConfiguredCommit =
      'attendance.configured_session.commit';
}

/// One record kind: the sync table, the operation type and, for the shared
/// `messages` table, the offline action discriminator (null = plain send).
@immutable
class NativeCatalogueEntry {
  const NativeCatalogueEntry({
    required this.catalogueOperationId,
    required this.table,
    required this.type,
    this.offlineAction,
  });

  final String catalogueOperationId;
  final String table;
  final SyncOperationType type;
  final String? offlineAction;
}

/// Every record kind the native queue knows. Updates and deletes are absent,
/// so they are denied.
const List<NativeCatalogueEntry> nativeOperationCatalogue = [
  NativeCatalogueEntry(
    catalogueOperationId: NativeCatalogueOperation.attendanceCommit,
    table: 'attendance_records',
    type: SyncOperationType.create,
  ),
  NativeCatalogueEntry(
    catalogueOperationId: NativeCatalogueOperation.gradeRecord,
    table: 'grades',
    type: SyncOperationType.create,
  ),
  NativeCatalogueEntry(
    catalogueOperationId: NativeCatalogueOperation.clinicVisitRecord,
    table: 'clinic_visits',
    type: SyncOperationType.create,
  ),
  NativeCatalogueEntry(
    catalogueOperationId: NativeCatalogueOperation.securityRoundRecord,
    table: 'security_rounds',
    type: SyncOperationType.create,
  ),
  NativeCatalogueEntry(
    catalogueOperationId: NativeCatalogueOperation.securityIncidentReport,
    table: 'messages',
    type: SyncOperationType.create,
    offlineAction: createSecurityIncidentOfflineAction,
  ),
  NativeCatalogueEntry(
    catalogueOperationId: NativeCatalogueOperation.conversationStart,
    table: 'messages',
    type: SyncOperationType.create,
    offlineAction: createConversationOfflineAction,
  ),
  NativeCatalogueEntry(
    catalogueOperationId: NativeCatalogueOperation.messageSend,
    table: 'messages',
    type: SyncOperationType.create,
  ),
  NativeCatalogueEntry(
    catalogueOperationId: NativeCatalogueOperation.fileUploadTransfer,
    table: 'file_uploads',
    type: SyncOperationType.create,
  ),
  NativeCatalogueEntry(
    catalogueOperationId: NativeCatalogueOperation.attendanceConfiguredCommit,
    table: attendanceConfiguredCommitTable,
    type: SyncOperationType.create,
  ),
];

/// The catalogue entry of a catalogue operation id, or null when unknown.
NativeCatalogueEntry? catalogueEntryFor(String catalogueOperationId) {
  for (final entry in nativeOperationCatalogue) {
    if (entry.catalogueOperationId == catalogueOperationId) return entry;
  }
  return null;
}

/// The catalogue operation id of [table]/[type]/[offlineAction]; null when the
/// kind is not in the closed map (denied).
String? catalogueOperationIdFor({
  required String table,
  required SyncOperationType type,
  String? offlineAction,
}) {
  for (final entry in nativeOperationCatalogue) {
    if (entry.table == table &&
        entry.type == type &&
        entry.offlineAction == offlineAction) {
      return entry.catalogueOperationId;
    }
  }
  return null;
}

/// The catalogue operation id of a queued [operation]; null means denied.
String? catalogueOperationIdOf(SyncOperation operation) {
  final action = operation.data[offlineActionKey];
  if (action != null && action is! String) return null;
  return catalogueOperationIdFor(
    table: operation.table,
    type: operation.type,
    offlineAction: action as String?,
  );
}

/// All catalogue operation ids, sorted (inventory and tests).
List<String> nativeCatalogueOperationIds() {
  final ids = [
    for (final entry in nativeOperationCatalogue) entry.catalogueOperationId,
  ];
  return ids..sort();
}
