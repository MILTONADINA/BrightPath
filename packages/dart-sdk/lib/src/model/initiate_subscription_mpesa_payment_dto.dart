//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'initiate_subscription_mpesa_payment_dto.g.dart';

/// InitiateSubscriptionMpesaPaymentDto
///
/// Properties:
/// * [invoiceId]
/// * [phoneNumber]
@BuiltValue()
abstract class InitiateSubscriptionMpesaPaymentDto
    implements
        Built<
          InitiateSubscriptionMpesaPaymentDto,
          InitiateSubscriptionMpesaPaymentDtoBuilder
        > {
  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  @BuiltValueField(wireName: r'phone_number')
  String get phoneNumber;

  InitiateSubscriptionMpesaPaymentDto._();

  factory InitiateSubscriptionMpesaPaymentDto([
    void updates(InitiateSubscriptionMpesaPaymentDtoBuilder b),
  ]) = _$InitiateSubscriptionMpesaPaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InitiateSubscriptionMpesaPaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InitiateSubscriptionMpesaPaymentDto> get serializer =>
      _$InitiateSubscriptionMpesaPaymentDtoSerializer();
}

class _$InitiateSubscriptionMpesaPaymentDtoSerializer
    implements PrimitiveSerializer<InitiateSubscriptionMpesaPaymentDto> {
  @override
  final Iterable<Type> types = const [
    InitiateSubscriptionMpesaPaymentDto,
    _$InitiateSubscriptionMpesaPaymentDto,
  ];

  @override
  final String wireName = r'InitiateSubscriptionMpesaPaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InitiateSubscriptionMpesaPaymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'phone_number';
    yield serializers.serialize(
      object.phoneNumber,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InitiateSubscriptionMpesaPaymentDto object, {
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
    required InitiateSubscriptionMpesaPaymentDtoBuilder result,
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
        case r'phone_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phoneNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InitiateSubscriptionMpesaPaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InitiateSubscriptionMpesaPaymentDtoBuilder();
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
