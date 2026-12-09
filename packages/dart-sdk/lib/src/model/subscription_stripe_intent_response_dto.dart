//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subscription_stripe_intent_response_dto.g.dart';

/// SubscriptionStripeIntentResponseDto
///
/// Properties:
/// * [success]
/// * [paymentIntentId]
/// * [clientSecret]
/// * [publishableKey]
@BuiltValue()
abstract class SubscriptionStripeIntentResponseDto
    implements
        Built<
          SubscriptionStripeIntentResponseDto,
          SubscriptionStripeIntentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'payment_intent_id')
  String get paymentIntentId;

  @BuiltValueField(wireName: r'client_secret')
  String get clientSecret;

  @BuiltValueField(wireName: r'publishable_key')
  String get publishableKey;

  SubscriptionStripeIntentResponseDto._();

  factory SubscriptionStripeIntentResponseDto([
    void updates(SubscriptionStripeIntentResponseDtoBuilder b),
  ]) = _$SubscriptionStripeIntentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubscriptionStripeIntentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubscriptionStripeIntentResponseDto> get serializer =>
      _$SubscriptionStripeIntentResponseDtoSerializer();
}

class _$SubscriptionStripeIntentResponseDtoSerializer
    implements PrimitiveSerializer<SubscriptionStripeIntentResponseDto> {
  @override
  final Iterable<Type> types = const [
    SubscriptionStripeIntentResponseDto,
    _$SubscriptionStripeIntentResponseDto,
  ];

  @override
  final String wireName = r'SubscriptionStripeIntentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubscriptionStripeIntentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'payment_intent_id';
    yield serializers.serialize(
      object.paymentIntentId,
      specifiedType: const FullType(String),
    );
    yield r'client_secret';
    yield serializers.serialize(
      object.clientSecret,
      specifiedType: const FullType(String),
    );
    yield r'publishable_key';
    yield serializers.serialize(
      object.publishableKey,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubscriptionStripeIntentResponseDto object, {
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
    required SubscriptionStripeIntentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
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
        case r'client_secret':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientSecret = valueDes;
          break;
        case r'publishable_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishableKey = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubscriptionStripeIntentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubscriptionStripeIntentResponseDtoBuilder();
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
