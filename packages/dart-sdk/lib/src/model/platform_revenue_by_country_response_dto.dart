//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/platform_currency_bucket_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_revenue_by_country_response_dto.g.dart';

/// PlatformRevenueByCountryResponseDto
///
/// Properties:
/// * [country]
/// * [count]
/// * [countryCode]
/// * [revenue] - Exact fixed-decimal money string; never a JSON number
/// * [tenantCount]
/// * [percentage]
/// * [currency]
/// * [byCurrency]
/// * [unconvertedCurrencies]
@BuiltValue()
abstract class PlatformRevenueByCountryResponseDto
    implements
        Built<
          PlatformRevenueByCountryResponseDto,
          PlatformRevenueByCountryResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'country')
  String get country;

  @BuiltValueField(wireName: r'count')
  num get count;

  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'revenue')
  String get revenue;

  @BuiltValueField(wireName: r'tenant_count')
  num get tenantCount;

  @BuiltValueField(wireName: r'percentage')
  num get percentage;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'byCurrency')
  BuiltList<PlatformCurrencyBucketResponseDto> get byCurrency;

  @BuiltValueField(wireName: r'unconvertedCurrencies')
  BuiltList<String> get unconvertedCurrencies;

  PlatformRevenueByCountryResponseDto._();

  factory PlatformRevenueByCountryResponseDto([
    void updates(PlatformRevenueByCountryResponseDtoBuilder b),
  ]) = _$PlatformRevenueByCountryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformRevenueByCountryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformRevenueByCountryResponseDto> get serializer =>
      _$PlatformRevenueByCountryResponseDtoSerializer();
}

class _$PlatformRevenueByCountryResponseDtoSerializer
    implements PrimitiveSerializer<PlatformRevenueByCountryResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformRevenueByCountryResponseDto,
    _$PlatformRevenueByCountryResponseDto,
  ];

  @override
  final String wireName = r'PlatformRevenueByCountryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformRevenueByCountryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'country';
    yield serializers.serialize(
      object.country,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
    yield r'country_code';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    yield r'revenue';
    yield serializers.serialize(
      object.revenue,
      specifiedType: const FullType(String),
    );
    yield r'tenant_count';
    yield serializers.serialize(
      object.tenantCount,
      specifiedType: const FullType(num),
    );
    yield r'percentage';
    yield serializers.serialize(
      object.percentage,
      specifiedType: const FullType(num),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'byCurrency';
    yield serializers.serialize(
      object.byCurrency,
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformCurrencyBucketResponseDto),
      ]),
    );
    yield r'unconvertedCurrencies';
    yield serializers.serialize(
      object.unconvertedCurrencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformRevenueByCountryResponseDto object, {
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
    required PlatformRevenueByCountryResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'country':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.country = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.count = valueDes;
          break;
        case r'country_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countryCode = valueDes;
          break;
        case r'revenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.revenue = valueDes;
          break;
        case r'tenant_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.tenantCount = valueDes;
          break;
        case r'percentage':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.percentage = valueDes;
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
        case r'byCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlatformCurrencyBucketResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformCurrencyBucketResponseDto>;
          result.byCurrency.replace(valueDes);
          break;
        case r'unconvertedCurrencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.unconvertedCurrencies.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformRevenueByCountryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformRevenueByCountryResponseDtoBuilder();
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
