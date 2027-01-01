//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_institution_type_choice_dto.g.dart';

/// SchoolInstitutionTypeChoiceDto
///
/// Properties:
/// * [code]
/// * [name]
@BuiltValue()
abstract class SchoolInstitutionTypeChoiceDto
    implements
        Built<SchoolInstitutionTypeChoiceDto,
            SchoolInstitutionTypeChoiceDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  SchoolInstitutionTypeChoiceDtoCodeEnum get code;
  // enum codeEnum {  PRE_PRIMARY,  PRIMARY,  SECONDARY,  COLLEGE,  POLYTECHNIC,  TVET,  UNIVERSITY,  };

  @BuiltValueField(wireName: r'name')
  String get name;

  SchoolInstitutionTypeChoiceDto._();

  factory SchoolInstitutionTypeChoiceDto(
          [void updates(SchoolInstitutionTypeChoiceDtoBuilder b)]) =
      _$SchoolInstitutionTypeChoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolInstitutionTypeChoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolInstitutionTypeChoiceDto> get serializer =>
      _$SchoolInstitutionTypeChoiceDtoSerializer();
}

class _$SchoolInstitutionTypeChoiceDtoSerializer
    implements PrimitiveSerializer<SchoolInstitutionTypeChoiceDto> {
  @override
  final Iterable<Type> types = const [
    SchoolInstitutionTypeChoiceDto,
    _$SchoolInstitutionTypeChoiceDto
  ];

  @override
  final String wireName = r'SchoolInstitutionTypeChoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolInstitutionTypeChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(SchoolInstitutionTypeChoiceDtoCodeEnum),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolInstitutionTypeChoiceDto object, {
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
    required SchoolInstitutionTypeChoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SchoolInstitutionTypeChoiceDtoCodeEnum),
          ) as SchoolInstitutionTypeChoiceDtoCodeEnum;
          result.code = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolInstitutionTypeChoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolInstitutionTypeChoiceDtoBuilder();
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

class SchoolInstitutionTypeChoiceDtoCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRE_PRIMARY')
  static const SchoolInstitutionTypeChoiceDtoCodeEnum PRE_PRIMARY =
      _$schoolInstitutionTypeChoiceDtoCodeEnum_PRE_PRIMARY;
  @BuiltValueEnumConst(wireName: r'PRIMARY')
  static const SchoolInstitutionTypeChoiceDtoCodeEnum PRIMARY =
      _$schoolInstitutionTypeChoiceDtoCodeEnum_PRIMARY;
  @BuiltValueEnumConst(wireName: r'SECONDARY')
  static const SchoolInstitutionTypeChoiceDtoCodeEnum SECONDARY =
      _$schoolInstitutionTypeChoiceDtoCodeEnum_SECONDARY;
  @BuiltValueEnumConst(wireName: r'COLLEGE')
  static const SchoolInstitutionTypeChoiceDtoCodeEnum COLLEGE =
      _$schoolInstitutionTypeChoiceDtoCodeEnum_COLLEGE;
  @BuiltValueEnumConst(wireName: r'POLYTECHNIC')
  static const SchoolInstitutionTypeChoiceDtoCodeEnum POLYTECHNIC =
      _$schoolInstitutionTypeChoiceDtoCodeEnum_POLYTECHNIC;
  @BuiltValueEnumConst(wireName: r'TVET')
  static const SchoolInstitutionTypeChoiceDtoCodeEnum TVET =
      _$schoolInstitutionTypeChoiceDtoCodeEnum_TVET;
  @BuiltValueEnumConst(wireName: r'UNIVERSITY')
  static const SchoolInstitutionTypeChoiceDtoCodeEnum UNIVERSITY =
      _$schoolInstitutionTypeChoiceDtoCodeEnum_UNIVERSITY;

  static Serializer<SchoolInstitutionTypeChoiceDtoCodeEnum> get serializer =>
      _$schoolInstitutionTypeChoiceDtoCodeEnumSerializer;

  const SchoolInstitutionTypeChoiceDtoCodeEnum._(String name) : super(name);

  static BuiltSet<SchoolInstitutionTypeChoiceDtoCodeEnum> get values =>
      _$schoolInstitutionTypeChoiceDtoCodeEnumValues;
  static SchoolInstitutionTypeChoiceDtoCodeEnum valueOf(String name) =>
      _$schoolInstitutionTypeChoiceDtoCodeEnumValueOf(name);
}
