//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_method_analytics_response_dto.g.dart';

/// PaymentMethodAnalyticsResponseDto
///
/// Properties:
/// * [currency]
/// * [method]
/// * [count]
/// * [totalAmount] - Exact fixed-decimal money string; never a JSON number
/// * [percentage]
@BuiltValue()
abstract class PaymentMethodAnalyticsResponseDto
    implements
        Built<
          PaymentMethodAnalyticsResponseDto,
          PaymentMethodAnalyticsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'method')
  String? get method;

  @BuiltValueField(wireName: r'count')
  num get count;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'total_amount')
  String get totalAmount;

  @BuiltValueField(wireName: r'percentage')
  num get percentage;

  PaymentMethodAnalyticsResponseDto._();

  factory PaymentMethodAnalyticsResponseDto([
    void updates(PaymentMethodAnalyticsResponseDtoBuilder b),
  ]) = _$PaymentMethodAnalyticsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentMethodAnalyticsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentMethodAnalyticsResponseDto> get serializer =>
      _$PaymentMethodAnalyticsResponseDtoSerializer();
}

class _$PaymentMethodAnalyticsResponseDtoSerializer
    implements PrimitiveSerializer<PaymentMethodAnalyticsResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaymentMethodAnalyticsResponseDto,
    _$PaymentMethodAnalyticsResponseDto,
  ];

  @override
  final String wireName = r'PaymentMethodAnalyticsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentMethodAnalyticsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'method';
    yield object.method == null
        ? null
        : serializers.serialize(
            object.method,
            specifiedType: const FullType.nullable(String),
          );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
    yield r'total_amount';
    yield serializers.serialize(
      object.totalAmount,
      specifiedType: const FullType(String),
    );
    yield r'percentage';
    yield serializers.serialize(
      object.percentage,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentMethodAnalyticsResponseDto object, {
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
    required PaymentMethodAnalyticsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.method = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.count = valueDes;
          break;
        case r'total_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalAmount = valueDes;
          break;
        case r'percentage':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.percentage = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaymentMethodAnalyticsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentMethodAnalyticsResponseDtoBuilder();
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
