//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_ledger_unwind_line_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_reversal_request_dto.g.dart';

/// FinanceLedgerReversalRequestDto
///
/// Properties:
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [settlementId] - Source settlement id
/// * [amount]
/// * [currency]
/// * [reason]
/// * [unwind] - Allocations to unwind on approval; required to cover any amount beyond the unallocated value
@BuiltValue()
abstract class FinanceLedgerReversalRequestDto
    implements
        Built<
          FinanceLedgerReversalRequestDto,
          FinanceLedgerReversalRequestDtoBuilder
        > {
  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Source settlement id
  @BuiltValueField(wireName: r'settlement_id')
  String get settlementId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Allocations to unwind on approval; required to cover any amount beyond the unallocated value
  @BuiltValueField(wireName: r'unwind')
  BuiltList<FinanceLedgerUnwindLineDto>? get unwind;

  FinanceLedgerReversalRequestDto._();

  factory FinanceLedgerReversalRequestDto([
    void updates(FinanceLedgerReversalRequestDtoBuilder b),
  ]) = _$FinanceLedgerReversalRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerReversalRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerReversalRequestDto> get serializer =>
      _$FinanceLedgerReversalRequestDtoSerializer();
}

class _$FinanceLedgerReversalRequestDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerReversalRequestDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerReversalRequestDto,
    _$FinanceLedgerReversalRequestDto,
  ];

  @override
  final String wireName = r'FinanceLedgerReversalRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerReversalRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'settlement_id';
    yield serializers.serialize(
      object.settlementId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.unwind != null) {
      yield r'unwind';
      yield serializers.serialize(
        object.unwind,
        specifiedType: const FullType(BuiltList, [
          FullType(FinanceLedgerUnwindLineDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerReversalRequestDto object, {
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
    required FinanceLedgerReversalRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settlementId = valueDes;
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'unwind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceLedgerUnwindLineDto),
                    ]),
                  )
                  as BuiltList<FinanceLedgerUnwindLineDto>;
          result.unwind.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerReversalRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerReversalRequestDtoBuilder();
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
