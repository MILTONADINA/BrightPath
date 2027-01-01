//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_schema_variant_dto.g.dart';

/// SchoolSchemaVariantDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [name]
/// * [code]
/// * [version]
/// * [effectiveFrom]
@BuiltValue()
abstract class SchoolSchemaVariantDto
    implements Built<SchoolSchemaVariantDto, SchoolSchemaVariantDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  SchoolSchemaVariantDtoKindEnum get kind;
  // enum kindEnum {  curriculum,  calendar,  accreditor,  };

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'version')
  String get version;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  SchoolSchemaVariantDto._();

  factory SchoolSchemaVariantDto(
          [void updates(SchoolSchemaVariantDtoBuilder b)]) =
      _$SchoolSchemaVariantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolSchemaVariantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolSchemaVariantDto> get serializer =>
      _$SchoolSchemaVariantDtoSerializer();
}

class _$SchoolSchemaVariantDtoSerializer
    implements PrimitiveSerializer<SchoolSchemaVariantDto> {
  @override
  final Iterable<Type> types = const [
    SchoolSchemaVariantDto,
    _$SchoolSchemaVariantDto
  ];

  @override
  final String wireName = r'SchoolSchemaVariantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolSchemaVariantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(SchoolSchemaVariantDtoKindEnum),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolSchemaVariantDto object, {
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
    required SchoolSchemaVariantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SchoolSchemaVariantDtoKindEnum),
          ) as SchoolSchemaVariantDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.version = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolSchemaVariantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolSchemaVariantDtoBuilder();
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

class SchoolSchemaVariantDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'curriculum')
  static const SchoolSchemaVariantDtoKindEnum curriculum =
      _$schoolSchemaVariantDtoKindEnum_curriculum;
  @BuiltValueEnumConst(wireName: r'calendar')
  static const SchoolSchemaVariantDtoKindEnum calendar =
      _$schoolSchemaVariantDtoKindEnum_calendar;
  @BuiltValueEnumConst(wireName: r'accreditor')
  static const SchoolSchemaVariantDtoKindEnum accreditor =
      _$schoolSchemaVariantDtoKindEnum_accreditor;

  static Serializer<SchoolSchemaVariantDtoKindEnum> get serializer =>
      _$schoolSchemaVariantDtoKindEnumSerializer;

  const SchoolSchemaVariantDtoKindEnum._(String name) : super(name);

  static BuiltSet<SchoolSchemaVariantDtoKindEnum> get values =>
      _$schoolSchemaVariantDtoKindEnumValues;
  static SchoolSchemaVariantDtoKindEnum valueOf(String name) =>
      _$schoolSchemaVariantDtoKindEnumValueOf(name);
}
