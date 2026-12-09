//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/platform_currency_bucket_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_metrics_response_dto.g.dart';

/// PlatformMetricsResponseDto
///
/// Properties:
/// * [totalTenants]
/// * [activeTenants]
/// * [totalStudents]
/// * [totalStaff]
/// * [totalRevenue] - Exact fixed-decimal money string; never a JSON number
/// * [totalRevenueCurrency]
/// * [totalRevenueByCurrency]
/// * [totalRevenueUnconvertedCurrencies]
/// * [mrr] - Exact fixed-decimal money string; never a JSON number
/// * [arr] - Exact fixed-decimal money string; never a JSON number
/// * [churnRate]
/// * [growthRate]
@BuiltValue()
abstract class PlatformMetricsResponseDto
    implements
        Built<PlatformMetricsResponseDto, PlatformMetricsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'total_tenants')
  num get totalTenants;

  @BuiltValueField(wireName: r'active_tenants')
  num get activeTenants;

  @BuiltValueField(wireName: r'total_students')
  num get totalStudents;

  @BuiltValueField(wireName: r'total_staff')
  num get totalStaff;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'total_revenue')
  String get totalRevenue;

  @BuiltValueField(wireName: r'total_revenue_currency')
  String get totalRevenueCurrency;

  @BuiltValueField(wireName: r'total_revenue_by_currency')
  BuiltList<PlatformCurrencyBucketResponseDto> get totalRevenueByCurrency;

  @BuiltValueField(wireName: r'total_revenue_unconverted_currencies')
  BuiltList<String> get totalRevenueUnconvertedCurrencies;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'mrr')
  String get mrr;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'arr')
  String get arr;

  @BuiltValueField(wireName: r'churn_rate')
  num? get churnRate;

  @BuiltValueField(wireName: r'growth_rate')
  num? get growthRate;

  PlatformMetricsResponseDto._();

  factory PlatformMetricsResponseDto([
    void updates(PlatformMetricsResponseDtoBuilder b),
  ]) = _$PlatformMetricsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformMetricsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformMetricsResponseDto> get serializer =>
      _$PlatformMetricsResponseDtoSerializer();
}

class _$PlatformMetricsResponseDtoSerializer
    implements PrimitiveSerializer<PlatformMetricsResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformMetricsResponseDto,
    _$PlatformMetricsResponseDto,
  ];

  @override
  final String wireName = r'PlatformMetricsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformMetricsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total_tenants';
    yield serializers.serialize(
      object.totalTenants,
      specifiedType: const FullType(num),
    );
    yield r'active_tenants';
    yield serializers.serialize(
      object.activeTenants,
      specifiedType: const FullType(num),
    );
    yield r'total_students';
    yield serializers.serialize(
      object.totalStudents,
      specifiedType: const FullType(num),
    );
    yield r'total_staff';
    yield serializers.serialize(
      object.totalStaff,
      specifiedType: const FullType(num),
    );
    yield r'total_revenue';
    yield serializers.serialize(
      object.totalRevenue,
      specifiedType: const FullType(String),
    );
    yield r'total_revenue_currency';
    yield serializers.serialize(
      object.totalRevenueCurrency,
      specifiedType: const FullType(String),
    );
    yield r'total_revenue_by_currency';
    yield serializers.serialize(
      object.totalRevenueByCurrency,
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformCurrencyBucketResponseDto),
      ]),
    );
    yield r'total_revenue_unconverted_currencies';
    yield serializers.serialize(
      object.totalRevenueUnconvertedCurrencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'mrr';
    yield serializers.serialize(
      object.mrr,
      specifiedType: const FullType(String),
    );
    yield r'arr';
    yield serializers.serialize(
      object.arr,
      specifiedType: const FullType(String),
    );
    yield r'churn_rate';
    yield object.churnRate == null
        ? null
        : serializers.serialize(
            object.churnRate,
            specifiedType: const FullType.nullable(num),
          );
    yield r'growth_rate';
    yield object.growthRate == null
        ? null
        : serializers.serialize(
            object.growthRate,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformMetricsResponseDto object, {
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
    required PlatformMetricsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total_tenants':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalTenants = valueDes;
          break;
        case r'active_tenants':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.activeTenants = valueDes;
          break;
        case r'total_students':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStudents = valueDes;
          break;
        case r'total_staff':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStaff = valueDes;
          break;
        case r'total_revenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalRevenue = valueDes;
          break;
        case r'total_revenue_currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalRevenueCurrency = valueDes;
          break;
        case r'total_revenue_by_currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlatformCurrencyBucketResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformCurrencyBucketResponseDto>;
          result.totalRevenueByCurrency.replace(valueDes);
          break;
        case r'total_revenue_unconverted_currencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.totalRevenueUnconvertedCurrencies.replace(valueDes);
          break;
        case r'mrr':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mrr = valueDes;
          break;
        case r'arr':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.arr = valueDes;
          break;
        case r'churn_rate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.churnRate = valueDes;
          break;
        case r'growth_rate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.growthRate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformMetricsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformMetricsResponseDtoBuilder();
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
