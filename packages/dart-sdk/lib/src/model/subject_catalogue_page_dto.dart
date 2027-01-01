//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/subject_catalogue_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/subject_catalogue_list_item_dto.dart';
import 'package:brightpath_api/src/model/subject_catalogue_choice_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subject_catalogue_page_dto.g.dart';

/// SubjectCataloguePageDto
///
/// Properties:
/// * [subjects]
/// * [subjectsOverflow]
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class SubjectCataloguePageDto
    implements Built<SubjectCataloguePageDto, SubjectCataloguePageDtoBuilder> {
  @BuiltValueField(wireName: r'subjects')
  BuiltList<SubjectCatalogueChoiceDto> get subjects;

  @BuiltValueField(wireName: r'subjectsOverflow')
  bool get subjectsOverflow;

  @BuiltValueField(wireName: r'pagination')
  SubjectCataloguePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<SubjectCatalogueListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  SubjectCataloguePageMetaDto get meta;

  SubjectCataloguePageDto._();

  factory SubjectCataloguePageDto(
          [void updates(SubjectCataloguePageDtoBuilder b)]) =
      _$SubjectCataloguePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubjectCataloguePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubjectCataloguePageDto> get serializer =>
      _$SubjectCataloguePageDtoSerializer();
}

class _$SubjectCataloguePageDtoSerializer
    implements PrimitiveSerializer<SubjectCataloguePageDto> {
  @override
  final Iterable<Type> types = const [
    SubjectCataloguePageDto,
    _$SubjectCataloguePageDto
  ];

  @override
  final String wireName = r'SubjectCataloguePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubjectCataloguePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subjects';
    yield serializers.serialize(
      object.subjects,
      specifiedType:
          const FullType(BuiltList, [FullType(SubjectCatalogueChoiceDto)]),
    );
    yield r'subjectsOverflow';
    yield serializers.serialize(
      object.subjectsOverflow,
      specifiedType: const FullType(bool),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(SubjectCataloguePageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(SubjectCatalogueListItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(SubjectCataloguePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubjectCataloguePageDto object, {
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
    required SubjectCataloguePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subjects':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(SubjectCatalogueChoiceDto)]),
          ) as BuiltList<SubjectCatalogueChoiceDto>;
          result.subjects.replace(valueDes);
          break;
        case r'subjectsOverflow':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.subjectsOverflow = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SubjectCataloguePageDtoPaginationEnum),
          ) as SubjectCataloguePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(SubjectCatalogueListItemDto)]),
          ) as BuiltList<SubjectCatalogueListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SubjectCataloguePageMetaDto),
          ) as SubjectCataloguePageMetaDto;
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
  SubjectCataloguePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubjectCataloguePageDtoBuilder();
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

class SubjectCataloguePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const SubjectCataloguePageDtoPaginationEnum LIVE_KEYSET =
      _$subjectCataloguePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<SubjectCataloguePageDtoPaginationEnum> get serializer =>
      _$subjectCataloguePageDtoPaginationEnumSerializer;

  const SubjectCataloguePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<SubjectCataloguePageDtoPaginationEnum> get values =>
      _$subjectCataloguePageDtoPaginationEnumValues;
  static SubjectCataloguePageDtoPaginationEnum valueOf(String name) =>
      _$subjectCataloguePageDtoPaginationEnumValueOf(name);
}
