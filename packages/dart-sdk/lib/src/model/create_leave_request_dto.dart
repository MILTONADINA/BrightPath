//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_leave_request_dto.g.dart';

/// CreateLeaveRequestDto
///
/// Properties:
/// * [tenantId] - Tenant UUID — server-authoritative. The controller stamps this from the verified caller identity AFTER validation, so the client never sends it. @IsOptional() lets the body validate without it; the type stays definite because the controller guarantees it is set before the service runs.
/// * [staffId] - Staff member UUID — server-authoritative. The create endpoint is self-service (@SkipRoles), so the controller resolves the caller's own staff PK from the verified JWT subject and stamps this AFTER validation; the client never sends it. @IsOptional() lets the body validate without it while the type stays definite because the controller guarantees it is set before the service runs.
/// * [leaveType] - Type of leave
/// * [startDate] - Start date of leave (ISO 8601)
/// * [endDate] - End date of leave (ISO 8601)
/// * [totalDays] - Total number of leave days
/// * [reason] - Reason for leave request
/// * [attachmentUrl] - URL of supporting document
@BuiltValue()
abstract class CreateLeaveRequestDto
    implements Built<CreateLeaveRequestDto, CreateLeaveRequestDtoBuilder> {
  /// Tenant UUID — server-authoritative. The controller stamps this from the verified caller identity AFTER validation, so the client never sends it. @IsOptional() lets the body validate without it; the type stays definite because the controller guarantees it is set before the service runs.
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Staff member UUID — server-authoritative. The create endpoint is self-service (@SkipRoles), so the controller resolves the caller's own staff PK from the verified JWT subject and stamps this AFTER validation; the client never sends it. @IsOptional() lets the body validate without it while the type stays definite because the controller guarantees it is set before the service runs.
  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  /// Type of leave
  @BuiltValueField(wireName: r'leave_type')
  CreateLeaveRequestDtoLeaveTypeEnum get leaveType;
  // enum leaveTypeEnum {  annual,  sick,  maternity,  paternity,  bereavement,  study,  unpaid,  other,  };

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

  /// URL of supporting document
  @BuiltValueField(wireName: r'attachment_url')
  String? get attachmentUrl;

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
      specifiedType: const FullType(CreateLeaveRequestDtoLeaveTypeEnum),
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
    if (object.attachmentUrl != null) {
      yield r'attachment_url';
      yield serializers.serialize(
        object.attachmentUrl,
        specifiedType: const FullType(String),
      );
    }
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
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'leave_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateLeaveRequestDtoLeaveTypeEnum,
                    ),
                  )
                  as CreateLeaveRequestDtoLeaveTypeEnum;
          result.leaveType = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        case r'total_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalDays = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'attachment_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attachmentUrl = valueDes;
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

class CreateLeaveRequestDtoLeaveTypeEnum extends EnumClass {
  /// Type of leave
  @BuiltValueEnumConst(wireName: r'annual')
  static const CreateLeaveRequestDtoLeaveTypeEnum annual =
      _$createLeaveRequestDtoLeaveTypeEnum_annual;

  /// Type of leave
  @BuiltValueEnumConst(wireName: r'sick')
  static const CreateLeaveRequestDtoLeaveTypeEnum sick =
      _$createLeaveRequestDtoLeaveTypeEnum_sick;

  /// Type of leave
  @BuiltValueEnumConst(wireName: r'maternity')
  static const CreateLeaveRequestDtoLeaveTypeEnum maternity =
      _$createLeaveRequestDtoLeaveTypeEnum_maternity;

  /// Type of leave
  @BuiltValueEnumConst(wireName: r'paternity')
  static const CreateLeaveRequestDtoLeaveTypeEnum paternity =
      _$createLeaveRequestDtoLeaveTypeEnum_paternity;

  /// Type of leave
  @BuiltValueEnumConst(wireName: r'bereavement')
  static const CreateLeaveRequestDtoLeaveTypeEnum bereavement =
      _$createLeaveRequestDtoLeaveTypeEnum_bereavement;

  /// Type of leave
  @BuiltValueEnumConst(wireName: r'study')
  static const CreateLeaveRequestDtoLeaveTypeEnum study =
      _$createLeaveRequestDtoLeaveTypeEnum_study;

  /// Type of leave
  @BuiltValueEnumConst(wireName: r'unpaid')
  static const CreateLeaveRequestDtoLeaveTypeEnum unpaid =
      _$createLeaveRequestDtoLeaveTypeEnum_unpaid;

  /// Type of leave
  @BuiltValueEnumConst(wireName: r'other')
  static const CreateLeaveRequestDtoLeaveTypeEnum other =
      _$createLeaveRequestDtoLeaveTypeEnum_other;

  static Serializer<CreateLeaveRequestDtoLeaveTypeEnum> get serializer =>
      _$createLeaveRequestDtoLeaveTypeEnumSerializer;

  const CreateLeaveRequestDtoLeaveTypeEnum._(String name) : super(name);

  static BuiltSet<CreateLeaveRequestDtoLeaveTypeEnum> get values =>
      _$createLeaveRequestDtoLeaveTypeEnumValues;
  static CreateLeaveRequestDtoLeaveTypeEnum valueOf(String name) =>
      _$createLeaveRequestDtoLeaveTypeEnumValueOf(name);
}
