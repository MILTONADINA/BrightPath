//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_schema_variant_draft_dto.dart';
import 'package:brightpath_api/src/model/locale_policy_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_schema_variant_draft_page_dto.g.dart';

/// LocalePolicySchemaVariantDraftPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LocalePolicySchemaVariantDraftPageDto
    implements
        Built<LocalePolicySchemaVariantDraftPageDto,
            LocalePolicySchemaVariantDraftPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LocalePolicySchemaVariantDraftPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<LocalePolicySchemaVariantDraftDto> get data;

  @BuiltValueField(wireName: r'meta')
  LocalePolicyPageMetaDto get meta;

  LocalePolicySchemaVariantDraftPageDto._();

  factory LocalePolicySchemaVariantDraftPageDto(
          [void updates(LocalePolicySchemaVariantDraftPageDtoBuilder b)]) =
      _$LocalePolicySchemaVariantDraftPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicySchemaVariantDraftPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicySchemaVariantDraftPageDto> get serializer =>
      _$LocalePolicySchemaVariantDraftPageDtoSerializer();
}

class _$LocalePolicySchemaVariantDraftPageDtoSerializer
    implements PrimitiveSerializer<LocalePolicySchemaVariantDraftPageDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicySchemaVariantDraftPageDto,
    _$LocalePolicySchemaVariantDraftPageDto
  ];

  @override
  final String wireName = r'LocalePolicySchemaVariantDraftPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicySchemaVariantDraftPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(LocalePolicySchemaVariantDraftPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(LocalePolicySchemaVariantDraftDto)]),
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
    LocalePolicySchemaVariantDraftPageDto object, {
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
    required LocalePolicySchemaVariantDraftPageDtoBuilder result,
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
                LocalePolicySchemaVariantDraftPageDtoPaginationEnum),
          ) as LocalePolicySchemaVariantDraftPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(LocalePolicySchemaVariantDraftDto)]),
          ) as BuiltList<LocalePolicySchemaVariantDraftDto>;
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
  LocalePolicySchemaVariantDraftPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicySchemaVariantDraftPageDtoBuilder();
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

class LocalePolicySchemaVariantDraftPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LocalePolicySchemaVariantDraftPageDtoPaginationEnum LIVE_KEYSET =
      _$localePolicySchemaVariantDraftPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LocalePolicySchemaVariantDraftPageDtoPaginationEnum>
      get serializer =>
          _$localePolicySchemaVariantDraftPageDtoPaginationEnumSerializer;

  const LocalePolicySchemaVariantDraftPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<LocalePolicySchemaVariantDraftPageDtoPaginationEnum>
      get values => _$localePolicySchemaVariantDraftPageDtoPaginationEnumValues;
  static LocalePolicySchemaVariantDraftPageDtoPaginationEnum valueOf(
          String name) =>
      _$localePolicySchemaVariantDraftPageDtoPaginationEnumValueOf(name);
}
