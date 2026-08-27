//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/platform_currency_bucket_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_dashboard_metrics_response_dto.g.dart';

/// PlatformDashboardMetricsResponseDto
///
/// Properties:
/// * [totalTenants]
/// * [activeSubscriptions]
/// * [totalActiveUsers]
/// * [totalStudentsManaged]
/// * [revenueThisMonth] - Exact fixed-decimal money string; never a JSON number
/// * [revenueCurrency]
/// * [revenueByCurrency]
/// * [revenueMixedCurrency]
/// * [revenueUnconvertedCurrencies]
@BuiltValue()
abstract class PlatformDashboardMetricsResponseDto
    implements
        Built<
          PlatformDashboardMetricsResponseDto,
          PlatformDashboardMetricsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'totalTenants')
  num get totalTenants;

  @BuiltValueField(wireName: r'activeSubscriptions')
  num get activeSubscriptions;

  @BuiltValueField(wireName: r'totalActiveUsers')
  num get totalActiveUsers;

  @BuiltValueField(wireName: r'totalStudentsManaged')
  num get totalStudentsManaged;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'revenueThisMonth')
  String get revenueThisMonth;

  @BuiltValueField(wireName: r'revenueCurrency')
  String get revenueCurrency;

  @BuiltValueField(wireName: r'revenueByCurrency')
  BuiltList<PlatformCurrencyBucketResponseDto> get revenueByCurrency;

  @BuiltValueField(wireName: r'revenueMixedCurrency')
  bool get revenueMixedCurrency;

  @BuiltValueField(wireName: r'revenueUnconvertedCurrencies')
  BuiltList<String> get revenueUnconvertedCurrencies;

  PlatformDashboardMetricsResponseDto._();

  factory PlatformDashboardMetricsResponseDto([
    void updates(PlatformDashboardMetricsResponseDtoBuilder b),
  ]) = _$PlatformDashboardMetricsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformDashboardMetricsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformDashboardMetricsResponseDto> get serializer =>
      _$PlatformDashboardMetricsResponseDtoSerializer();
}

class _$PlatformDashboardMetricsResponseDtoSerializer
    implements PrimitiveSerializer<PlatformDashboardMetricsResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformDashboardMetricsResponseDto,
    _$PlatformDashboardMetricsResponseDto,
  ];

  @override
  final String wireName = r'PlatformDashboardMetricsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformDashboardMetricsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalTenants';
    yield serializers.serialize(
      object.totalTenants,
      specifiedType: const FullType(num),
    );
    yield r'activeSubscriptions';
    yield serializers.serialize(
      object.activeSubscriptions,
      specifiedType: const FullType(num),
    );
    yield r'totalActiveUsers';
    yield serializers.serialize(
      object.totalActiveUsers,
      specifiedType: const FullType(num),
    );
    yield r'totalStudentsManaged';
    yield serializers.serialize(
      object.totalStudentsManaged,
      specifiedType: const FullType(num),
    );
    yield r'revenueThisMonth';
    yield serializers.serialize(
      object.revenueThisMonth,
      specifiedType: const FullType(String),
    );
    yield r'revenueCurrency';
    yield serializers.serialize(
      object.revenueCurrency,
      specifiedType: const FullType(String),
    );
    yield r'revenueByCurrency';
    yield serializers.serialize(
      object.revenueByCurrency,
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformCurrencyBucketResponseDto),
      ]),
    );
    yield r'revenueMixedCurrency';
    yield serializers.serialize(
      object.revenueMixedCurrency,
      specifiedType: const FullType(bool),
    );
    yield r'revenueUnconvertedCurrencies';
    yield serializers.serialize(
      object.revenueUnconvertedCurrencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformDashboardMetricsResponseDto object, {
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
    required PlatformDashboardMetricsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalTenants':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalTenants = valueDes;
          break;
        case r'activeSubscriptions':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.activeSubscriptions = valueDes;
          break;
        case r'totalActiveUsers':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalActiveUsers = valueDes;
          break;
        case r'totalStudentsManaged':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStudentsManaged = valueDes;
          break;
        case r'revenueThisMonth':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.revenueThisMonth = valueDes;
          break;
        case r'revenueCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.revenueCurrency = valueDes;
          break;
        case r'revenueByCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlatformCurrencyBucketResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformCurrencyBucketResponseDto>;
          result.revenueByCurrency.replace(valueDes);
          break;
        case r'revenueMixedCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.revenueMixedCurrency = valueDes;
          break;
        case r'revenueUnconvertedCurrencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.revenueUnconvertedCurrencies.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformDashboardMetricsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformDashboardMetricsResponseDtoBuilder();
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
