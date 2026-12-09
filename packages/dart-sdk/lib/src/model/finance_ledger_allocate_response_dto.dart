//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_ledger_allocation_response_dto.dart';
import 'package:brightpath_api/src/model/finance_ledger_settlement_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_allocate_response_dto.g.dart';

/// FinanceLedgerAllocateResponseDto
///
/// Properties:
/// * [allocations]
/// * [settlement]
/// * [replayed] - True when this response replays a prior intent
@BuiltValue()
abstract class FinanceLedgerAllocateResponseDto
    implements
        Built<
          FinanceLedgerAllocateResponseDto,
          FinanceLedgerAllocateResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'allocations')
  BuiltList<FinanceLedgerAllocationResponseDto> get allocations;

  @BuiltValueField(wireName: r'settlement')
  FinanceLedgerSettlementSummaryDto get settlement;

  /// True when this response replays a prior intent
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  FinanceLedgerAllocateResponseDto._();

  factory FinanceLedgerAllocateResponseDto([
    void updates(FinanceLedgerAllocateResponseDtoBuilder b),
  ]) = _$FinanceLedgerAllocateResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerAllocateResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerAllocateResponseDto> get serializer =>
      _$FinanceLedgerAllocateResponseDtoSerializer();
}

class _$FinanceLedgerAllocateResponseDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerAllocateResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerAllocateResponseDto,
    _$FinanceLedgerAllocateResponseDto,
  ];

  @override
  final String wireName = r'FinanceLedgerAllocateResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerAllocateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'allocations';
    yield serializers.serialize(
      object.allocations,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceLedgerAllocationResponseDto),
      ]),
    );
    yield r'settlement';
    yield serializers.serialize(
      object.settlement,
      specifiedType: const FullType(FinanceLedgerSettlementSummaryDto),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerAllocateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required FinanceLedgerAllocateResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'allocations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceLedgerAllocationResponseDto),
                    ]),
                  )
                  as BuiltList<FinanceLedgerAllocationResponseDto>;
          result.allocations.replace(valueDes);
          break;
        case r'settlement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerSettlementSummaryDto,
                    ),
                  )
                  as FinanceLedgerSettlementSummaryDto;
          result.settlement.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerAllocateResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerAllocateResponseDtoBuilder();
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
