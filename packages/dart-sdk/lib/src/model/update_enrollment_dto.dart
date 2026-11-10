//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_enrollment_dto.g.dart';

/// UpdateEnrollmentDto
///
/// Properties:
/// * [status] - New enrollment status
/// * [withdrawalDate] - Withdrawal effective date (YYYY-MM-DD, tenant-local; a dated instant is reduced to its tenant-local day). Required when status is withdrawn; there is no server default. Must not be after today.
/// * [withdrawalReason] - Reason for withdrawal
/// * [intentId] - Client intent id (UUID v4). Required when status is withdrawn; recorded on the withdrawal audit fact.
@BuiltValue()
abstract class UpdateEnrollmentDto
    implements Built<UpdateEnrollmentDto, UpdateEnrollmentDtoBuilder> {
  /// New enrollment status
  @BuiltValueField(wireName: r'status')
  UpdateEnrollmentDtoStatusEnum? get status;
  // enum statusEnum {  enrolled,  withdrawn,  completed,  };

  /// Withdrawal effective date (YYYY-MM-DD, tenant-local; a dated instant is reduced to its tenant-local day). Required when status is withdrawn; there is no server default. Must not be after today.
  @BuiltValueField(wireName: r'withdrawal_date')
  String? get withdrawalDate;

  /// Reason for withdrawal
  @BuiltValueField(wireName: r'withdrawal_reason')
  String? get withdrawalReason;

  /// Client intent id (UUID v4). Required when status is withdrawn; recorded on the withdrawal audit fact.
  @BuiltValueField(wireName: r'intent_id')
  String? get intentId;

  UpdateEnrollmentDto._();

  factory UpdateEnrollmentDto([void updates(UpdateEnrollmentDtoBuilder b)]) =
      _$UpdateEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateEnrollmentDto> get serializer =>
      _$UpdateEnrollmentDtoSerializer();
}

class _$UpdateEnrollmentDtoSerializer
    implements PrimitiveSerializer<UpdateEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    UpdateEnrollmentDto,
    _$UpdateEnrollmentDto,
  ];

  @override
  final String wireName = r'UpdateEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateEnrollmentDtoStatusEnum),
      );
    }
    if (object.withdrawalDate != null) {
      yield r'withdrawal_date';
      yield serializers.serialize(
        object.withdrawalDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.withdrawalReason != null) {
      yield r'withdrawal_reason';
      yield serializers.serialize(
        object.withdrawalReason,
        specifiedType: const FullType(String),
      );
    }
    if (object.intentId != null) {
      yield r'intent_id';
      yield serializers.serialize(
        object.intentId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateEnrollmentDto object, {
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
    required UpdateEnrollmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(UpdateEnrollmentDtoStatusEnum),
          ) as UpdateEnrollmentDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'withdrawal_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.withdrawalDate = valueDes;
          break;
        case r'withdrawal_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.withdrawalReason = valueDes;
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
  UpdateEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateEnrollmentDtoBuilder();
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

class UpdateEnrollmentDtoStatusEnum extends EnumClass {
  /// New enrollment status
  @BuiltValueEnumConst(wireName: r'enrolled')
  static const UpdateEnrollmentDtoStatusEnum enrolled =
      _$updateEnrollmentDtoStatusEnum_enrolled;

  /// New enrollment status
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const UpdateEnrollmentDtoStatusEnum withdrawn =
      _$updateEnrollmentDtoStatusEnum_withdrawn;

  /// New enrollment status
  @BuiltValueEnumConst(wireName: r'completed')
  static const UpdateEnrollmentDtoStatusEnum completed =
      _$updateEnrollmentDtoStatusEnum_completed;

  static Serializer<UpdateEnrollmentDtoStatusEnum> get serializer =>
      _$updateEnrollmentDtoStatusEnumSerializer;

  const UpdateEnrollmentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateEnrollmentDtoStatusEnum> get values =>
      _$updateEnrollmentDtoStatusEnumValues;
  static UpdateEnrollmentDtoStatusEnum valueOf(String name) =>
      _$updateEnrollmentDtoStatusEnumValueOf(name);
}
