//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_ledger_allocation_response_dto.dart';
import 'package:brightpath_api/src/model/finance_ledger_settlement_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_allocation_page_dto.g.dart';

/// FinanceLedgerAllocationPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
/// * [complete]
/// * [settlement]
@BuiltValue()
abstract class FinanceLedgerAllocationPageDto
    implements
        Built<FinanceLedgerAllocationPageDto,
            FinanceLedgerAllocationPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  FinanceLedgerAllocationPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<FinanceLedgerAllocationResponseDto> get data;

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  @BuiltValueField(wireName: r'settlement')
  FinanceLedgerSettlementSummaryDto get settlement;

  FinanceLedgerAllocationPageDto._();

  factory FinanceLedgerAllocationPageDto(
          [void updates(FinanceLedgerAllocationPageDtoBuilder b)]) =
      _$FinanceLedgerAllocationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerAllocationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerAllocationPageDto> get serializer =>
      _$FinanceLedgerAllocationPageDtoSerializer();
}

class _$FinanceLedgerAllocationPageDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerAllocationPageDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerAllocationPageDto,
    _$FinanceLedgerAllocationPageDto
  ];

  @override
  final String wireName = r'FinanceLedgerAllocationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerAllocationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(FinanceLedgerAllocationPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(FinanceLedgerAllocationResponseDto)]),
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
    yield r'settlement';
    yield serializers.serialize(
      object.settlement,
      specifiedType: const FullType(FinanceLedgerSettlementSummaryDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerAllocationPageDto object, {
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
    required FinanceLedgerAllocationPageDtoBuilder result,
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
                const FullType(FinanceLedgerAllocationPageDtoPaginationEnum),
          ) as FinanceLedgerAllocationPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(FinanceLedgerAllocationResponseDto)]),
          ) as BuiltList<FinanceLedgerAllocationResponseDto>;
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
        case r'settlement':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(FinanceLedgerSettlementSummaryDto),
          ) as FinanceLedgerSettlementSummaryDto;
          result.settlement.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerAllocationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerAllocationPageDtoBuilder();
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

class FinanceLedgerAllocationPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const FinanceLedgerAllocationPageDtoPaginationEnum LIVE_KEYSET =
      _$financeLedgerAllocationPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<FinanceLedgerAllocationPageDtoPaginationEnum>
      get serializer =>
          _$financeLedgerAllocationPageDtoPaginationEnumSerializer;

  const FinanceLedgerAllocationPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<FinanceLedgerAllocationPageDtoPaginationEnum> get values =>
      _$financeLedgerAllocationPageDtoPaginationEnumValues;
  static FinanceLedgerAllocationPageDtoPaginationEnum valueOf(String name) =>
      _$financeLedgerAllocationPageDtoPaginationEnumValueOf(name);
}
