//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_level_response_dto.g.dart';

/// InstitutionLevelResponseDto
///
/// Properties:
/// * [organizationId]
/// * [institutionLevel]
@BuiltValue()
abstract class InstitutionLevelResponseDto
    implements
        Built<InstitutionLevelResponseDto, InstitutionLevelResponseDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'institution_level')
  InstitutionLevelResponseDtoInstitutionLevelEnum get institutionLevel;
  // enum institutionLevelEnum {  pre-primary,  primary,  junior-secondary,  secondary,  tvet,  tertiary,  university,  postgraduate,  };

  InstitutionLevelResponseDto._();

  factory InstitutionLevelResponseDto(
          [void updates(InstitutionLevelResponseDtoBuilder b)]) =
      _$InstitutionLevelResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionLevelResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionLevelResponseDto> get serializer =>
      _$InstitutionLevelResponseDtoSerializer();
}

class _$InstitutionLevelResponseDtoSerializer
    implements PrimitiveSerializer<InstitutionLevelResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionLevelResponseDto,
    _$InstitutionLevelResponseDto
  ];

  @override
  final String wireName = r'InstitutionLevelResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionLevelResponseDto object, {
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
      specifiedType:
          const FullType(InstitutionLevelResponseDtoInstitutionLevelEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionLevelResponseDto object, {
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
    required InstitutionLevelResponseDtoBuilder result,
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
                const FullType(InstitutionLevelResponseDtoInstitutionLevelEnum),
          ) as InstitutionLevelResponseDtoInstitutionLevelEnum;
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
  InstitutionLevelResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionLevelResponseDtoBuilder();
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

class InstitutionLevelResponseDtoInstitutionLevelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pre-primary')
  static const InstitutionLevelResponseDtoInstitutionLevelEnum prePrimary =
      _$institutionLevelResponseDtoInstitutionLevelEnum_prePrimary;
  @BuiltValueEnumConst(wireName: r'primary')
  static const InstitutionLevelResponseDtoInstitutionLevelEnum primary =
      _$institutionLevelResponseDtoInstitutionLevelEnum_primary;
  @BuiltValueEnumConst(wireName: r'junior-secondary')
  static const InstitutionLevelResponseDtoInstitutionLevelEnum juniorSecondary =
      _$institutionLevelResponseDtoInstitutionLevelEnum_juniorSecondary;
  @BuiltValueEnumConst(wireName: r'secondary')
  static const InstitutionLevelResponseDtoInstitutionLevelEnum secondary =
      _$institutionLevelResponseDtoInstitutionLevelEnum_secondary;
  @BuiltValueEnumConst(wireName: r'tvet')
  static const InstitutionLevelResponseDtoInstitutionLevelEnum tvet =
      _$institutionLevelResponseDtoInstitutionLevelEnum_tvet;
  @BuiltValueEnumConst(wireName: r'tertiary')
  static const InstitutionLevelResponseDtoInstitutionLevelEnum tertiary =
      _$institutionLevelResponseDtoInstitutionLevelEnum_tertiary;
  @BuiltValueEnumConst(wireName: r'university')
  static const InstitutionLevelResponseDtoInstitutionLevelEnum university =
      _$institutionLevelResponseDtoInstitutionLevelEnum_university;
  @BuiltValueEnumConst(wireName: r'postgraduate')
  static const InstitutionLevelResponseDtoInstitutionLevelEnum postgraduate =
      _$institutionLevelResponseDtoInstitutionLevelEnum_postgraduate;

  static Serializer<InstitutionLevelResponseDtoInstitutionLevelEnum>
      get serializer =>
          _$institutionLevelResponseDtoInstitutionLevelEnumSerializer;

  const InstitutionLevelResponseDtoInstitutionLevelEnum._(String name)
      : super(name);

  static BuiltSet<InstitutionLevelResponseDtoInstitutionLevelEnum> get values =>
      _$institutionLevelResponseDtoInstitutionLevelEnumValues;
  static InstitutionLevelResponseDtoInstitutionLevelEnum valueOf(String name) =>
      _$institutionLevelResponseDtoInstitutionLevelEnumValueOf(name);
}
