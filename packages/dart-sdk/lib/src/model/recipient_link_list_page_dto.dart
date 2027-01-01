//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/recipient_link_list_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recipient_link_list_page_dto.g.dart';

/// RecipientLinkListPageDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class RecipientLinkListPageDto
    implements
        Built<RecipientLinkListPageDto, RecipientLinkListPageDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  RecipientLinkListPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<RecipientLinkListItemDto> get items;

  RecipientLinkListPageDto._();

  factory RecipientLinkListPageDto(
          [void updates(RecipientLinkListPageDtoBuilder b)]) =
      _$RecipientLinkListPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecipientLinkListPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecipientLinkListPageDto> get serializer =>
      _$RecipientLinkListPageDtoSerializer();
}

class _$RecipientLinkListPageDtoSerializer
    implements PrimitiveSerializer<RecipientLinkListPageDto> {
  @override
  final Iterable<Type> types = const [
    RecipientLinkListPageDto,
    _$RecipientLinkListPageDto
  ];

  @override
  final String wireName = r'RecipientLinkListPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecipientLinkListPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RecipientLinkListPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(RecipientLinkListItemDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecipientLinkListPageDto object, {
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
    required RecipientLinkListPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.total = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.limit = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RecipientLinkListPageDtoPaginationEnum),
          ) as RecipientLinkListPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(RecipientLinkListItemDto)]),
          ) as BuiltList<RecipientLinkListItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecipientLinkListPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecipientLinkListPageDtoBuilder();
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

class RecipientLinkListPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecipientLinkListPageDtoPaginationEnum LIVE_KEYSET =
      _$recipientLinkListPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecipientLinkListPageDtoPaginationEnum> get serializer =>
      _$recipientLinkListPageDtoPaginationEnumSerializer;

  const RecipientLinkListPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<RecipientLinkListPageDtoPaginationEnum> get values =>
      _$recipientLinkListPageDtoPaginationEnumValues;
  static RecipientLinkListPageDtoPaginationEnum valueOf(String name) =>
      _$recipientLinkListPageDtoPaginationEnumValueOf(name);
}
