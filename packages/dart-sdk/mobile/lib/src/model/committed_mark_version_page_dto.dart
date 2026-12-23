//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_mobile_api/src/model/page_meta_dto.dart';
import 'package:brightpath_mobile_api/src/model/committed_mark_version_dto.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'committed_mark_version_page_dto.g.dart';

/// CommittedMarkVersionPageDto
///
/// Properties:
/// * [pagination]
/// * [pagingMode]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class CommittedMarkVersionPageDto
    implements
        Built<CommittedMarkVersionPageDto, CommittedMarkVersionPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  CommittedMarkVersionPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'paging_mode')
  CommittedMarkVersionPageDtoPagingModeEnum get pagingMode;
  // enum pagingModeEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<CommittedMarkVersionDto> get data;

  @BuiltValueField(wireName: r'meta')
  PageMetaDto get meta;

  CommittedMarkVersionPageDto._();

  factory CommittedMarkVersionPageDto(
          [void updates(CommittedMarkVersionPageDtoBuilder b)]) =
      _$CommittedMarkVersionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommittedMarkVersionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommittedMarkVersionPageDto> get serializer =>
      _$CommittedMarkVersionPageDtoSerializer();
}

class _$CommittedMarkVersionPageDtoSerializer
    implements PrimitiveSerializer<CommittedMarkVersionPageDto> {
  @override
  final Iterable<Type> types = const [
    CommittedMarkVersionPageDto,
    _$CommittedMarkVersionPageDto
  ];

  @override
  final String wireName = r'CommittedMarkVersionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommittedMarkVersionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CommittedMarkVersionPageDtoPaginationEnum),
    );
    yield r'paging_mode';
    yield serializers.serialize(
      object.pagingMode,
      specifiedType: const FullType(CommittedMarkVersionPageDtoPagingModeEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(CommittedMarkVersionDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(PageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommittedMarkVersionPageDto object, {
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
    required CommittedMarkVersionPageDtoBuilder result,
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
                const FullType(CommittedMarkVersionPageDtoPaginationEnum),
          ) as CommittedMarkVersionPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'paging_mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CommittedMarkVersionPageDtoPagingModeEnum),
          ) as CommittedMarkVersionPageDtoPagingModeEnum;
          result.pagingMode = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(CommittedMarkVersionDto)]),
          ) as BuiltList<CommittedMarkVersionDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PageMetaDto),
          ) as PageMetaDto;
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
  CommittedMarkVersionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommittedMarkVersionPageDtoBuilder();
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

class CommittedMarkVersionPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommittedMarkVersionPageDtoPaginationEnum LIVE_KEYSET =
      _$committedMarkVersionPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CommittedMarkVersionPageDtoPaginationEnum> get serializer =>
      _$committedMarkVersionPageDtoPaginationEnumSerializer;

  const CommittedMarkVersionPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CommittedMarkVersionPageDtoPaginationEnum> get values =>
      _$committedMarkVersionPageDtoPaginationEnumValues;
  static CommittedMarkVersionPageDtoPaginationEnum valueOf(String name) =>
      _$committedMarkVersionPageDtoPaginationEnumValueOf(name);
}

class CommittedMarkVersionPageDtoPagingModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommittedMarkVersionPageDtoPagingModeEnum LIVE_KEYSET =
      _$committedMarkVersionPageDtoPagingModeEnum_LIVE_KEYSET;

  static Serializer<CommittedMarkVersionPageDtoPagingModeEnum> get serializer =>
      _$committedMarkVersionPageDtoPagingModeEnumSerializer;

  const CommittedMarkVersionPageDtoPagingModeEnum._(String name) : super(name);

  static BuiltSet<CommittedMarkVersionPageDtoPagingModeEnum> get values =>
      _$committedMarkVersionPageDtoPagingModeEnumValues;
  static CommittedMarkVersionPageDtoPagingModeEnum valueOf(String name) =>
      _$committedMarkVersionPageDtoPagingModeEnumValueOf(name);
}
