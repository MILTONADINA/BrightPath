//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/capability_grantee_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'capability_grantee_page_dto.g.dart';

/// CapabilityGranteePageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
@BuiltValue()
abstract class CapabilityGranteePageDto
    implements
        Built<CapabilityGranteePageDto, CapabilityGranteePageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  CapabilityGranteePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CapabilityGranteeDto> get items;

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  CapabilityGranteePageDto._();

  factory CapabilityGranteePageDto(
          [void updates(CapabilityGranteePageDtoBuilder b)]) =
      _$CapabilityGranteePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CapabilityGranteePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CapabilityGranteePageDto> get serializer =>
      _$CapabilityGranteePageDtoSerializer();
}

class _$CapabilityGranteePageDtoSerializer
    implements PrimitiveSerializer<CapabilityGranteePageDto> {
  @override
  final Iterable<Type> types = const [
    CapabilityGranteePageDto,
    _$CapabilityGranteePageDto
  ];

  @override
  final String wireName = r'CapabilityGranteePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CapabilityGranteePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CapabilityGranteePageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CapabilityGranteeDto)]),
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
    CapabilityGranteePageDto object, {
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
    required CapabilityGranteePageDtoBuilder result,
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
                const FullType(CapabilityGranteePageDtoPaginationEnum),
          ) as CapabilityGranteePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(CapabilityGranteeDto)]),
          ) as BuiltList<CapabilityGranteeDto>;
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
  CapabilityGranteePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CapabilityGranteePageDtoBuilder();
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

class CapabilityGranteePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CapabilityGranteePageDtoPaginationEnum LIVE_KEYSET =
      _$capabilityGranteePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CapabilityGranteePageDtoPaginationEnum> get serializer =>
      _$capabilityGranteePageDtoPaginationEnumSerializer;

  const CapabilityGranteePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CapabilityGranteePageDtoPaginationEnum> get values =>
      _$capabilityGranteePageDtoPaginationEnumValues;
  static CapabilityGranteePageDtoPaginationEnum valueOf(String name) =>
      _$capabilityGranteePageDtoPaginationEnumValueOf(name);
}
