//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/cohort_section_link_list_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_section_link_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_section_link_page_dto.g.dart';

/// CohortSectionLinkPageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class CohortSectionLinkPageDto
    implements
        Built<CohortSectionLinkPageDto, CohortSectionLinkPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<CohortSectionLinkListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  CohortSectionLinkPageMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  CohortSectionLinkPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  CohortSectionLinkPageDto._();

  factory CohortSectionLinkPageDto(
          [void updates(CohortSectionLinkPageDtoBuilder b)]) =
      _$CohortSectionLinkPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortSectionLinkPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortSectionLinkPageDto> get serializer =>
      _$CohortSectionLinkPageDtoSerializer();
}

class _$CohortSectionLinkPageDtoSerializer
    implements PrimitiveSerializer<CohortSectionLinkPageDto> {
  @override
  final Iterable<Type> types = const [
    CohortSectionLinkPageDto,
    _$CohortSectionLinkPageDto
  ];

  @override
  final String wireName = r'CohortSectionLinkPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortSectionLinkPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(CohortSectionLinkListItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CohortSectionLinkPageMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CohortSectionLinkPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortSectionLinkPageDto object, {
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
    required CohortSectionLinkPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CohortSectionLinkListItemDto)]),
          ) as BuiltList<CohortSectionLinkListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CohortSectionLinkPageMetaDto),
          ) as CohortSectionLinkPageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CohortSectionLinkPageDtoPaginationEnum),
          ) as CohortSectionLinkPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortSectionLinkPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortSectionLinkPageDtoBuilder();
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

class CohortSectionLinkPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CohortSectionLinkPageDtoPaginationEnum LIVE_KEYSET =
      _$cohortSectionLinkPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CohortSectionLinkPageDtoPaginationEnum> get serializer =>
      _$cohortSectionLinkPageDtoPaginationEnumSerializer;

  const CohortSectionLinkPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CohortSectionLinkPageDtoPaginationEnum> get values =>
      _$cohortSectionLinkPageDtoPaginationEnumValues;
  static CohortSectionLinkPageDtoPaginationEnum valueOf(String name) =>
      _$cohortSectionLinkPageDtoPaginationEnumValueOf(name);
}
