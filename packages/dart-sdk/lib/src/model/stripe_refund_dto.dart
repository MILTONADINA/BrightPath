//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'stripe_refund_dto.g.dart';

/// StripeRefundDto
///
/// Properties:
/// * [transactionId] - The payments row id to refund
/// * [paymentIntentId] - Stripe PaymentIntent id (pi_…)
/// * [amount] - Exact decimal major-unit refund amount
@BuiltValue()
abstract class StripeRefundDto
    implements Built<StripeRefundDto, StripeRefundDtoBuilder> {
  /// The payments row id to refund
  @BuiltValueField(wireName: r'transactionId')
  String get transactionId;

  /// Stripe PaymentIntent id (pi_…)
  @BuiltValueField(wireName: r'payment_intent_id')
  String? get paymentIntentId;

  /// Exact decimal major-unit refund amount
  @BuiltValueField(wireName: r'amount')
  String? get amount;

  StripeRefundDto._();

  factory StripeRefundDto([void updates(StripeRefundDtoBuilder b)]) =
      _$StripeRefundDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StripeRefundDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StripeRefundDto> get serializer =>
      _$StripeRefundDtoSerializer();
}

class _$StripeRefundDtoSerializer
    implements PrimitiveSerializer<StripeRefundDto> {
  @override
  final Iterable<Type> types = const [StripeRefundDto, _$StripeRefundDto];

  @override
  final String wireName = r'StripeRefundDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StripeRefundDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'transactionId';
    yield serializers.serialize(
      object.transactionId,
      specifiedType: const FullType(String),
    );
    if (object.paymentIntentId != null) {
      yield r'payment_intent_id';
      yield serializers.serialize(
        object.paymentIntentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.amount != null) {
      yield r'amount';
      yield serializers.serialize(
        object.amount,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    StripeRefundDto object, {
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
    required StripeRefundDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'transactionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transactionId = valueDes;
          break;
        case r'payment_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentIntentId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StripeRefundDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StripeRefundDtoBuilder();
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
