//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'stripe_intent_dto.g.dart';

/// StripeIntentDto
///
/// Properties:
/// * [invoiceId]
/// * [amount]
@BuiltValue()
abstract class StripeIntentDto
    implements Built<StripeIntentDto, StripeIntentDtoBuilder> {
  @BuiltValueField(wireName: r'invoiceId')
  String get invoiceId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  StripeIntentDto._();

  factory StripeIntentDto([void updates(StripeIntentDtoBuilder b)]) =
      _$StripeIntentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StripeIntentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StripeIntentDto> get serializer =>
      _$StripeIntentDtoSerializer();
}

class _$StripeIntentDtoSerializer
    implements PrimitiveSerializer<StripeIntentDto> {
  @override
  final Iterable<Type> types = const [StripeIntentDto, _$StripeIntentDto];

  @override
  final String wireName = r'StripeIntentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StripeIntentDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    StripeIntentDto object, {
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
    required StripeIntentDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StripeIntentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StripeIntentDtoBuilder();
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
