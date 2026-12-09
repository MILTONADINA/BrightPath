//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'analytics_financial_trend_response_dto.g.dart';

/// AnalyticsFinancialTrendResponseDto
///
/// Properties:
/// * [month]
/// * [currency]
/// * [invoiced]
/// * [collected]
/// * [outstanding]
@BuiltValue()
abstract class AnalyticsFinancialTrendResponseDto
    implements
        Built<
          AnalyticsFinancialTrendResponseDto,
          AnalyticsFinancialTrendResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'month')
  String get month;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'invoiced')
  String get invoiced;

  @BuiltValueField(wireName: r'collected')
  String get collected;

  @BuiltValueField(wireName: r'outstanding')
  String get outstanding;

  AnalyticsFinancialTrendResponseDto._();

  factory AnalyticsFinancialTrendResponseDto([
    void updates(AnalyticsFinancialTrendResponseDtoBuilder b),
  ]) = _$AnalyticsFinancialTrendResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AnalyticsFinancialTrendResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AnalyticsFinancialTrendResponseDto> get serializer =>
      _$AnalyticsFinancialTrendResponseDtoSerializer();
}

class _$AnalyticsFinancialTrendResponseDtoSerializer
    implements PrimitiveSerializer<AnalyticsFinancialTrendResponseDto> {
  @override
  final Iterable<Type> types = const [
    AnalyticsFinancialTrendResponseDto,
    _$AnalyticsFinancialTrendResponseDto,
  ];

  @override
  final String wireName = r'AnalyticsFinancialTrendResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AnalyticsFinancialTrendResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'month';
    yield serializers.serialize(
      object.month,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'invoiced';
    yield serializers.serialize(
      object.invoiced,
      specifiedType: const FullType(String),
    );
    yield r'collected';
    yield serializers.serialize(
      object.collected,
      specifiedType: const FullType(String),
    );
    yield r'outstanding';
    yield serializers.serialize(
      object.outstanding,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AnalyticsFinancialTrendResponseDto object, {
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
    required AnalyticsFinancialTrendResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'month':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.month = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'invoiced':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiced = valueDes;
          break;
        case r'collected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.collected = valueDes;
          break;
        case r'outstanding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outstanding = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AnalyticsFinancialTrendResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AnalyticsFinancialTrendResponseDtoBuilder();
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
