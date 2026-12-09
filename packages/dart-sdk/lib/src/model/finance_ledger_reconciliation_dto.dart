//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_ledger_currency_totals_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_reconciliation_dto.g.dart';

/// FinanceLedgerReconciliationDto
///
/// Properties:
/// * [currencies]
/// * [complete] - True when every group in scope was read
@BuiltValue()
abstract class FinanceLedgerReconciliationDto
    implements
        Built<
          FinanceLedgerReconciliationDto,
          FinanceLedgerReconciliationDtoBuilder
        > {
  @BuiltValueField(wireName: r'currencies')
  BuiltList<FinanceLedgerCurrencyTotalsDto> get currencies;

  /// True when every group in scope was read
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  FinanceLedgerReconciliationDto._();

  factory FinanceLedgerReconciliationDto([
    void updates(FinanceLedgerReconciliationDtoBuilder b),
  ]) = _$FinanceLedgerReconciliationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerReconciliationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerReconciliationDto> get serializer =>
      _$FinanceLedgerReconciliationDtoSerializer();
}

class _$FinanceLedgerReconciliationDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerReconciliationDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerReconciliationDto,
    _$FinanceLedgerReconciliationDto,
  ];

  @override
  final String wireName = r'FinanceLedgerReconciliationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerReconciliationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currencies';
    yield serializers.serialize(
      object.currencies,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceLedgerCurrencyTotalsDto),
      ]),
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
    FinanceLedgerReconciliationDto object, {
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
    required FinanceLedgerReconciliationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceLedgerCurrencyTotalsDto),
                    ]),
                  )
                  as BuiltList<FinanceLedgerCurrencyTotalsDto>;
          result.currencies.replace(valueDes);
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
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
  FinanceLedgerReconciliationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerReconciliationDtoBuilder();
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
