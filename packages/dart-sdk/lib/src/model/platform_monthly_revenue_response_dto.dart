//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/platform_currency_bucket_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_monthly_revenue_response_dto.g.dart';

/// PlatformMonthlyRevenueResponseDto
///
/// Properties:
/// * [month]
/// * [revenue] - Exact fixed-decimal money string; never a JSON number
/// * [newRevenue] - Exact fixed-decimal money string; never a JSON number
/// * [churnedRevenue] - Exact fixed-decimal money string; never a JSON number
/// * [currency]
/// * [byCurrency]
/// * [mixedCurrency]
/// * [unconvertedCurrencies]
@BuiltValue()
abstract class PlatformMonthlyRevenueResponseDto
    implements
        Built<
          PlatformMonthlyRevenueResponseDto,
          PlatformMonthlyRevenueResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'month')
  String get month;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'revenue')
  String get revenue;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'new_revenue')
  String get newRevenue;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'churned_revenue')
  String get churnedRevenue;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'byCurrency')
  BuiltList<PlatformCurrencyBucketResponseDto> get byCurrency;

  @BuiltValueField(wireName: r'mixedCurrency')
  bool get mixedCurrency;

  @BuiltValueField(wireName: r'unconvertedCurrencies')
  BuiltList<String> get unconvertedCurrencies;

  PlatformMonthlyRevenueResponseDto._();

  factory PlatformMonthlyRevenueResponseDto([
    void updates(PlatformMonthlyRevenueResponseDtoBuilder b),
  ]) = _$PlatformMonthlyRevenueResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformMonthlyRevenueResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformMonthlyRevenueResponseDto> get serializer =>
      _$PlatformMonthlyRevenueResponseDtoSerializer();
}

class _$PlatformMonthlyRevenueResponseDtoSerializer
    implements PrimitiveSerializer<PlatformMonthlyRevenueResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformMonthlyRevenueResponseDto,
    _$PlatformMonthlyRevenueResponseDto,
  ];

  @override
  final String wireName = r'PlatformMonthlyRevenueResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformMonthlyRevenueResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'month';
    yield serializers.serialize(
      object.month,
      specifiedType: const FullType(String),
    );
    yield r'revenue';
    yield serializers.serialize(
      object.revenue,
      specifiedType: const FullType(String),
    );
    yield r'new_revenue';
    yield serializers.serialize(
      object.newRevenue,
      specifiedType: const FullType(String),
    );
    yield r'churned_revenue';
    yield serializers.serialize(
      object.churnedRevenue,
      specifiedType: const FullType(String),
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
    yield r'mixedCurrency';
    yield serializers.serialize(
      object.mixedCurrency,
      specifiedType: const FullType(bool),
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
    PlatformMonthlyRevenueResponseDto object, {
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
    required PlatformMonthlyRevenueResponseDtoBuilder result,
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
        case r'revenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.revenue = valueDes;
          break;
        case r'new_revenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newRevenue = valueDes;
          break;
        case r'churned_revenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.churnedRevenue = valueDes;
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
        case r'mixedCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.mixedCurrency = valueDes;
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
  PlatformMonthlyRevenueResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformMonthlyRevenueResponseDtoBuilder();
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
