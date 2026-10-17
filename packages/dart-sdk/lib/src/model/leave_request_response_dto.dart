//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:brightpath_api/src/model/leave_staff_ref_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'leave_request_response_dto.g.dart';

/// LeaveRequestResponseDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [staff]
/// * [createdAt]
/// * [leaveType]
/// * [reasonCategory]
/// * [startDate]
/// * [endDate]
/// * [status]
/// * [requestedDays]
/// * [decidedDays]
/// * [version]
/// * [reason] - Requester and designated decider only
/// * [rejectionReason] - Requester and designated decider only
/// * [handoverNotes] - Requester and designated decider only
/// * [designatedDeciderUserId] - Requester and designated decider only
@BuiltValue()
abstract class LeaveRequestResponseDto
    implements Built<LeaveRequestResponseDto, LeaveRequestResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  @BuiltValueField(wireName: r'staff')
  LeaveStaffRefDto? get staff;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'leave_type')
  String? get leaveType;

  @BuiltValueField(wireName: r'reason_category')
  JsonObject? get reasonCategory;

  @BuiltValueField(wireName: r'start_date')
  Date? get startDate;

  @BuiltValueField(wireName: r'end_date')
  Date? get endDate;

  @BuiltValueField(wireName: r'status')
  LeaveRequestResponseDtoStatusEnum get status;
  // enum statusEnum {  pending,  approved,  partially_approved,  rejected,  cancelled,  };

  @BuiltValueField(wireName: r'requested_days')
  String? get requestedDays;

  @BuiltValueField(wireName: r'decided_days')
  JsonObject? get decidedDays;

  @BuiltValueField(wireName: r'version')
  num? get version;

  /// Requester and designated decider only
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Requester and designated decider only
  @BuiltValueField(wireName: r'rejection_reason')
  JsonObject? get rejectionReason;

  /// Requester and designated decider only
  @BuiltValueField(wireName: r'handover_notes')
  JsonObject? get handoverNotes;

  /// Requester and designated decider only
  @BuiltValueField(wireName: r'designated_decider_user_id')
  JsonObject? get designatedDeciderUserId;

  LeaveRequestResponseDto._();

  factory LeaveRequestResponseDto([
    void updates(LeaveRequestResponseDtoBuilder b),
  ]) = _$LeaveRequestResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LeaveRequestResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LeaveRequestResponseDto> get serializer =>
      _$LeaveRequestResponseDtoSerializer();
}

class _$LeaveRequestResponseDtoSerializer
    implements PrimitiveSerializer<LeaveRequestResponseDto> {
  @override
  final Iterable<Type> types = const [
    LeaveRequestResponseDto,
    _$LeaveRequestResponseDto,
  ];

  @override
  final String wireName = r'LeaveRequestResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LeaveRequestResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    if (object.staffId != null) {
      yield r'staff_id';
      yield serializers.serialize(
        object.staffId,
        specifiedType: const FullType(String),
      );
    }
    if (object.staff != null) {
      yield r'staff';
      yield serializers.serialize(
        object.staff,
        specifiedType: const FullType.nullable(LeaveStaffRefDto),
      );
    }
    if (object.createdAt != null) {
      yield r'created_at';
      yield serializers.serialize(
        object.createdAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.leaveType != null) {
      yield r'leave_type';
      yield serializers.serialize(
        object.leaveType,
        specifiedType: const FullType(String),
      );
    }
    if (object.reasonCategory != null) {
      yield r'reason_category';
      yield serializers.serialize(
        object.reasonCategory,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.startDate != null) {
      yield r'start_date';
      yield serializers.serialize(
        object.startDate,
        specifiedType: const FullType(Date),
      );
    }
    if (object.endDate != null) {
      yield r'end_date';
      yield serializers.serialize(
        object.endDate,
        specifiedType: const FullType(Date),
      );
    }
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LeaveRequestResponseDtoStatusEnum),
    );
    if (object.requestedDays != null) {
      yield r'requested_days';
      yield serializers.serialize(
        object.requestedDays,
        specifiedType: const FullType(String),
      );
    }
    if (object.decidedDays != null) {
      yield r'decided_days';
      yield serializers.serialize(
        object.decidedDays,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.version != null) {
      yield r'version';
      yield serializers.serialize(
        object.version,
        specifiedType: const FullType(num),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.rejectionReason != null) {
      yield r'rejection_reason';
      yield serializers.serialize(
        object.rejectionReason,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.handoverNotes != null) {
      yield r'handover_notes';
      yield serializers.serialize(
        object.handoverNotes,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.designatedDeciderUserId != null) {
      yield r'designated_decider_user_id';
      yield serializers.serialize(
        object.designatedDeciderUserId,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LeaveRequestResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LeaveRequestResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'staff':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(LeaveStaffRefDto),
          ) as LeaveStaffRefDto?;
          if (valueDes == null) continue;
          result.staff.replace(valueDes);
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'leave_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leaveType = valueDes;
          break;
        case r'reason_category':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.reasonCategory = valueDes;
          break;
        case r'start_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.endDate = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LeaveRequestResponseDtoStatusEnum),
          ) as LeaveRequestResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'requested_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requestedDays = valueDes;
          break;
        case r'decided_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.decidedDays = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'rejection_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.rejectionReason = valueDes;
          break;
        case r'handover_notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.handoverNotes = valueDes;
          break;
        case r'designated_decider_user_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.designatedDeciderUserId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LeaveRequestResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LeaveRequestResponseDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class LeaveRequestResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const LeaveRequestResponseDtoStatusEnum pending =
      _$leaveRequestResponseDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'approved')
  static const LeaveRequestResponseDtoStatusEnum approved =
      _$leaveRequestResponseDtoStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'partially_approved')
  static const LeaveRequestResponseDtoStatusEnum partiallyApproved =
      _$leaveRequestResponseDtoStatusEnum_partiallyApproved;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const LeaveRequestResponseDtoStatusEnum rejected =
      _$leaveRequestResponseDtoStatusEnum_rejected;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const LeaveRequestResponseDtoStatusEnum cancelled =
      _$leaveRequestResponseDtoStatusEnum_cancelled;

  static Serializer<LeaveRequestResponseDtoStatusEnum> get serializer =>
      _$leaveRequestResponseDtoStatusEnumSerializer;

  const LeaveRequestResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LeaveRequestResponseDtoStatusEnum> get values =>
      _$leaveRequestResponseDtoStatusEnumValues;
  static LeaveRequestResponseDtoStatusEnum valueOf(String name) =>
      _$leaveRequestResponseDtoStatusEnumValueOf(name);
}
