//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/named_capability_grant_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'named_capability_grant_page_dto.g.dart';

/// NamedCapabilityGrantPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
@BuiltValue()
abstract class NamedCapabilityGrantPageDto
    implements
        Built<NamedCapabilityGrantPageDto, NamedCapabilityGrantPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  NamedCapabilityGrantPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<NamedCapabilityGrantDto> get items;

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  NamedCapabilityGrantPageDto._();

  factory NamedCapabilityGrantPageDto(
          [void updates(NamedCapabilityGrantPageDtoBuilder b)]) =
      _$NamedCapabilityGrantPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NamedCapabilityGrantPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NamedCapabilityGrantPageDto> get serializer =>
      _$NamedCapabilityGrantPageDtoSerializer();
}

class _$NamedCapabilityGrantPageDtoSerializer
    implements PrimitiveSerializer<NamedCapabilityGrantPageDto> {
  @override
  final Iterable<Type> types = const [
    NamedCapabilityGrantPageDto,
    _$NamedCapabilityGrantPageDto
  ];

  @override
  final String wireName = r'NamedCapabilityGrantPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NamedCapabilityGrantPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(NamedCapabilityGrantPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(NamedCapabilityGrantDto)]),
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
    NamedCapabilityGrantPageDto object, {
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
    required NamedCapabilityGrantPageDtoBuilder result,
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
                const FullType(NamedCapabilityGrantPageDtoPaginationEnum),
          ) as NamedCapabilityGrantPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(NamedCapabilityGrantDto)]),
          ) as BuiltList<NamedCapabilityGrantDto>;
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
  NamedCapabilityGrantPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NamedCapabilityGrantPageDtoBuilder();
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

class NamedCapabilityGrantPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const NamedCapabilityGrantPageDtoPaginationEnum LIVE_KEYSET =
      _$namedCapabilityGrantPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<NamedCapabilityGrantPageDtoPaginationEnum> get serializer =>
      _$namedCapabilityGrantPageDtoPaginationEnumSerializer;

  const NamedCapabilityGrantPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<NamedCapabilityGrantPageDtoPaginationEnum> get values =>
      _$namedCapabilityGrantPageDtoPaginationEnumValues;
  static NamedCapabilityGrantPageDtoPaginationEnum valueOf(String name) =>
      _$namedCapabilityGrantPageDtoPaginationEnumValueOf(name);
}
