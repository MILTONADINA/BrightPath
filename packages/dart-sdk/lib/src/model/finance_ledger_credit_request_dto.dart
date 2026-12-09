//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_credit_request_dto.g.dart';

/// FinanceLedgerCreditRequestDto
///
/// Properties:
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [obligationId] - Obligation (invoice) id
/// * [amount]
/// * [currency]
/// * [payerRef] - Payer the credit is directed to; must equal the obligation payer (an unbound obligation only accepts an unbound credit)
/// * [reason]
/// * [correctionOf] - Reference of the issued line or fee this credit corrects; the old invoice and payment stay unchanged
@BuiltValue()
abstract class FinanceLedgerCreditRequestDto
    implements
        Built<
          FinanceLedgerCreditRequestDto,
          FinanceLedgerCreditRequestDtoBuilder
        > {
  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Obligation (invoice) id
  @BuiltValueField(wireName: r'obligation_id')
  String get obligationId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Payer the credit is directed to; must equal the obligation payer (an unbound obligation only accepts an unbound credit)
  @BuiltValueField(wireName: r'payer_ref')
  String? get payerRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Reference of the issued line or fee this credit corrects; the old invoice and payment stay unchanged
  @BuiltValueField(wireName: r'correction_of')
  String? get correctionOf;

  FinanceLedgerCreditRequestDto._();

  factory FinanceLedgerCreditRequestDto([
    void updates(FinanceLedgerCreditRequestDtoBuilder b),
  ]) = _$FinanceLedgerCreditRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerCreditRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerCreditRequestDto> get serializer =>
      _$FinanceLedgerCreditRequestDtoSerializer();
}

class _$FinanceLedgerCreditRequestDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerCreditRequestDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerCreditRequestDto,
    _$FinanceLedgerCreditRequestDto,
  ];

  @override
  final String wireName = r'FinanceLedgerCreditRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerCreditRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'obligation_id';
    yield serializers.serialize(
      object.obligationId,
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
    if (object.payerRef != null) {
      yield r'payer_ref';
      yield serializers.serialize(
        object.payerRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.correctionOf != null) {
      yield r'correction_of';
      yield serializers.serialize(
        object.correctionOf,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerCreditRequestDto object, {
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
    required FinanceLedgerCreditRequestDtoBuilder result,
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
        case r'obligation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.obligationId = valueDes;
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
        case r'payer_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.payerRef = valueDes;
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
        case r'correction_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctionOf = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerCreditRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerCreditRequestDtoBuilder();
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
