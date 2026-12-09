//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_pending_payment_dto.g.dart';

/// CreatePendingPaymentDto
///
/// Properties:
/// * [invoiceId] - Invoice the payment is against
/// * [amount] - Exact decimal payment amount
/// * [paymentIntentId] - Gateway payment-intent id (idempotency key)
@BuiltValue()
abstract class CreatePendingPaymentDto
    implements Built<CreatePendingPaymentDto, CreatePendingPaymentDtoBuilder> {
  /// Invoice the payment is against
  @BuiltValueField(wireName: r'invoiceId')
  String get invoiceId;

  /// Exact decimal payment amount
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Gateway payment-intent id (idempotency key)
  @BuiltValueField(wireName: r'paymentIntentId')
  String get paymentIntentId;

  CreatePendingPaymentDto._();

  factory CreatePendingPaymentDto([
    void updates(CreatePendingPaymentDtoBuilder b),
  ]) = _$CreatePendingPaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePendingPaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePendingPaymentDto> get serializer =>
      _$CreatePendingPaymentDtoSerializer();
}

class _$CreatePendingPaymentDtoSerializer
    implements PrimitiveSerializer<CreatePendingPaymentDto> {
  @override
  final Iterable<Type> types = const [
    CreatePendingPaymentDto,
    _$CreatePendingPaymentDto,
  ];

  @override
  final String wireName = r'CreatePendingPaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePendingPaymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoiceId';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'paymentIntentId';
    yield serializers.serialize(
      object.paymentIntentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePendingPaymentDto object, {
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
    required CreatePendingPaymentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoiceId':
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
        case r'paymentIntentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentIntentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePendingPaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePendingPaymentDtoBuilder();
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
