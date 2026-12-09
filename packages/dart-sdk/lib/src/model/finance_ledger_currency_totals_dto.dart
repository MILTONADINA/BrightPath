//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_currency_totals_dto.g.dart';

/// FinanceLedgerCurrencyTotalsDto
///
/// Properties:
/// * [currency]
/// * [settled] - Captured + manual
/// * [notSettled] - Accepted + indeterminate
/// * [allocated]
/// * [returned] - Applied refunds and reversals
/// * [returnsPending] - Pending refunds and reversals
/// * [credited] - Applied credits (not payment)
/// * [unallocated] - settled − allocated − returned − pending returns (floor)
/// * [conserved] - allocated + applied returns <= settled
@BuiltValue()
abstract class FinanceLedgerCurrencyTotalsDto
    implements
        Built<
          FinanceLedgerCurrencyTotalsDto,
          FinanceLedgerCurrencyTotalsDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Captured + manual
  @BuiltValueField(wireName: r'settled')
  String get settled;

  /// Accepted + indeterminate
  @BuiltValueField(wireName: r'not_settled')
  String get notSettled;

  @BuiltValueField(wireName: r'allocated')
  String get allocated;

  /// Applied refunds and reversals
  @BuiltValueField(wireName: r'returned')
  String get returned;

  /// Pending refunds and reversals
  @BuiltValueField(wireName: r'returns_pending')
  String get returnsPending;

  /// Applied credits (not payment)
  @BuiltValueField(wireName: r'credited')
  String get credited;

  /// settled − allocated − returned − pending returns (floor)
  @BuiltValueField(wireName: r'unallocated')
  String get unallocated;

  /// allocated + applied returns <= settled
  @BuiltValueField(wireName: r'conserved')
  bool get conserved;

  FinanceLedgerCurrencyTotalsDto._();

  factory FinanceLedgerCurrencyTotalsDto([
    void updates(FinanceLedgerCurrencyTotalsDtoBuilder b),
  ]) = _$FinanceLedgerCurrencyTotalsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerCurrencyTotalsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerCurrencyTotalsDto> get serializer =>
      _$FinanceLedgerCurrencyTotalsDtoSerializer();
}

class _$FinanceLedgerCurrencyTotalsDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerCurrencyTotalsDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerCurrencyTotalsDto,
    _$FinanceLedgerCurrencyTotalsDto,
  ];

  @override
  final String wireName = r'FinanceLedgerCurrencyTotalsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerCurrencyTotalsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'settled';
    yield serializers.serialize(
      object.settled,
      specifiedType: const FullType(String),
    );
    yield r'not_settled';
    yield serializers.serialize(
      object.notSettled,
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
    yield r'returns_pending';
    yield serializers.serialize(
      object.returnsPending,
      specifiedType: const FullType(String),
    );
    yield r'credited';
    yield serializers.serialize(
      object.credited,
      specifiedType: const FullType(String),
    );
    yield r'unallocated';
    yield serializers.serialize(
      object.unallocated,
      specifiedType: const FullType(String),
    );
    yield r'conserved';
    yield serializers.serialize(
      object.conserved,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerCurrencyTotalsDto object, {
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
    required FinanceLedgerCurrencyTotalsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settled = valueDes;
          break;
        case r'not_settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notSettled = valueDes;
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
        case r'returns_pending':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.returnsPending = valueDes;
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
        case r'unallocated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unallocated = valueDes;
          break;
        case r'conserved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.conserved = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerCurrencyTotalsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerCurrencyTotalsDtoBuilder();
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
