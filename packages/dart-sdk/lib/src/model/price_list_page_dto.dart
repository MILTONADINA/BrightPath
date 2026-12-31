//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/price_list_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'price_list_page_dto.g.dart';

/// PriceListPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class PriceListPageDto
    implements Built<PriceListPageDto, PriceListPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<PriceListVersionDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  PriceListPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  PriceListPageDto._();

  factory PriceListPageDto([void updates(PriceListPageDtoBuilder b)]) =
      _$PriceListPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PriceListPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PriceListPageDto> get serializer =>
      _$PriceListPageDtoSerializer();
}

class _$PriceListPageDtoSerializer
    implements PrimitiveSerializer<PriceListPageDto> {
  @override
  final Iterable<Type> types = const [PriceListPageDto, _$PriceListPageDto];

  @override
  final String wireName = r'PriceListPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PriceListPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(PriceListVersionDto)]),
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
      specifiedType: const FullType(PriceListPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PriceListPageDto object, {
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
    required PriceListPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PriceListVersionDto)]),
          ) as BuiltList<PriceListVersionDto>;
          result.items.replace(valueDes);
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
            specifiedType: const FullType(PriceListPageDtoPaginationEnum),
          ) as PriceListPageDtoPaginationEnum;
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
  PriceListPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PriceListPageDtoBuilder();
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

class PriceListPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PriceListPageDtoPaginationEnum LIVE_KEYSET =
      _$priceListPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PriceListPageDtoPaginationEnum> get serializer =>
      _$priceListPageDtoPaginationEnumSerializer;

  const PriceListPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PriceListPageDtoPaginationEnum> get values =>
      _$priceListPageDtoPaginationEnumValues;
  static PriceListPageDtoPaginationEnum valueOf(String name) =>
      _$priceListPageDtoPaginationEnumValueOf(name);
}
