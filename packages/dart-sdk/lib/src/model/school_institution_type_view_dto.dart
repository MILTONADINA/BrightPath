//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_institution_type_view_dto.g.dart';

/// SchoolInstitutionTypeViewDto
///
/// Properties:
/// * [organizationId]
/// * [institutionType]
/// * [versionNo]
@BuiltValue()
abstract class SchoolInstitutionTypeViewDto
    implements
        Built<SchoolInstitutionTypeViewDto,
            SchoolInstitutionTypeViewDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'institution_type')
  SchoolInstitutionTypeViewDtoInstitutionTypeEnum get institutionType;
  // enum institutionTypeEnum {  PRE_PRIMARY,  PRIMARY,  SECONDARY,  COLLEGE,  POLYTECHNIC,  TVET,  UNIVERSITY,  };

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  SchoolInstitutionTypeViewDto._();

  factory SchoolInstitutionTypeViewDto(
          [void updates(SchoolInstitutionTypeViewDtoBuilder b)]) =
      _$SchoolInstitutionTypeViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolInstitutionTypeViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolInstitutionTypeViewDto> get serializer =>
      _$SchoolInstitutionTypeViewDtoSerializer();
}

class _$SchoolInstitutionTypeViewDtoSerializer
    implements PrimitiveSerializer<SchoolInstitutionTypeViewDto> {
  @override
  final Iterable<Type> types = const [
    SchoolInstitutionTypeViewDto,
    _$SchoolInstitutionTypeViewDto
  ];

  @override
  final String wireName = r'SchoolInstitutionTypeViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolInstitutionTypeViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType:
          const FullType(SchoolInstitutionTypeViewDtoInstitutionTypeEnum),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolInstitutionTypeViewDto object, {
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
    required SchoolInstitutionTypeViewDtoBuilder result,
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
        case r'institution_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SchoolInstitutionTypeViewDtoInstitutionTypeEnum),
          ) as SchoolInstitutionTypeViewDtoInstitutionTypeEnum;
          result.institutionType = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolInstitutionTypeViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolInstitutionTypeViewDtoBuilder();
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

class SchoolInstitutionTypeViewDtoInstitutionTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRE_PRIMARY')
  static const SchoolInstitutionTypeViewDtoInstitutionTypeEnum PRE_PRIMARY =
      _$schoolInstitutionTypeViewDtoInstitutionTypeEnum_PRE_PRIMARY;
  @BuiltValueEnumConst(wireName: r'PRIMARY')
  static const SchoolInstitutionTypeViewDtoInstitutionTypeEnum PRIMARY =
      _$schoolInstitutionTypeViewDtoInstitutionTypeEnum_PRIMARY;
  @BuiltValueEnumConst(wireName: r'SECONDARY')
  static const SchoolInstitutionTypeViewDtoInstitutionTypeEnum SECONDARY =
      _$schoolInstitutionTypeViewDtoInstitutionTypeEnum_SECONDARY;
  @BuiltValueEnumConst(wireName: r'COLLEGE')
  static const SchoolInstitutionTypeViewDtoInstitutionTypeEnum COLLEGE =
      _$schoolInstitutionTypeViewDtoInstitutionTypeEnum_COLLEGE;
  @BuiltValueEnumConst(wireName: r'POLYTECHNIC')
  static const SchoolInstitutionTypeViewDtoInstitutionTypeEnum POLYTECHNIC =
      _$schoolInstitutionTypeViewDtoInstitutionTypeEnum_POLYTECHNIC;
  @BuiltValueEnumConst(wireName: r'TVET')
  static const SchoolInstitutionTypeViewDtoInstitutionTypeEnum TVET =
      _$schoolInstitutionTypeViewDtoInstitutionTypeEnum_TVET;
  @BuiltValueEnumConst(wireName: r'UNIVERSITY')
  static const SchoolInstitutionTypeViewDtoInstitutionTypeEnum UNIVERSITY =
      _$schoolInstitutionTypeViewDtoInstitutionTypeEnum_UNIVERSITY;

  static Serializer<SchoolInstitutionTypeViewDtoInstitutionTypeEnum>
      get serializer =>
          _$schoolInstitutionTypeViewDtoInstitutionTypeEnumSerializer;

  const SchoolInstitutionTypeViewDtoInstitutionTypeEnum._(String name)
      : super(name);

  static BuiltSet<SchoolInstitutionTypeViewDtoInstitutionTypeEnum> get values =>
      _$schoolInstitutionTypeViewDtoInstitutionTypeEnumValues;
  static SchoolInstitutionTypeViewDtoInstitutionTypeEnum valueOf(String name) =>
      _$schoolInstitutionTypeViewDtoInstitutionTypeEnumValueOf(name);
}
