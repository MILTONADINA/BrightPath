//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_waiver_request_dto.g.dart';

/// FinanceWaiverRequestDto
///
/// Properties:
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [invoiceId] - Obligation (invoice) id
/// * [amount]
/// * [currency]
/// * [reason]
/// * [policyReference] - Reference of the approved school waiver policy relied on
@BuiltValue()
abstract class FinanceWaiverRequestDto
    implements Built<FinanceWaiverRequestDto, FinanceWaiverRequestDtoBuilder> {
  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Obligation (invoice) id
  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Reference of the approved school waiver policy relied on
  @BuiltValueField(wireName: r'policy_reference')
  String get policyReference;

  FinanceWaiverRequestDto._();

  factory FinanceWaiverRequestDto([
    void updates(FinanceWaiverRequestDtoBuilder b),
  ]) = _$FinanceWaiverRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceWaiverRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceWaiverRequestDto> get serializer =>
      _$FinanceWaiverRequestDtoSerializer();
}

class _$FinanceWaiverRequestDtoSerializer
    implements PrimitiveSerializer<FinanceWaiverRequestDto> {
  @override
  final Iterable<Type> types = const [
    FinanceWaiverRequestDto,
    _$FinanceWaiverRequestDto,
  ];

  @override
  final String wireName = r'FinanceWaiverRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceWaiverRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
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
    yield r'policy_reference';
    yield serializers.serialize(
      object.policyReference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceWaiverRequestDto object, {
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
    required FinanceWaiverRequestDtoBuilder result,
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
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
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
        case r'policy_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyReference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceWaiverRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceWaiverRequestDtoBuilder();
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
