//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/capability_catalogue_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'capability_catalogue_page_dto.g.dart';

/// CapabilityCataloguePageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
@BuiltValue()
abstract class CapabilityCataloguePageDto
    implements
        Built<CapabilityCataloguePageDto, CapabilityCataloguePageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  CapabilityCataloguePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CapabilityCatalogueItemDto> get items;

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  CapabilityCataloguePageDto._();

  factory CapabilityCataloguePageDto(
          [void updates(CapabilityCataloguePageDtoBuilder b)]) =
      _$CapabilityCataloguePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CapabilityCataloguePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CapabilityCataloguePageDto> get serializer =>
      _$CapabilityCataloguePageDtoSerializer();
}

class _$CapabilityCataloguePageDtoSerializer
    implements PrimitiveSerializer<CapabilityCataloguePageDto> {
  @override
  final Iterable<Type> types = const [
    CapabilityCataloguePageDto,
    _$CapabilityCataloguePageDto
  ];

  @override
  final String wireName = r'CapabilityCataloguePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CapabilityCataloguePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CapabilityCataloguePageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CapabilityCatalogueItemDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CapabilityCataloguePageDto object, {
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
    required CapabilityCataloguePageDtoBuilder result,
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
                const FullType(CapabilityCataloguePageDtoPaginationEnum),
          ) as CapabilityCataloguePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CapabilityCatalogueItemDto)]),
          ) as BuiltList<CapabilityCatalogueItemDto>;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CapabilityCataloguePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CapabilityCataloguePageDtoBuilder();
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

class CapabilityCataloguePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CapabilityCataloguePageDtoPaginationEnum LIVE_KEYSET =
      _$capabilityCataloguePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CapabilityCataloguePageDtoPaginationEnum> get serializer =>
      _$capabilityCataloguePageDtoPaginationEnumSerializer;

  const CapabilityCataloguePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CapabilityCataloguePageDtoPaginationEnum> get values =>
      _$capabilityCataloguePageDtoPaginationEnumValues;
  static CapabilityCataloguePageDtoPaginationEnum valueOf(String name) =>
      _$capabilityCataloguePageDtoPaginationEnumValueOf(name);
}
