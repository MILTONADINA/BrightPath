//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/locale_policy_schema_variant_publication_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_schema_variant_publication_page_dto.g.dart';

/// LocalePolicySchemaVariantPublicationPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LocalePolicySchemaVariantPublicationPageDto
    implements
        Built<LocalePolicySchemaVariantPublicationPageDto,
            LocalePolicySchemaVariantPublicationPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LocalePolicySchemaVariantPublicationPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<LocalePolicySchemaVariantPublicationDto> get data;

  @BuiltValueField(wireName: r'meta')
  LocalePolicyPageMetaDto get meta;

  LocalePolicySchemaVariantPublicationPageDto._();

  factory LocalePolicySchemaVariantPublicationPageDto(
          [void updates(
              LocalePolicySchemaVariantPublicationPageDtoBuilder b)]) =
      _$LocalePolicySchemaVariantPublicationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicySchemaVariantPublicationPageDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicySchemaVariantPublicationPageDto>
      get serializer =>
          _$LocalePolicySchemaVariantPublicationPageDtoSerializer();
}

class _$LocalePolicySchemaVariantPublicationPageDtoSerializer
    implements
        PrimitiveSerializer<LocalePolicySchemaVariantPublicationPageDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicySchemaVariantPublicationPageDto,
    _$LocalePolicySchemaVariantPublicationPageDto
  ];

  @override
  final String wireName = r'LocalePolicySchemaVariantPublicationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicySchemaVariantPublicationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(
          LocalePolicySchemaVariantPublicationPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(LocalePolicySchemaVariantPublicationDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LocalePolicyPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicySchemaVariantPublicationPageDto object, {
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
    required LocalePolicySchemaVariantPublicationPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                LocalePolicySchemaVariantPublicationPageDtoPaginationEnum),
          ) as LocalePolicySchemaVariantPublicationPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(LocalePolicySchemaVariantPublicationDto)]),
          ) as BuiltList<LocalePolicySchemaVariantPublicationDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LocalePolicyPageMetaDto),
          ) as LocalePolicyPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicySchemaVariantPublicationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicySchemaVariantPublicationPageDtoBuilder();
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

class LocalePolicySchemaVariantPublicationPageDtoPaginationEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LocalePolicySchemaVariantPublicationPageDtoPaginationEnum
      LIVE_KEYSET =
      _$localePolicySchemaVariantPublicationPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LocalePolicySchemaVariantPublicationPageDtoPaginationEnum>
      get serializer =>
          _$localePolicySchemaVariantPublicationPageDtoPaginationEnumSerializer;

  const LocalePolicySchemaVariantPublicationPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<LocalePolicySchemaVariantPublicationPageDtoPaginationEnum>
      get values =>
          _$localePolicySchemaVariantPublicationPageDtoPaginationEnumValues;
  static LocalePolicySchemaVariantPublicationPageDtoPaginationEnum valueOf(
          String name) =>
      _$localePolicySchemaVariantPublicationPageDtoPaginationEnumValueOf(name);
}
