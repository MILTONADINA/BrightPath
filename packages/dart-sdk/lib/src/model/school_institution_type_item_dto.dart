//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_institution_type_item_dto.g.dart';

/// SchoolInstitutionTypeItemDto
///
/// Properties:
/// * [organizationId]
/// * [name]
/// * [institutionType]
@BuiltValue()
abstract class SchoolInstitutionTypeItemDto
    implements
        Built<SchoolInstitutionTypeItemDto,
            SchoolInstitutionTypeItemDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'institution_type')
  SchoolInstitutionTypeItemDtoInstitutionTypeEnum? get institutionType;
  // enum institutionTypeEnum {  PRE_PRIMARY,  PRIMARY,  SECONDARY,  COLLEGE,  POLYTECHNIC,  TVET,  UNIVERSITY,  };

  SchoolInstitutionTypeItemDto._();

  factory SchoolInstitutionTypeItemDto(
          [void updates(SchoolInstitutionTypeItemDtoBuilder b)]) =
      _$SchoolInstitutionTypeItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolInstitutionTypeItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolInstitutionTypeItemDto> get serializer =>
      _$SchoolInstitutionTypeItemDtoSerializer();
}

class _$SchoolInstitutionTypeItemDtoSerializer
    implements PrimitiveSerializer<SchoolInstitutionTypeItemDto> {
  @override
  final Iterable<Type> types = const [
    SchoolInstitutionTypeItemDto,
    _$SchoolInstitutionTypeItemDto
  ];

  @override
  final String wireName = r'SchoolInstitutionTypeItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolInstitutionTypeItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'institution_type';
    yield object.institutionType == null
        ? null
        : serializers.serialize(
            object.institutionType,
            specifiedType: const FullType.nullable(
                SchoolInstitutionTypeItemDtoInstitutionTypeEnum),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolInstitutionTypeItemDto object, {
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
    required SchoolInstitutionTypeItemDtoBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'institution_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
                SchoolInstitutionTypeItemDtoInstitutionTypeEnum),
          ) as SchoolInstitutionTypeItemDtoInstitutionTypeEnum?;
          if (valueDes == null) continue;
          result.institutionType = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolInstitutionTypeItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolInstitutionTypeItemDtoBuilder();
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

class SchoolInstitutionTypeItemDtoInstitutionTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRE_PRIMARY')
  static const SchoolInstitutionTypeItemDtoInstitutionTypeEnum PRE_PRIMARY =
      _$schoolInstitutionTypeItemDtoInstitutionTypeEnum_PRE_PRIMARY;
  @BuiltValueEnumConst(wireName: r'PRIMARY')
  static const SchoolInstitutionTypeItemDtoInstitutionTypeEnum PRIMARY =
      _$schoolInstitutionTypeItemDtoInstitutionTypeEnum_PRIMARY;
  @BuiltValueEnumConst(wireName: r'SECONDARY')
  static const SchoolInstitutionTypeItemDtoInstitutionTypeEnum SECONDARY =
      _$schoolInstitutionTypeItemDtoInstitutionTypeEnum_SECONDARY;
  @BuiltValueEnumConst(wireName: r'COLLEGE')
  static const SchoolInstitutionTypeItemDtoInstitutionTypeEnum COLLEGE =
      _$schoolInstitutionTypeItemDtoInstitutionTypeEnum_COLLEGE;
  @BuiltValueEnumConst(wireName: r'POLYTECHNIC')
  static const SchoolInstitutionTypeItemDtoInstitutionTypeEnum POLYTECHNIC =
      _$schoolInstitutionTypeItemDtoInstitutionTypeEnum_POLYTECHNIC;
  @BuiltValueEnumConst(wireName: r'TVET')
  static const SchoolInstitutionTypeItemDtoInstitutionTypeEnum TVET =
      _$schoolInstitutionTypeItemDtoInstitutionTypeEnum_TVET;
  @BuiltValueEnumConst(wireName: r'UNIVERSITY')
  static const SchoolInstitutionTypeItemDtoInstitutionTypeEnum UNIVERSITY =
      _$schoolInstitutionTypeItemDtoInstitutionTypeEnum_UNIVERSITY;

  static Serializer<SchoolInstitutionTypeItemDtoInstitutionTypeEnum>
      get serializer =>
          _$schoolInstitutionTypeItemDtoInstitutionTypeEnumSerializer;

  const SchoolInstitutionTypeItemDtoInstitutionTypeEnum._(String name)
      : super(name);

  static BuiltSet<SchoolInstitutionTypeItemDtoInstitutionTypeEnum> get values =>
      _$schoolInstitutionTypeItemDtoInstitutionTypeEnumValues;
  static SchoolInstitutionTypeItemDtoInstitutionTypeEnum valueOf(String name) =>
      _$schoolInstitutionTypeItemDtoInstitutionTypeEnumValueOf(name);
}
