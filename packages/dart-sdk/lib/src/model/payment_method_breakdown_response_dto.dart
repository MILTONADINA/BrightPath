//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_method_breakdown_response_dto.g.dart';

/// PaymentMethodBreakdownResponseDto
///
/// Properties:
/// * [method]
/// * [amount] - Exact fixed-decimal money string; never a JSON number
/// * [count]
@BuiltValue()
abstract class PaymentMethodBreakdownResponseDto
    implements
        Built<
          PaymentMethodBreakdownResponseDto,
          PaymentMethodBreakdownResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'method')
  String get method;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'count')
  num get count;

  PaymentMethodBreakdownResponseDto._();

  factory PaymentMethodBreakdownResponseDto([
    void updates(PaymentMethodBreakdownResponseDtoBuilder b),
  ]) = _$PaymentMethodBreakdownResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentMethodBreakdownResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentMethodBreakdownResponseDto> get serializer =>
      _$PaymentMethodBreakdownResponseDtoSerializer();
}

class _$PaymentMethodBreakdownResponseDtoSerializer
    implements PrimitiveSerializer<PaymentMethodBreakdownResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaymentMethodBreakdownResponseDto,
    _$PaymentMethodBreakdownResponseDto,
  ];

  @override
  final String wireName = r'PaymentMethodBreakdownResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentMethodBreakdownResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentMethodBreakdownResponseDto object, {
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
    required PaymentMethodBreakdownResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.method = valueDes;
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
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaymentMethodBreakdownResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentMethodBreakdownResponseDtoBuilder();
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
