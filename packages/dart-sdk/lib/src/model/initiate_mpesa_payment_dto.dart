//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'initiate_mpesa_payment_dto.g.dart';

/// InitiateMpesaPaymentDto
///
/// Properties:
/// * [invoiceId]
/// * [phoneNumber]
/// * [amount]
@BuiltValue()
abstract class InitiateMpesaPaymentDto
    implements Built<InitiateMpesaPaymentDto, InitiateMpesaPaymentDtoBuilder> {
  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  @BuiltValueField(wireName: r'phone_number')
  String get phoneNumber;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  InitiateMpesaPaymentDto._();

  factory InitiateMpesaPaymentDto([
    void updates(InitiateMpesaPaymentDtoBuilder b),
  ]) = _$InitiateMpesaPaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InitiateMpesaPaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InitiateMpesaPaymentDto> get serializer =>
      _$InitiateMpesaPaymentDtoSerializer();
}

class _$InitiateMpesaPaymentDtoSerializer
    implements PrimitiveSerializer<InitiateMpesaPaymentDto> {
  @override
  final Iterable<Type> types = const [
    InitiateMpesaPaymentDto,
    _$InitiateMpesaPaymentDto,
  ];

  @override
  final String wireName = r'InitiateMpesaPaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InitiateMpesaPaymentDto object, {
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
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InitiateMpesaPaymentDto object, {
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
    required InitiateMpesaPaymentDtoBuilder result,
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
  InitiateMpesaPaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InitiateMpesaPaymentDtoBuilder();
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
