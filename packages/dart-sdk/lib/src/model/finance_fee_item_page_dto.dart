//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_fee_item_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_fee_item_page_dto.g.dart';

/// FinanceFeeItemPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
/// * [complete] - True when no further page exists
@BuiltValue()
abstract class FinanceFeeItemPageDto
    implements Built<FinanceFeeItemPageDto, FinanceFeeItemPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  FinanceFeeItemPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<FinanceFeeItemResponseDto> get data;

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// True when no further page exists
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  FinanceFeeItemPageDto._();

  factory FinanceFeeItemPageDto(
      [void updates(FinanceFeeItemPageDtoBuilder b)]) = _$FinanceFeeItemPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceFeeItemPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceFeeItemPageDto> get serializer =>
      _$FinanceFeeItemPageDtoSerializer();
}

class _$FinanceFeeItemPageDtoSerializer
    implements PrimitiveSerializer<FinanceFeeItemPageDto> {
  @override
  final Iterable<Type> types = const [
    FinanceFeeItemPageDto,
    _$FinanceFeeItemPageDto
  ];

  @override
  final String wireName = r'FinanceFeeItemPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceFeeItemPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(FinanceFeeItemPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(FinanceFeeItemResponseDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceFeeItemPageDto object, {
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
    required FinanceFeeItemPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(FinanceFeeItemPageDtoPaginationEnum),
          ) as FinanceFeeItemPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(FinanceFeeItemResponseDto)]),
          ) as BuiltList<FinanceFeeItemResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'complete':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceFeeItemPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceFeeItemPageDtoBuilder();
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

class FinanceFeeItemPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const FinanceFeeItemPageDtoPaginationEnum LIVE_KEYSET =
      _$financeFeeItemPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<FinanceFeeItemPageDtoPaginationEnum> get serializer =>
      _$financeFeeItemPageDtoPaginationEnumSerializer;

  const FinanceFeeItemPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<FinanceFeeItemPageDtoPaginationEnum> get values =>
      _$financeFeeItemPageDtoPaginationEnumValues;
  static FinanceFeeItemPageDtoPaginationEnum valueOf(String name) =>
      _$financeFeeItemPageDtoPaginationEnumValueOf(name);
}
