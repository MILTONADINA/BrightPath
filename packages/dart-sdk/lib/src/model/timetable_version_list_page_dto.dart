//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/timetable_version_list_item_dto.dart';
import 'package:brightpath_api/src/model/timetable_version_list_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_list_page_dto.g.dart';

/// TimetableVersionListPageDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [data]
/// * [meta]
@BuiltValue()
abstract class TimetableVersionListPageDto
    implements
        Built<TimetableVersionListPageDto, TimetableVersionListPageDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  TimetableVersionListPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<TimetableVersionListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  TimetableVersionListPageMetaDto get meta;

  TimetableVersionListPageDto._();

  factory TimetableVersionListPageDto(
          [void updates(TimetableVersionListPageDtoBuilder b)]) =
      _$TimetableVersionListPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionListPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionListPageDto> get serializer =>
      _$TimetableVersionListPageDtoSerializer();
}

class _$TimetableVersionListPageDtoSerializer
    implements PrimitiveSerializer<TimetableVersionListPageDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionListPageDto,
    _$TimetableVersionListPageDto
  ];

  @override
  final String wireName = r'TimetableVersionListPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionListPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(TimetableVersionListPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(TimetableVersionListItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TimetableVersionListPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionListPageDto object, {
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
    required TimetableVersionListPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(TimetableVersionListPageDtoPaginationEnum),
          ) as TimetableVersionListPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(TimetableVersionListItemDto)]),
          ) as BuiltList<TimetableVersionListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TimetableVersionListPageMetaDto),
          ) as TimetableVersionListPageMetaDto;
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
  TimetableVersionListPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionListPageDtoBuilder();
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

class TimetableVersionListPageDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const TimetableVersionListPageDtoPaginationEnum LIVE_KEYSET =
      _$timetableVersionListPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<TimetableVersionListPageDtoPaginationEnum> get serializer =>
      _$timetableVersionListPageDtoPaginationEnumSerializer;

  const TimetableVersionListPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<TimetableVersionListPageDtoPaginationEnum> get values =>
      _$timetableVersionListPageDtoPaginationEnumValues;
  static TimetableVersionListPageDtoPaginationEnum valueOf(String name) =>
      _$timetableVersionListPageDtoPaginationEnumValueOf(name);
}
