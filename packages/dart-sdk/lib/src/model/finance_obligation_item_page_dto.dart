//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_obligation_item_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_obligation_item_page_dto.g.dart';

/// FinanceObligationItemPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
/// * [complete]
@BuiltValue()
abstract class FinanceObligationItemPageDto
    implements
        Built<FinanceObligationItemPageDto,
            FinanceObligationItemPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  FinanceObligationItemPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<FinanceObligationItemResponseDto> get data;

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  FinanceObligationItemPageDto._();

  factory FinanceObligationItemPageDto(
          [void updates(FinanceObligationItemPageDtoBuilder b)]) =
      _$FinanceObligationItemPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceObligationItemPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceObligationItemPageDto> get serializer =>
      _$FinanceObligationItemPageDtoSerializer();
}

class _$FinanceObligationItemPageDtoSerializer
    implements PrimitiveSerializer<FinanceObligationItemPageDto> {
  @override
  final Iterable<Type> types = const [
    FinanceObligationItemPageDto,
    _$FinanceObligationItemPageDto
  ];

  @override
  final String wireName = r'FinanceObligationItemPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceObligationItemPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(FinanceObligationItemPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(FinanceObligationItemResponseDto)]),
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
    FinanceObligationItemPageDto object, {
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
    required FinanceObligationItemPageDtoBuilder result,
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
                const FullType(FinanceObligationItemPageDtoPaginationEnum),
          ) as FinanceObligationItemPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(FinanceObligationItemResponseDto)]),
          ) as BuiltList<FinanceObligationItemResponseDto>;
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
  FinanceObligationItemPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceObligationItemPageDtoBuilder();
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

class FinanceObligationItemPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const FinanceObligationItemPageDtoPaginationEnum LIVE_KEYSET =
      _$financeObligationItemPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<FinanceObligationItemPageDtoPaginationEnum>
      get serializer => _$financeObligationItemPageDtoPaginationEnumSerializer;

  const FinanceObligationItemPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<FinanceObligationItemPageDtoPaginationEnum> get values =>
      _$financeObligationItemPageDtoPaginationEnumValues;
  static FinanceObligationItemPageDtoPaginationEnum valueOf(String name) =>
      _$financeObligationItemPageDtoPaginationEnumValueOf(name);
}
