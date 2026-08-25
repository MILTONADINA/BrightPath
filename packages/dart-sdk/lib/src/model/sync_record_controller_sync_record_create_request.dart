//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/sync_attendance_entry_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/sync_push_attendance_dto.dart';
import 'package:brightpath_api/src/model/sync_push_security_round_dto.dart';
import 'package:brightpath_api/src/model/sync_push_clinic_visit_dto.dart';
import 'package:brightpath_api/src/model/sync_push_grade_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'sync_record_controller_sync_record_create_request.g.dart';

/// SyncRecordControllerSyncRecordCreateRequest
///
/// Properties:
/// * [id] - Client-generated round UUID
/// * [classId]
/// * [date] - Attendance date (YYYY-MM-DD)
/// * [status]
/// * [notes]
/// * [entries] - Per-student present/absent marks. Each is upserted into attendance_entries keyed on (record, student) so an offline submission round-trips the full roster — not just the parent record.
/// * [baseUpdatedAt] - Client's last-known server updated_at (ISO8601)
/// * [version]
/// * [studentId]
/// * [subjectId]
/// * [assessmentId]
/// * [classSectionId]
/// * [termId]
/// * [marksObtained]
/// * [maxMarks]
/// * [letterGrade]
/// * [points]
/// * [remarks]
/// * [clientIntent] - Explicit client write intent; omitted payloads retain strict replay semantics
/// * [clientCreatedAt] - UTC creation time of the queued client operation; retained for queue diagnostics and never authorizes tombstone revival
/// * [tombstoneToken] - Opaque server-issued capability for one exact grade tombstone and payload
/// * [complaint]
/// * [visitDate] - Date the visit actually happened (YYYY-MM-DD), captured on-device at creation. It is required so replay never falls through to the database session date, which may differ from the tenant-local calendar day.
/// * [visitTime] - Time the visit actually happened (HH:mm or HH:mm:ss)
/// * [diagnosis]
/// * [treatment]
/// * [prescription]
/// * [temperature]
/// * [bloodPressure]
/// * [weight]
/// * [referredTo]
/// * [returnToClass]
/// * [checkpoint]
/// * [roundTime] - When the checkpoint was actually patrolled (ISO8601), captured on-device. Without it an offline round replays with round_time = now() at SYNC time, mis-ordering rounds/today and the activity log.
@BuiltValue()
abstract class SyncRecordControllerSyncRecordCreateRequest
    implements
        Built<
          SyncRecordControllerSyncRecordCreateRequest,
          SyncRecordControllerSyncRecordCreateRequestBuilder
        > {
  /// One Of [SyncPushAttendanceDto], [SyncPushClinicVisitDto], [SyncPushGradeDto], [SyncPushSecurityRoundDto]
  OneOf get oneOf;

  SyncRecordControllerSyncRecordCreateRequest._();

  factory SyncRecordControllerSyncRecordCreateRequest([
    void updates(SyncRecordControllerSyncRecordCreateRequestBuilder b),
  ]) = _$SyncRecordControllerSyncRecordCreateRequest;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncRecordControllerSyncRecordCreateRequestBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncRecordControllerSyncRecordCreateRequest>
  get serializer => _$SyncRecordControllerSyncRecordCreateRequestSerializer();
}

class _$SyncRecordControllerSyncRecordCreateRequestSerializer
    implements
        PrimitiveSerializer<SyncRecordControllerSyncRecordCreateRequest> {
  @override
  final Iterable<Type> types = const [
    SyncRecordControllerSyncRecordCreateRequest,
    _$SyncRecordControllerSyncRecordCreateRequest,
  ];

  @override
  final String wireName = r'SyncRecordControllerSyncRecordCreateRequest';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncRecordControllerSyncRecordCreateRequest object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    SyncRecordControllerSyncRecordCreateRequest object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  SyncRecordControllerSyncRecordCreateRequest deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncRecordControllerSyncRecordCreateRequestBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(SyncPushAttendanceDto),
      FullType(SyncPushGradeDto),
      FullType(SyncPushClinicVisitDto),
      FullType(SyncPushSecurityRoundDto),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf =
        serializers.deserialize(oneOfDataSrc, specifiedType: targetType)
            as OneOf;
    return result.build();
  }
}

class SyncRecordControllerSyncRecordCreateRequestStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clear')
  static const SyncRecordControllerSyncRecordCreateRequestStatusEnum clear =
      _$syncRecordControllerSyncRecordCreateRequestStatusEnum_clear;
  @BuiltValueEnumConst(wireName: r'issue')
  static const SyncRecordControllerSyncRecordCreateRequestStatusEnum issue =
      _$syncRecordControllerSyncRecordCreateRequestStatusEnum_issue;

  static Serializer<SyncRecordControllerSyncRecordCreateRequestStatusEnum>
  get serializer =>
      _$syncRecordControllerSyncRecordCreateRequestStatusEnumSerializer;

  const SyncRecordControllerSyncRecordCreateRequestStatusEnum._(String name)
    : super(name);

  static BuiltSet<SyncRecordControllerSyncRecordCreateRequestStatusEnum>
  get values => _$syncRecordControllerSyncRecordCreateRequestStatusEnumValues;
  static SyncRecordControllerSyncRecordCreateRequestStatusEnum valueOf(
    String name,
  ) => _$syncRecordControllerSyncRecordCreateRequestStatusEnumValueOf(name);
}

class SyncRecordControllerSyncRecordCreateRequestClientIntentEnum
    extends EnumClass {
  /// Explicit client write intent; omitted payloads retain strict replay semantics
  @BuiltValueEnumConst(wireName: r'overwrite')
  static const SyncRecordControllerSyncRecordCreateRequestClientIntentEnum
  overwrite =
      _$syncRecordControllerSyncRecordCreateRequestClientIntentEnum_overwrite;

  /// Explicit client write intent; omitted payloads retain strict replay semantics
  @BuiltValueEnumConst(wireName: r'create')
  static const SyncRecordControllerSyncRecordCreateRequestClientIntentEnum
  create = _$syncRecordControllerSyncRecordCreateRequestClientIntentEnum_create;

  static Serializer<SyncRecordControllerSyncRecordCreateRequestClientIntentEnum>
  get serializer =>
      _$syncRecordControllerSyncRecordCreateRequestClientIntentEnumSerializer;

  const SyncRecordControllerSyncRecordCreateRequestClientIntentEnum._(
    String name,
  ) : super(name);

  static BuiltSet<SyncRecordControllerSyncRecordCreateRequestClientIntentEnum>
  get values =>
      _$syncRecordControllerSyncRecordCreateRequestClientIntentEnumValues;
  static SyncRecordControllerSyncRecordCreateRequestClientIntentEnum valueOf(
    String name,
  ) => _$syncRecordControllerSyncRecordCreateRequestClientIntentEnumValueOf(
    name,
  );
}
