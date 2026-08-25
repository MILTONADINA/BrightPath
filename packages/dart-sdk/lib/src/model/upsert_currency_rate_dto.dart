//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_currency_rate_dto.g.dart';

/// UpsertCurrencyRateDto
///
/// Properties:
/// * [from] - Base / from currency (ISO code)
/// * [to] - Quote / to currency (ISO code)
/// * [rate] - Positive decimal rate below 10000, up to 6 decimal places (currency_rates.rate is DECIMAL(10,6))
/// * [effectiveDate] - YYYY-MM-DD the rate takes effect (defaults to today)
@BuiltValue()
abstract class UpsertCurrencyRateDto
    implements Built<UpsertCurrencyRateDto, UpsertCurrencyRateDtoBuilder> {
  /// Base / from currency (ISO code)
  @BuiltValueField(wireName: r'from')
  String get from;

  /// Quote / to currency (ISO code)
  @BuiltValueField(wireName: r'to')
  String get to;

  /// Positive decimal rate below 10000, up to 6 decimal places (currency_rates.rate is DECIMAL(10,6))
  @BuiltValueField(wireName: r'rate')
  String get rate;

  /// YYYY-MM-DD the rate takes effect (defaults to today)
  @BuiltValueField(wireName: r'effective_date')
  String? get effectiveDate;

  UpsertCurrencyRateDto._();

  factory UpsertCurrencyRateDto([
    void updates(UpsertCurrencyRateDtoBuilder b),
  ]) = _$UpsertCurrencyRateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertCurrencyRateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertCurrencyRateDto> get serializer =>
      _$UpsertCurrencyRateDtoSerializer();
}

class _$UpsertCurrencyRateDtoSerializer
    implements PrimitiveSerializer<UpsertCurrencyRateDto> {
  @override
  final Iterable<Type> types = const [
    UpsertCurrencyRateDto,
    _$UpsertCurrencyRateDto,
  ];

  @override
  final String wireName = r'UpsertCurrencyRateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertCurrencyRateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'from';
    yield serializers.serialize(
      object.from,
      specifiedType: const FullType(String),
    );
    yield r'to';
    yield serializers.serialize(
      object.to,
      specifiedType: const FullType(String),
    );
    yield r'rate';
    yield serializers.serialize(
      object.rate,
      specifiedType: const FullType(String),
    );
    if (object.effectiveDate != null) {
      yield r'effective_date';
      yield serializers.serialize(
        object.effectiveDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertCurrencyRateDto object, {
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
    required UpsertCurrencyRateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.from = valueDes;
          break;
        case r'to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.to = valueDes;
          break;
        case r'rate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rate = valueDes;
          break;
        case r'effective_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertCurrencyRateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertCurrencyRateDtoBuilder();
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
