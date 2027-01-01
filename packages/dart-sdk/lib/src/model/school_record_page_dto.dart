//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/school_record_list_item_dto.dart';
import 'package:brightpath_api/src/model/school_record_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_record_page_dto.g.dart';

/// SchoolRecordPageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class SchoolRecordPageDto
    implements Built<SchoolRecordPageDto, SchoolRecordPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<SchoolRecordListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  SchoolRecordPageMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  SchoolRecordPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  SchoolRecordPageDto._();

  factory SchoolRecordPageDto([void updates(SchoolRecordPageDtoBuilder b)]) =
      _$SchoolRecordPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolRecordPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolRecordPageDto> get serializer =>
      _$SchoolRecordPageDtoSerializer();
}

class _$SchoolRecordPageDtoSerializer
    implements PrimitiveSerializer<SchoolRecordPageDto> {
  @override
  final Iterable<Type> types = const [
    SchoolRecordPageDto,
    _$SchoolRecordPageDto
  ];

  @override
  final String wireName = r'SchoolRecordPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolRecordPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(SchoolRecordListItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(SchoolRecordPageMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(SchoolRecordPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolRecordPageDto object, {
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
    required SchoolRecordPageDtoBuilder result,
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
                const FullType(BuiltList, [FullType(SchoolRecordListItemDto)]),
          ) as BuiltList<SchoolRecordListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SchoolRecordPageMetaDto),
          ) as SchoolRecordPageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SchoolRecordPageDtoPaginationEnum),
          ) as SchoolRecordPageDtoPaginationEnum;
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
  SchoolRecordPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolRecordPageDtoBuilder();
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

class SchoolRecordPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const SchoolRecordPageDtoPaginationEnum LIVE_KEYSET =
      _$schoolRecordPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<SchoolRecordPageDtoPaginationEnum> get serializer =>
      _$schoolRecordPageDtoPaginationEnumSerializer;

  const SchoolRecordPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<SchoolRecordPageDtoPaginationEnum> get values =>
      _$schoolRecordPageDtoPaginationEnumValues;
  static SchoolRecordPageDtoPaginationEnum valueOf(String name) =>
      _$schoolRecordPageDtoPaginationEnumValueOf(name);
}
