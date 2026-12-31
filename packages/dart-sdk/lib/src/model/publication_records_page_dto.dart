//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/publication_records_meta_dto.dart';
import 'package:brightpath_api/src/model/publication_record_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publication_records_page_dto.g.dart';

/// PublicationRecordsPageDto
///
/// Properties:
/// * [grantId] - The caller's own naming grant for this family
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class PublicationRecordsPageDto
    implements
        Built<PublicationRecordsPageDto, PublicationRecordsPageDtoBuilder> {
  /// The caller's own naming grant for this family
  @BuiltValueField(wireName: r'grant_id')
  String get grantId;

  @BuiltValueField(wireName: r'pagination')
  PublicationRecordsPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<PublicationRecordItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  PublicationRecordsMetaDto get meta;

  PublicationRecordsPageDto._();

  factory PublicationRecordsPageDto(
          [void updates(PublicationRecordsPageDtoBuilder b)]) =
      _$PublicationRecordsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublicationRecordsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublicationRecordsPageDto> get serializer =>
      _$PublicationRecordsPageDtoSerializer();
}

class _$PublicationRecordsPageDtoSerializer
    implements PrimitiveSerializer<PublicationRecordsPageDto> {
  @override
  final Iterable<Type> types = const [
    PublicationRecordsPageDto,
    _$PublicationRecordsPageDto
  ];

  @override
  final String wireName = r'PublicationRecordsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublicationRecordsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'grant_id';
    yield serializers.serialize(
      object.grantId,
      specifiedType: const FullType(String),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(PublicationRecordsPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(PublicationRecordItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(PublicationRecordsMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublicationRecordsPageDto object, {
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
    required PublicationRecordsPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.grantId = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(PublicationRecordsPageDtoPaginationEnum),
          ) as PublicationRecordsPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PublicationRecordItemDto)]),
          ) as BuiltList<PublicationRecordItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PublicationRecordsMetaDto),
          ) as PublicationRecordsMetaDto;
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
  PublicationRecordsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublicationRecordsPageDtoBuilder();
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

class PublicationRecordsPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PublicationRecordsPageDtoPaginationEnum LIVE_KEYSET =
      _$publicationRecordsPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PublicationRecordsPageDtoPaginationEnum> get serializer =>
      _$publicationRecordsPageDtoPaginationEnumSerializer;

  const PublicationRecordsPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PublicationRecordsPageDtoPaginationEnum> get values =>
      _$publicationRecordsPageDtoPaginationEnumValues;
  static PublicationRecordsPageDtoPaginationEnum valueOf(String name) =>
      _$publicationRecordsPageDtoPaginationEnumValueOf(name);
}
