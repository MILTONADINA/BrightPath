//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_settlement_summary_dto.g.dart';

/// FinanceLedgerSettlementSummaryDto
///
/// Properties:
/// * [settlementId]
/// * [state]
/// * [isSettled] - True only for captured or manual settlement
/// * [currency]
/// * [amount]
/// * [allocated]
/// * [returned] - Applied refunds and reversals
/// * [reserved] - Pending refunds and reversals
/// * [unallocated]
/// * [allocationPolicy] - Approved allocation policy; always null (none approved)
@BuiltValue()
abstract class FinanceLedgerSettlementSummaryDto
    implements
        Built<
          FinanceLedgerSettlementSummaryDto,
          FinanceLedgerSettlementSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'settlement_id')
  String get settlementId;

  @BuiltValueField(wireName: r'state')
  FinanceLedgerSettlementSummaryDtoStateEnum get state;
  // enum stateEnum {  accepted,  indeterminate,  captured,  manual,  failed,  };

  /// True only for captured or manual settlement
  @BuiltValueField(wireName: r'is_settled')
  bool get isSettled;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'allocated')
  String get allocated;

  /// Applied refunds and reversals
  @BuiltValueField(wireName: r'returned')
  String get returned;

  /// Pending refunds and reversals
  @BuiltValueField(wireName: r'reserved')
  String get reserved;

  @BuiltValueField(wireName: r'unallocated')
  String get unallocated;

  /// Approved allocation policy; always null (none approved)
  @BuiltValueField(wireName: r'allocation_policy')
  String? get allocationPolicy;

  FinanceLedgerSettlementSummaryDto._();

  factory FinanceLedgerSettlementSummaryDto([
    void updates(FinanceLedgerSettlementSummaryDtoBuilder b),
  ]) = _$FinanceLedgerSettlementSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerSettlementSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerSettlementSummaryDto> get serializer =>
      _$FinanceLedgerSettlementSummaryDtoSerializer();
}

class _$FinanceLedgerSettlementSummaryDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerSettlementSummaryDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerSettlementSummaryDto,
    _$FinanceLedgerSettlementSummaryDto,
  ];

  @override
  final String wireName = r'FinanceLedgerSettlementSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerSettlementSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'settlement_id';
    yield serializers.serialize(
      object.settlementId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(FinanceLedgerSettlementSummaryDtoStateEnum),
    );
    yield r'is_settled';
    yield serializers.serialize(
      object.isSettled,
      specifiedType: const FullType(bool),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'allocated';
    yield serializers.serialize(
      object.allocated,
      specifiedType: const FullType(String),
    );
    yield r'returned';
    yield serializers.serialize(
      object.returned,
      specifiedType: const FullType(String),
    );
    yield r'reserved';
    yield serializers.serialize(
      object.reserved,
      specifiedType: const FullType(String),
    );
    yield r'unallocated';
    yield serializers.serialize(
      object.unallocated,
      specifiedType: const FullType(String),
    );
    yield r'allocation_policy';
    yield object.allocationPolicy == null
        ? null
        : serializers.serialize(
            object.allocationPolicy,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerSettlementSummaryDto object, {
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
    required FinanceLedgerSettlementSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settlementId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerSettlementSummaryDtoStateEnum,
                    ),
                  )
                  as FinanceLedgerSettlementSummaryDtoStateEnum;
          result.state = valueDes;
          break;
        case r'is_settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isSettled = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'allocated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.allocated = valueDes;
          break;
        case r'returned':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.returned = valueDes;
          break;
        case r'reserved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reserved = valueDes;
          break;
        case r'unallocated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unallocated = valueDes;
          break;
        case r'allocation_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.allocationPolicy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerSettlementSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerSettlementSummaryDtoBuilder();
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

class FinanceLedgerSettlementSummaryDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accepted')
  static const FinanceLedgerSettlementSummaryDtoStateEnum accepted =
      _$financeLedgerSettlementSummaryDtoStateEnum_accepted;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const FinanceLedgerSettlementSummaryDtoStateEnum indeterminate =
      _$financeLedgerSettlementSummaryDtoStateEnum_indeterminate;
  @BuiltValueEnumConst(wireName: r'captured')
  static const FinanceLedgerSettlementSummaryDtoStateEnum captured =
      _$financeLedgerSettlementSummaryDtoStateEnum_captured;
  @BuiltValueEnumConst(wireName: r'manual')
  static const FinanceLedgerSettlementSummaryDtoStateEnum manual =
      _$financeLedgerSettlementSummaryDtoStateEnum_manual;
  @BuiltValueEnumConst(wireName: r'failed')
  static const FinanceLedgerSettlementSummaryDtoStateEnum failed =
      _$financeLedgerSettlementSummaryDtoStateEnum_failed;

  static Serializer<FinanceLedgerSettlementSummaryDtoStateEnum>
  get serializer => _$financeLedgerSettlementSummaryDtoStateEnumSerializer;

  const FinanceLedgerSettlementSummaryDtoStateEnum._(String name) : super(name);

  static BuiltSet<FinanceLedgerSettlementSummaryDtoStateEnum> get values =>
      _$financeLedgerSettlementSummaryDtoStateEnumValues;
  static FinanceLedgerSettlementSummaryDtoStateEnum valueOf(String name) =>
      _$financeLedgerSettlementSummaryDtoStateEnumValueOf(name);
}
