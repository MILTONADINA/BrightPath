//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payment_method_breakdown_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_analytics_response_dto.g.dart';

/// PaymentAnalyticsResponseDto
///
/// Properties:
/// * [currency]
/// * [totalCollected] - Exact fixed-decimal money string; never a JSON number
/// * [totalPending] - Exact fixed-decimal money string; never a JSON number
/// * [totalOverdue] - Exact fixed-decimal money string; never a JSON number
/// * [collectionRate]
/// * [avgPaymentTimeDays]
/// * [paymentMethodBreakdown]
@BuiltValue()
abstract class PaymentAnalyticsResponseDto
    implements
        Built<PaymentAnalyticsResponseDto, PaymentAnalyticsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'total_collected')
  String get totalCollected;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'total_pending')
  String get totalPending;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'total_overdue')
  String get totalOverdue;

  @BuiltValueField(wireName: r'collection_rate')
  num get collectionRate;

  @BuiltValueField(wireName: r'avg_payment_time_days')
  num get avgPaymentTimeDays;

  @BuiltValueField(wireName: r'payment_method_breakdown')
  BuiltList<PaymentMethodBreakdownResponseDto> get paymentMethodBreakdown;

  PaymentAnalyticsResponseDto._();

  factory PaymentAnalyticsResponseDto([
    void updates(PaymentAnalyticsResponseDtoBuilder b),
  ]) = _$PaymentAnalyticsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentAnalyticsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentAnalyticsResponseDto> get serializer =>
      _$PaymentAnalyticsResponseDtoSerializer();
}

class _$PaymentAnalyticsResponseDtoSerializer
    implements PrimitiveSerializer<PaymentAnalyticsResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaymentAnalyticsResponseDto,
    _$PaymentAnalyticsResponseDto,
  ];

  @override
  final String wireName = r'PaymentAnalyticsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentAnalyticsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'total_collected';
    yield serializers.serialize(
      object.totalCollected,
      specifiedType: const FullType(String),
    );
    yield r'total_pending';
    yield serializers.serialize(
      object.totalPending,
      specifiedType: const FullType(String),
    );
    yield r'total_overdue';
    yield serializers.serialize(
      object.totalOverdue,
      specifiedType: const FullType(String),
    );
    yield r'collection_rate';
    yield serializers.serialize(
      object.collectionRate,
      specifiedType: const FullType(num),
    );
    yield r'avg_payment_time_days';
    yield serializers.serialize(
      object.avgPaymentTimeDays,
      specifiedType: const FullType(num),
    );
    yield r'payment_method_breakdown';
    yield serializers.serialize(
      object.paymentMethodBreakdown,
      specifiedType: const FullType(BuiltList, [
        FullType(PaymentMethodBreakdownResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentAnalyticsResponseDto object, {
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
    required PaymentAnalyticsResponseDtoBuilder result,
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
        case r'total_collected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalCollected = valueDes;
          break;
        case r'total_pending':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalPending = valueDes;
          break;
        case r'total_overdue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalOverdue = valueDes;
          break;
        case r'collection_rate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.collectionRate = valueDes;
          break;
        case r'avg_payment_time_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.avgPaymentTimeDays = valueDes;
          break;
        case r'payment_method_breakdown':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PaymentMethodBreakdownResponseDto),
                    ]),
                  )
                  as BuiltList<PaymentMethodBreakdownResponseDto>;
          result.paymentMethodBreakdown.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaymentAnalyticsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentAnalyticsResponseDtoBuilder();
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
