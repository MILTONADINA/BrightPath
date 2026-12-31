//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'set_institution_level_dto.g.dart';

/// SetInstitutionLevelDto
///
/// Properties:
/// * [organizationId] - Leaf school organization id
/// * [institutionLevel]
@BuiltValue()
abstract class SetInstitutionLevelDto
    implements Built<SetInstitutionLevelDto, SetInstitutionLevelDtoBuilder> {
  /// Leaf school organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'institution_level')
  SetInstitutionLevelDtoInstitutionLevelEnum get institutionLevel;
  // enum institutionLevelEnum {  pre-primary,  primary,  junior-secondary,  secondary,  tvet,  tertiary,  university,  postgraduate,  };

  SetInstitutionLevelDto._();

  factory SetInstitutionLevelDto(
          [void updates(SetInstitutionLevelDtoBuilder b)]) =
      _$SetInstitutionLevelDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SetInstitutionLevelDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SetInstitutionLevelDto> get serializer =>
      _$SetInstitutionLevelDtoSerializer();
}

class _$SetInstitutionLevelDtoSerializer
    implements PrimitiveSerializer<SetInstitutionLevelDto> {
  @override
  final Iterable<Type> types = const [
    SetInstitutionLevelDto,
    _$SetInstitutionLevelDto
  ];

  @override
  final String wireName = r'SetInstitutionLevelDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SetInstitutionLevelDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'institution_level';
    yield serializers.serialize(
      object.institutionLevel,
      specifiedType: const FullType(SetInstitutionLevelDtoInstitutionLevelEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SetInstitutionLevelDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SetInstitutionLevelDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'institution_level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SetInstitutionLevelDtoInstitutionLevelEnum),
          ) as SetInstitutionLevelDtoInstitutionLevelEnum;
          result.institutionLevel = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SetInstitutionLevelDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SetInstitutionLevelDtoBuilder();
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

class SetInstitutionLevelDtoInstitutionLevelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pre-primary')
  static const SetInstitutionLevelDtoInstitutionLevelEnum prePrimary =
      _$setInstitutionLevelDtoInstitutionLevelEnum_prePrimary;
  @BuiltValueEnumConst(wireName: r'primary')
  static const SetInstitutionLevelDtoInstitutionLevelEnum primary =
      _$setInstitutionLevelDtoInstitutionLevelEnum_primary;
  @BuiltValueEnumConst(wireName: r'junior-secondary')
  static const SetInstitutionLevelDtoInstitutionLevelEnum juniorSecondary =
      _$setInstitutionLevelDtoInstitutionLevelEnum_juniorSecondary;
  @BuiltValueEnumConst(wireName: r'secondary')
  static const SetInstitutionLevelDtoInstitutionLevelEnum secondary =
      _$setInstitutionLevelDtoInstitutionLevelEnum_secondary;
  @BuiltValueEnumConst(wireName: r'tvet')
  static const SetInstitutionLevelDtoInstitutionLevelEnum tvet =
      _$setInstitutionLevelDtoInstitutionLevelEnum_tvet;
  @BuiltValueEnumConst(wireName: r'tertiary')
  static const SetInstitutionLevelDtoInstitutionLevelEnum tertiary =
      _$setInstitutionLevelDtoInstitutionLevelEnum_tertiary;
  @BuiltValueEnumConst(wireName: r'university')
  static const SetInstitutionLevelDtoInstitutionLevelEnum university =
      _$setInstitutionLevelDtoInstitutionLevelEnum_university;
  @BuiltValueEnumConst(wireName: r'postgraduate')
  static const SetInstitutionLevelDtoInstitutionLevelEnum postgraduate =
      _$setInstitutionLevelDtoInstitutionLevelEnum_postgraduate;

  static Serializer<SetInstitutionLevelDtoInstitutionLevelEnum>
      get serializer => _$setInstitutionLevelDtoInstitutionLevelEnumSerializer;

  const SetInstitutionLevelDtoInstitutionLevelEnum._(String name) : super(name);

  static BuiltSet<SetInstitutionLevelDtoInstitutionLevelEnum> get values =>
      _$setInstitutionLevelDtoInstitutionLevelEnumValues;
  static SetInstitutionLevelDtoInstitutionLevelEnum valueOf(String name) =>
      _$setInstitutionLevelDtoInstitutionLevelEnumValueOf(name);
}
