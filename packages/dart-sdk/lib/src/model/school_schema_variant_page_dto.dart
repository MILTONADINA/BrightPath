//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/school_schema_variant_dto.dart';
import 'package:brightpath_api/src/model/locale_policy_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_schema_variant_page_dto.g.dart';

/// SchoolSchemaVariantPageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
/// * [institutionType] - The type listed for; null when the school is not classified
@BuiltValue()
abstract class SchoolSchemaVariantPageDto
    implements
        Built<SchoolSchemaVariantPageDto, SchoolSchemaVariantPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<SchoolSchemaVariantDto> get data;

  @BuiltValueField(wireName: r'meta')
  LocalePolicyPageMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  SchoolSchemaVariantPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  /// The type listed for; null when the school is not classified
  @BuiltValueField(wireName: r'institution_type')
  String? get institutionType;

  SchoolSchemaVariantPageDto._();

  factory SchoolSchemaVariantPageDto(
          [void updates(SchoolSchemaVariantPageDtoBuilder b)]) =
      _$SchoolSchemaVariantPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolSchemaVariantPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolSchemaVariantPageDto> get serializer =>
      _$SchoolSchemaVariantPageDtoSerializer();
}

class _$SchoolSchemaVariantPageDtoSerializer
    implements PrimitiveSerializer<SchoolSchemaVariantPageDto> {
  @override
  final Iterable<Type> types = const [
    SchoolSchemaVariantPageDto,
    _$SchoolSchemaVariantPageDto
  ];

  @override
  final String wireName = r'SchoolSchemaVariantPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolSchemaVariantPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(SchoolSchemaVariantDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LocalePolicyPageMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(SchoolSchemaVariantPageDtoPaginationEnum),
    );
    yield r'institution_type';
    yield object.institutionType == null
        ? null
        : serializers.serialize(
            object.institutionType,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolSchemaVariantPageDto object, {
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
    required SchoolSchemaVariantPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(SchoolSchemaVariantDto)]),
          ) as BuiltList<SchoolSchemaVariantDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LocalePolicyPageMetaDto),
          ) as LocalePolicyPageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SchoolSchemaVariantPageDtoPaginationEnum),
          ) as SchoolSchemaVariantPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'institution_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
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
  SchoolSchemaVariantPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolSchemaVariantPageDtoBuilder();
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

class SchoolSchemaVariantPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const SchoolSchemaVariantPageDtoPaginationEnum LIVE_KEYSET =
      _$schoolSchemaVariantPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<SchoolSchemaVariantPageDtoPaginationEnum> get serializer =>
      _$schoolSchemaVariantPageDtoPaginationEnumSerializer;

  const SchoolSchemaVariantPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<SchoolSchemaVariantPageDtoPaginationEnum> get values =>
      _$schoolSchemaVariantPageDtoPaginationEnumValues;
  static SchoolSchemaVariantPageDtoPaginationEnum valueOf(String name) =>
      _$schoolSchemaVariantPageDtoPaginationEnumValueOf(name);
}
