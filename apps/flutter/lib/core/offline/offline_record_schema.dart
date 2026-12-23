import 'package:brightpath_mobile_api/brightpath_mobile_api.dart'
    show CommitMarkDtoStatusEnum;

import 'native_operation_catalogue.dart';
import 'sync_replay_actions.dart';

/// Value kind of one allowlisted offline record field (feature 27 FR-005).
enum OfflineFieldKind {
  text,
  number,
  integer,
  flag,
  textList,

  /// `[{student_id, status}]` attendance marks; nothing else.
  attendanceEntries,

  /// A string, number or flag (protocol checkpoints of a byte transfer).
  scalar,

  /// Non-empty `[{learner_id, status}]` of the generated `CommitMarkDto`;
  /// status must be a generated `CommitMarkDtoStatusEnum` wire value.
  configuredCommitMarks,
}

/// The allowlisted fields of one catalogue operation's record.
class OfflineRecordSchema {
  const OfflineRecordSchema({required this.required, this.optional = const {}});

  final Map<String, OfflineFieldKind> required;
  final Map<String, OfflineFieldKind> optional;

  OfflineFieldKind? kindOf(String field) =>
      required[field] ?? optional[field] ?? _conflictFields[field];
}

/// Conflict bookkeeping every record may carry (base version and tombstone).
const _conflictFields = <String, OfflineFieldKind>{
  '_base_updated_at': OfflineFieldKind.text,
  '_version': OfflineFieldKind.integer,
  '_tombstone_token': OfflineFieldKind.text,
  '_conflict_id': OfflineFieldKind.text,
};

const offlinePureAppendTables = <String>{'security_round_observations'};

const _t = OfflineFieldKind.text;
const _n = OfflineFieldKind.number;
const _i = OfflineFieldKind.integer;
const _f = OfflineFieldKind.flag;
const _s = OfflineFieldKind.scalar;

/// The allowlist, one schema per catalogue operation. Keys mirror the backend
/// single-record sync DTOs that `SyncPayloads` / `SyncFieldPayloads` build.
/// Hand-declared until the BPB-API-SYNC generator emits it; an operation
/// without a schema here cannot form a record. No field may carry a request
/// header, a raw body or a provider token.
const Map<String, OfflineRecordSchema> offlineRecordSchemas = {
  NativeCatalogueOperation.attendanceCommit: OfflineRecordSchema(
    required: {
      'id': _t,
      'class_id': _t,
      'date': _t,
      'entries': OfflineFieldKind.attendanceEntries,
    },
    optional: {'status': _t, 'notes': _t},
  ),
  NativeCatalogueOperation.gradeRecord: OfflineRecordSchema(
    required: {
      'id': _t,
      'student_id': _t,
      'subject_id': _t,
      'assessment_id': _t,
      'class_section_id': _t,
      'term_id': _t,
      'marks_obtained': _n,
      'max_marks': _i,
    },
    optional: {
      'letter_grade': _t,
      'points': _n,
      'remarks': _t,
      '_client_intent': _t,
      '_client_created_at': _t,
    },
  ),
  NativeCatalogueOperation.clinicVisitRecord: OfflineRecordSchema(
    required: {'id': _t, 'student_id': _t, 'complaint': _t},
    optional: {
      'visit_date': _t,
      'visit_time': _t,
      'diagnosis': _t,
      'treatment': _t,
      'prescription': _t,
      'temperature': _n,
      'blood_pressure': _t,
      'weight': _n,
      'referred_to': _t,
      'return_to_class': _f,
      'notes': _t,
      'status': _t,
    },
  ),
  NativeCatalogueOperation.securityRoundRecord: OfflineRecordSchema(
    required: {'id': _t, 'checkpoint': _t},
    optional: {'round_time': _t, 'status': _t, 'notes': _t},
  ),
  NativeCatalogueOperation.securityIncidentReport: OfflineRecordSchema(
    required: {offlineActionKey: _t, 'id': _t},
    optional: {
      'incident_type': _t,
      'title': _t,
      'description': _t,
      'location': _t,
      'severity': _t,
      'occurred_at': _t,
      'action_taken': _t,
    },
  ),
  NativeCatalogueOperation.conversationStart: OfflineRecordSchema(
    required: {
      offlineActionKey: _t,
      'participantIds': OfflineFieldKind.textList,
      'type': _t,
    },
  ),
  NativeCatalogueOperation.messageSend: OfflineRecordSchema(
    required: {
      'conversationId': _t,
      'content': _t,
      'clientMessageId': _t,
      'contentType': _t,
    },
    optional: {'attachmentFileId': _t, 'replyToId': _t},
  ),
  NativeCatalogueOperation.fileUploadTransfer: OfflineRecordSchema(
    required: {'filePath': _t},
    optional: {
      'context': _t,
      'confirmedFileId': _t,
      'uploadedPath': _t,
      'uploadCategory': _t,
      'uploadFileName': _t,
      'uploadMimeType': _t,
      'uploadSizeBytes': _s,
      'uploadUrl': _t,
      'uploadUrlExpiresAt': _s,
      'uploadPutAcknowledged': _f,
      'conversationId': _t,
      'clientMessageId': _t,
      'content': _t,
    },
  ),
  // Mirrors the generated CommitConfiguredSessionDto plus its session path
  // id; replay re-checks the body through the generated serializer.
  NativeCatalogueOperation.attendanceConfiguredCommit: OfflineRecordSchema(
    required: {
      'session_id': _t,
      'intent_id': _t,
      'base_roster_version': _i,
      'policy_version_id': _t,
      'marks': OfflineFieldKind.configuredCommitMarks,
    },
  ),
};

/// True when [value] is of [kind].
bool offlineFieldMatches(OfflineFieldKind kind, Object? value) =>
    switch (kind) {
      OfflineFieldKind.text => value is String,
      OfflineFieldKind.number => value is num,
      OfflineFieldKind.integer => value is int,
      OfflineFieldKind.flag => value is bool,
      OfflineFieldKind.textList =>
        value is List && value.every((item) => item is String),
      OfflineFieldKind.attendanceEntries => value is List &&
          value.every(
            (item) =>
                item is Map &&
                item.length == 2 &&
                item['student_id'] is String &&
                item['status'] is String,
          ),
      OfflineFieldKind.scalar =>
        value is String || value is num || value is bool,
      OfflineFieldKind.configuredCommitMarks => value is List &&
          value.isNotEmpty &&
          value.every(
            (item) =>
                item is Map &&
                item.length == 2 &&
                item['learner_id'] is String &&
                _commitStatuses.contains(item['status']),
          ),
    };

/// Wire values of the generated commit mark status enum.
final Set<String> _commitStatuses = {
  for (final status in CommitMarkDtoStatusEnum.values) status.name,
};
