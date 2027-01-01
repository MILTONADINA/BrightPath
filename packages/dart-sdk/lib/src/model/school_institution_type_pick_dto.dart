//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_institution_type_pick_dto.g.dart';

/// SchoolInstitutionTypePickDto
///
/// Properties:
/// * [intentId]
/// * [institutionType]
/// * [reason]
@BuiltValue()
abstract class SchoolInstitutionTypePickDto
    implements
        Built<SchoolInstitutionTypePickDto,
            SchoolInstitutionTypePickDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'institution_type')
  SchoolInstitutionTypePickDtoInstitutionTypeEnum get institutionType;
  // enum institutionTypeEnum {  PRE_PRIMARY,  PRIMARY,  SECONDARY,  COLLEGE,  POLYTECHNIC,  TVET,  UNIVERSITY,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  SchoolInstitutionTypePickDto._();

  factory SchoolInstitutionTypePickDto(
          [void updates(SchoolInstitutionTypePickDtoBuilder b)]) =
      _$SchoolInstitutionTypePickDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolInstitutionTypePickDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolInstitutionTypePickDto> get serializer =>
      _$SchoolInstitutionTypePickDtoSerializer();
}

class _$SchoolInstitutionTypePickDtoSerializer
    implements PrimitiveSerializer<SchoolInstitutionTypePickDto> {
  @override
  final Iterable<Type> types = const [
    SchoolInstitutionTypePickDto,
    _$SchoolInstitutionTypePickDto
  ];

  @override
  final String wireName = r'SchoolInstitutionTypePickDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolInstitutionTypePickDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType:
          const FullType(SchoolInstitutionTypePickDtoInstitutionTypeEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolInstitutionTypePickDto object, {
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
    required SchoolInstitutionTypePickDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'institution_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SchoolInstitutionTypePickDtoInstitutionTypeEnum),
          ) as SchoolInstitutionTypePickDtoInstitutionTypeEnum;
          result.institutionType = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolInstitutionTypePickDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolInstitutionTypePickDtoBuilder();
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

class SchoolInstitutionTypePickDtoInstitutionTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRE_PRIMARY')
  static const SchoolInstitutionTypePickDtoInstitutionTypeEnum PRE_PRIMARY =
      _$schoolInstitutionTypePickDtoInstitutionTypeEnum_PRE_PRIMARY;
  @BuiltValueEnumConst(wireName: r'PRIMARY')
  static const SchoolInstitutionTypePickDtoInstitutionTypeEnum PRIMARY =
      _$schoolInstitutionTypePickDtoInstitutionTypeEnum_PRIMARY;
  @BuiltValueEnumConst(wireName: r'SECONDARY')
  static const SchoolInstitutionTypePickDtoInstitutionTypeEnum SECONDARY =
      _$schoolInstitutionTypePickDtoInstitutionTypeEnum_SECONDARY;
  @BuiltValueEnumConst(wireName: r'COLLEGE')
  static const SchoolInstitutionTypePickDtoInstitutionTypeEnum COLLEGE =
      _$schoolInstitutionTypePickDtoInstitutionTypeEnum_COLLEGE;
  @BuiltValueEnumConst(wireName: r'POLYTECHNIC')
  static const SchoolInstitutionTypePickDtoInstitutionTypeEnum POLYTECHNIC =
      _$schoolInstitutionTypePickDtoInstitutionTypeEnum_POLYTECHNIC;
  @BuiltValueEnumConst(wireName: r'TVET')
  static const SchoolInstitutionTypePickDtoInstitutionTypeEnum TVET =
      _$schoolInstitutionTypePickDtoInstitutionTypeEnum_TVET;
  @BuiltValueEnumConst(wireName: r'UNIVERSITY')
  static const SchoolInstitutionTypePickDtoInstitutionTypeEnum UNIVERSITY =
      _$schoolInstitutionTypePickDtoInstitutionTypeEnum_UNIVERSITY;

  static Serializer<SchoolInstitutionTypePickDtoInstitutionTypeEnum>
      get serializer =>
          _$schoolInstitutionTypePickDtoInstitutionTypeEnumSerializer;

  const SchoolInstitutionTypePickDtoInstitutionTypeEnum._(String name)
      : super(name);

  static BuiltSet<SchoolInstitutionTypePickDtoInstitutionTypeEnum> get values =>
      _$schoolInstitutionTypePickDtoInstitutionTypeEnumValues;
  static SchoolInstitutionTypePickDtoInstitutionTypeEnum valueOf(String name) =>
      _$schoolInstitutionTypePickDtoInstitutionTypeEnumValueOf(name);
}
