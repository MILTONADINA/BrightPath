//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/leave_evidence_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_leave_request_dto.g.dart';

/// CreateLeaveRequestDto
///
/// Properties:
/// * [tenantId] - Tenant UUID — server-authoritative. The controller stamps this from the verified caller identity AFTER validation, so the client never sends it. @IsOptional() lets the body validate without it; the type stays definite because the controller guarantees it is set before the service runs.
/// * [staffId] - Staff member UUID — server-authoritative. The create endpoint is self-service (@SkipRoles), so the controller resolves the caller's own staff PK from the verified JWT subject and stamps this AFTER validation; the client never sends it. @IsOptional() lets the body validate without it while the type stays definite because the controller guarantees it is set before the service runs.
/// * [leaveType] - Leave type code. The employer policy in force defines the valid codes; the legacy codes remain accepted for balances carried over from before.
/// * [startDate] - Start date of leave (ISO 8601)
/// * [endDate] - End date of leave (ISO 8601)
/// * [totalDays] - Total number of leave days
/// * [reason] - Reason for leave request
/// * [requestedDays] - Exact days requested, e.g. \"2.50\". Only part days where the effective policy allows them; otherwise derived from the dates
/// * [reasonCategory] - Reason category shown to managers instead of the free-text reason
/// * [evidence] - Confidential evidence: a category plus a typed reference (never a URL)
/// * [designatedDeciderUserId] - Manager who will decide this request (same school)
/// * [intentId] - Client intent id: a retry of the same intent returns the committed request
@BuiltValue()
abstract class CreateLeaveRequestDto
    implements Built<CreateLeaveRequestDto, CreateLeaveRequestDtoBuilder> {
  /// Tenant UUID — server-authoritative. The controller stamps this from the verified caller identity AFTER validation, so the client never sends it. @IsOptional() lets the body validate without it; the type stays definite because the controller guarantees it is set before the service runs.
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Staff member UUID — server-authoritative. The create endpoint is self-service (@SkipRoles), so the controller resolves the caller's own staff PK from the verified JWT subject and stamps this AFTER validation; the client never sends it. @IsOptional() lets the body validate without it while the type stays definite because the controller guarantees it is set before the service runs.
  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  /// Leave type code. The employer policy in force defines the valid codes; the legacy codes remain accepted for balances carried over from before.
  @BuiltValueField(wireName: r'leave_type')
  String get leaveType;

  /// Start date of leave (ISO 8601)
  @BuiltValueField(wireName: r'start_date')
  String get startDate;

  /// End date of leave (ISO 8601)
  @BuiltValueField(wireName: r'end_date')
  String get endDate;

  /// Total number of leave days
  @BuiltValueField(wireName: r'total_days')
  num get totalDays;

  /// Reason for leave request
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Exact days requested, e.g. \"2.50\". Only part days where the effective policy allows them; otherwise derived from the dates
  @BuiltValueField(wireName: r'requested_days')
  String? get requestedDays;

  /// Reason category shown to managers instead of the free-text reason
  @BuiltValueField(wireName: r'reason_category')
  String? get reasonCategory;

  /// Confidential evidence: a category plus a typed reference (never a URL)
  @BuiltValueField(wireName: r'evidence')
  LeaveEvidenceDto? get evidence;

  /// Manager who will decide this request (same school)
  @BuiltValueField(wireName: r'designated_decider_user_id')
  String? get designatedDeciderUserId;

  /// Client intent id: a retry of the same intent returns the committed request
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CreateLeaveRequestDto._();

  factory CreateLeaveRequestDto([
    void updates(CreateLeaveRequestDtoBuilder b),
  ]) = _$CreateLeaveRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateLeaveRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateLeaveRequestDto> get serializer =>
      _$CreateLeaveRequestDtoSerializer();
}

class _$CreateLeaveRequestDtoSerializer
    implements PrimitiveSerializer<CreateLeaveRequestDto> {
  @override
  final Iterable<Type> types = const [
    CreateLeaveRequestDto,
    _$CreateLeaveRequestDto,
  ];

  @override
  final String wireName = r'CreateLeaveRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateLeaveRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.staffId != null) {
      yield r'staff_id';
      yield serializers.serialize(
        object.staffId,
        specifiedType: const FullType(String),
      );
    }
    yield r'leave_type';
    yield serializers.serialize(
      object.leaveType,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
    yield r'total_days';
    yield serializers.serialize(
      object.totalDays,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.requestedDays != null) {
      yield r'requested_days';
      yield serializers.serialize(
        object.requestedDays,
        specifiedType: const FullType(String),
      );
    }
    if (object.reasonCategory != null) {
      yield r'reason_category';
      yield serializers.serialize(
        object.reasonCategory,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidence != null) {
      yield r'evidence';
      yield serializers.serialize(
        object.evidence,
        specifiedType: const FullType(LeaveEvidenceDto),
      );
    }
    if (object.designatedDeciderUserId != null) {
      yield r'designated_decider_user_id';
      yield serializers.serialize(
        object.designatedDeciderUserId,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateLeaveRequestDto object, {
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
    required CreateLeaveRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'leave_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leaveType = valueDes;
          break;
        case r'start_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.endDate = valueDes;
          break;
        case r'total_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalDays = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'requested_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requestedDays = valueDes;
          break;
        case r'reason_category':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasonCategory = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LeaveEvidenceDto),
          ) as LeaveEvidenceDto;
          result.evidence.replace(valueDes);
          break;
        case r'designated_decider_user_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.designatedDeciderUserId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateLeaveRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateLeaveRequestDtoBuilder();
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
