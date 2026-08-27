//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'average_invoice_analytics_response_dto.g.dart';

/// AverageInvoiceAnalyticsResponseDto
///
/// Properties:
/// * [currency]
/// * [averageAmount] - Exact fixed-decimal money string; never a JSON number
/// * [medianAmount] - Exact fixed-decimal money string; never a JSON number
/// * [totalInvoices]
@BuiltValue()
abstract class AverageInvoiceAnalyticsResponseDto
    implements
        Built<
          AverageInvoiceAnalyticsResponseDto,
          AverageInvoiceAnalyticsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'average_amount')
  String get averageAmount;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'median_amount')
  String get medianAmount;

  @BuiltValueField(wireName: r'total_invoices')
  num get totalInvoices;

  AverageInvoiceAnalyticsResponseDto._();

  factory AverageInvoiceAnalyticsResponseDto([
    void updates(AverageInvoiceAnalyticsResponseDtoBuilder b),
  ]) = _$AverageInvoiceAnalyticsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AverageInvoiceAnalyticsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AverageInvoiceAnalyticsResponseDto> get serializer =>
      _$AverageInvoiceAnalyticsResponseDtoSerializer();
}

class _$AverageInvoiceAnalyticsResponseDtoSerializer
    implements PrimitiveSerializer<AverageInvoiceAnalyticsResponseDto> {
  @override
  final Iterable<Type> types = const [
    AverageInvoiceAnalyticsResponseDto,
    _$AverageInvoiceAnalyticsResponseDto,
  ];

  @override
  final String wireName = r'AverageInvoiceAnalyticsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AverageInvoiceAnalyticsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'average_amount';
    yield serializers.serialize(
      object.averageAmount,
      specifiedType: const FullType(String),
    );
    yield r'median_amount';
    yield serializers.serialize(
      object.medianAmount,
      specifiedType: const FullType(String),
    );
    yield r'total_invoices';
    yield serializers.serialize(
      object.totalInvoices,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AverageInvoiceAnalyticsResponseDto object, {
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
    required AverageInvoiceAnalyticsResponseDtoBuilder result,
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
        case r'average_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.averageAmount = valueDes;
          break;
        case r'median_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.medianAmount = valueDes;
          break;
        case r'total_invoices':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalInvoices = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AverageInvoiceAnalyticsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AverageInvoiceAnalyticsResponseDtoBuilder();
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
