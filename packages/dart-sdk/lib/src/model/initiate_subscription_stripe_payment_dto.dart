//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'initiate_subscription_stripe_payment_dto.g.dart';

/// InitiateSubscriptionStripePaymentDto
///
/// Properties:
/// * [invoiceId]
@BuiltValue()
abstract class InitiateSubscriptionStripePaymentDto
    implements
        Built<
          InitiateSubscriptionStripePaymentDto,
          InitiateSubscriptionStripePaymentDtoBuilder
        > {
  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  InitiateSubscriptionStripePaymentDto._();

  factory InitiateSubscriptionStripePaymentDto([
    void updates(InitiateSubscriptionStripePaymentDtoBuilder b),
  ]) = _$InitiateSubscriptionStripePaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InitiateSubscriptionStripePaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InitiateSubscriptionStripePaymentDto> get serializer =>
      _$InitiateSubscriptionStripePaymentDtoSerializer();
}

class _$InitiateSubscriptionStripePaymentDtoSerializer
    implements PrimitiveSerializer<InitiateSubscriptionStripePaymentDto> {
  @override
  final Iterable<Type> types = const [
    InitiateSubscriptionStripePaymentDto,
    _$InitiateSubscriptionStripePaymentDto,
  ];

  @override
  final String wireName = r'InitiateSubscriptionStripePaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InitiateSubscriptionStripePaymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InitiateSubscriptionStripePaymentDto object, {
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
    required InitiateSubscriptionStripePaymentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InitiateSubscriptionStripePaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InitiateSubscriptionStripePaymentDtoBuilder();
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
