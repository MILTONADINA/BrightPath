//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_school_provisioning_response_dto.g.dart';

/// OwnerSchoolProvisioningResponseDto
///
/// Properties:
/// * [status]
/// * [schoolId]
@BuiltValue()
abstract class OwnerSchoolProvisioningResponseDto
    implements
        Built<
          OwnerSchoolProvisioningResponseDto,
          OwnerSchoolProvisioningResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  OwnerSchoolProvisioningResponseDtoStatusEnum get status;
  // enum statusEnum {  completed,  not_found,  };

  @BuiltValueField(wireName: r'school_id')
  String? get schoolId;

  OwnerSchoolProvisioningResponseDto._();

  factory OwnerSchoolProvisioningResponseDto([
    void updates(OwnerSchoolProvisioningResponseDtoBuilder b),
  ]) = _$OwnerSchoolProvisioningResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerSchoolProvisioningResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerSchoolProvisioningResponseDto> get serializer =>
      _$OwnerSchoolProvisioningResponseDtoSerializer();
}

class _$OwnerSchoolProvisioningResponseDtoSerializer
    implements PrimitiveSerializer<OwnerSchoolProvisioningResponseDto> {
  @override
  final Iterable<Type> types = const [
    OwnerSchoolProvisioningResponseDto,
    _$OwnerSchoolProvisioningResponseDto,
  ];

  @override
  final String wireName = r'OwnerSchoolProvisioningResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerSchoolProvisioningResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        OwnerSchoolProvisioningResponseDtoStatusEnum,
      ),
    );
    if (object.schoolId != null) {
      yield r'school_id';
      yield serializers.serialize(
        object.schoolId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    OwnerSchoolProvisioningResponseDto object, {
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
    required OwnerSchoolProvisioningResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      OwnerSchoolProvisioningResponseDtoStatusEnum,
                    ),
                  )
                  as OwnerSchoolProvisioningResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.schoolId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OwnerSchoolProvisioningResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerSchoolProvisioningResponseDtoBuilder();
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

class OwnerSchoolProvisioningResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'completed')
  static const OwnerSchoolProvisioningResponseDtoStatusEnum completed =
      _$ownerSchoolProvisioningResponseDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'not_found')
  static const OwnerSchoolProvisioningResponseDtoStatusEnum notFound =
      _$ownerSchoolProvisioningResponseDtoStatusEnum_notFound;

  static Serializer<OwnerSchoolProvisioningResponseDtoStatusEnum>
  get serializer => _$ownerSchoolProvisioningResponseDtoStatusEnumSerializer;

  const OwnerSchoolProvisioningResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<OwnerSchoolProvisioningResponseDtoStatusEnum> get values =>
      _$ownerSchoolProvisioningResponseDtoStatusEnumValues;
  static OwnerSchoolProvisioningResponseDtoStatusEnum valueOf(String name) =>
      _$ownerSchoolProvisioningResponseDtoStatusEnumValueOf(name);
}
