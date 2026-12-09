//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_obligation_balance_dto.g.dart';

/// FinanceLedgerObligationBalanceDto
///
/// Properties:
/// * [obligationId]
/// * [currency]
/// * [total]
/// * [legacyRecordedPaid] - Pre-ledger invoices.amount_paid; counted against headroom but never shown as settlement
/// * [settledAllocated]
/// * [credited]
/// * [waived]
/// * [outstanding]
/// * [settlementState]
@BuiltValue()
abstract class FinanceLedgerObligationBalanceDto
    implements
        Built<
          FinanceLedgerObligationBalanceDto,
          FinanceLedgerObligationBalanceDtoBuilder
        > {
  @BuiltValueField(wireName: r'obligation_id')
  String get obligationId;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'total')
  String get total;

  /// Pre-ledger invoices.amount_paid; counted against headroom but never shown as settlement
  @BuiltValueField(wireName: r'legacy_recorded_paid')
  String get legacyRecordedPaid;

  @BuiltValueField(wireName: r'settled_allocated')
  String get settledAllocated;

  @BuiltValueField(wireName: r'credited')
  String get credited;

  @BuiltValueField(wireName: r'waived')
  String get waived;

  @BuiltValueField(wireName: r'outstanding')
  String get outstanding;

  @BuiltValueField(wireName: r'settlement_state')
  FinanceLedgerObligationBalanceDtoSettlementStateEnum get settlementState;
  // enum settlementStateEnum {  unsettled,  partially_settled,  settled,  discharged_without_payment,  };

  FinanceLedgerObligationBalanceDto._();

  factory FinanceLedgerObligationBalanceDto([
    void updates(FinanceLedgerObligationBalanceDtoBuilder b),
  ]) = _$FinanceLedgerObligationBalanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerObligationBalanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerObligationBalanceDto> get serializer =>
      _$FinanceLedgerObligationBalanceDtoSerializer();
}

class _$FinanceLedgerObligationBalanceDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerObligationBalanceDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerObligationBalanceDto,
    _$FinanceLedgerObligationBalanceDto,
  ];

  @override
  final String wireName = r'FinanceLedgerObligationBalanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerObligationBalanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'obligation_id';
    yield serializers.serialize(
      object.obligationId,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(String),
    );
    yield r'legacy_recorded_paid';
    yield serializers.serialize(
      object.legacyRecordedPaid,
      specifiedType: const FullType(String),
    );
    yield r'settled_allocated';
    yield serializers.serialize(
      object.settledAllocated,
      specifiedType: const FullType(String),
    );
    yield r'credited';
    yield serializers.serialize(
      object.credited,
      specifiedType: const FullType(String),
    );
    yield r'waived';
    yield serializers.serialize(
      object.waived,
      specifiedType: const FullType(String),
    );
    yield r'outstanding';
    yield serializers.serialize(
      object.outstanding,
      specifiedType: const FullType(String),
    );
    yield r'settlement_state';
    yield serializers.serialize(
      object.settlementState,
      specifiedType: const FullType(
        FinanceLedgerObligationBalanceDtoSettlementStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerObligationBalanceDto object, {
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
    required FinanceLedgerObligationBalanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'obligation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.obligationId = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'total':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.total = valueDes;
          break;
        case r'legacy_recorded_paid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.legacyRecordedPaid = valueDes;
          break;
        case r'settled_allocated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settledAllocated = valueDes;
          break;
        case r'credited':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.credited = valueDes;
          break;
        case r'waived':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.waived = valueDes;
          break;
        case r'outstanding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outstanding = valueDes;
          break;
        case r'settlement_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceLedgerObligationBalanceDtoSettlementStateEnum,
                    ),
                  )
                  as FinanceLedgerObligationBalanceDtoSettlementStateEnum;
          result.settlementState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerObligationBalanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerObligationBalanceDtoBuilder();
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

class FinanceLedgerObligationBalanceDtoSettlementStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'unsettled')
  static const FinanceLedgerObligationBalanceDtoSettlementStateEnum unsettled =
      _$financeLedgerObligationBalanceDtoSettlementStateEnum_unsettled;
  @BuiltValueEnumConst(wireName: r'partially_settled')
  static const FinanceLedgerObligationBalanceDtoSettlementStateEnum
  partiallySettled =
      _$financeLedgerObligationBalanceDtoSettlementStateEnum_partiallySettled;
  @BuiltValueEnumConst(wireName: r'settled')
  static const FinanceLedgerObligationBalanceDtoSettlementStateEnum settled =
      _$financeLedgerObligationBalanceDtoSettlementStateEnum_settled;
  @BuiltValueEnumConst(wireName: r'discharged_without_payment')
  static const FinanceLedgerObligationBalanceDtoSettlementStateEnum
  dischargedWithoutPayment =
      _$financeLedgerObligationBalanceDtoSettlementStateEnum_dischargedWithoutPayment;

  static Serializer<FinanceLedgerObligationBalanceDtoSettlementStateEnum>
  get serializer =>
      _$financeLedgerObligationBalanceDtoSettlementStateEnumSerializer;

  const FinanceLedgerObligationBalanceDtoSettlementStateEnum._(String name)
    : super(name);

  static BuiltSet<FinanceLedgerObligationBalanceDtoSettlementStateEnum>
  get values => _$financeLedgerObligationBalanceDtoSettlementStateEnumValues;
  static FinanceLedgerObligationBalanceDtoSettlementStateEnum valueOf(
    String name,
  ) => _$financeLedgerObligationBalanceDtoSettlementStateEnumValueOf(name);
}
