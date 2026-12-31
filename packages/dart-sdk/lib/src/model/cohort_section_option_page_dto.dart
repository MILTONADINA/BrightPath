//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_section_link_page_meta_dto.dart';
import 'package:brightpath_api/src/model/cohort_section_option_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_section_option_page_dto.g.dart';

/// CohortSectionOptionPageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class CohortSectionOptionPageDto
    implements
        Built<CohortSectionOptionPageDto, CohortSectionOptionPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<CohortSectionOptionDto> get data;

  @BuiltValueField(wireName: r'meta')
  CohortSectionLinkPageMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  CohortSectionOptionPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  CohortSectionOptionPageDto._();

  factory CohortSectionOptionPageDto(
          [void updates(CohortSectionOptionPageDtoBuilder b)]) =
      _$CohortSectionOptionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortSectionOptionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortSectionOptionPageDto> get serializer =>
      _$CohortSectionOptionPageDtoSerializer();
}

class _$CohortSectionOptionPageDtoSerializer
    implements PrimitiveSerializer<CohortSectionOptionPageDto> {
  @override
  final Iterable<Type> types = const [
    CohortSectionOptionPageDto,
    _$CohortSectionOptionPageDto
  ];

  @override
  final String wireName = r'CohortSectionOptionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortSectionOptionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(CohortSectionOptionDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CohortSectionLinkPageMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CohortSectionOptionPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortSectionOptionPageDto object, {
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
    required CohortSectionOptionPageDtoBuilder result,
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
                const FullType(BuiltList, [FullType(CohortSectionOptionDto)]),
          ) as BuiltList<CohortSectionOptionDto>;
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
                const FullType(CohortSectionOptionPageDtoPaginationEnum),
          ) as CohortSectionOptionPageDtoPaginationEnum;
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
  CohortSectionOptionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortSectionOptionPageDtoBuilder();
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

class CohortSectionOptionPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CohortSectionOptionPageDtoPaginationEnum LIVE_KEYSET =
      _$cohortSectionOptionPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CohortSectionOptionPageDtoPaginationEnum> get serializer =>
      _$cohortSectionOptionPageDtoPaginationEnumSerializer;

  const CohortSectionOptionPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CohortSectionOptionPageDtoPaginationEnum> get values =>
      _$cohortSectionOptionPageDtoPaginationEnumValues;
  static CohortSectionOptionPageDtoPaginationEnum valueOf(String name) =>
      _$cohortSectionOptionPageDtoPaginationEnumValueOf(name);
}
