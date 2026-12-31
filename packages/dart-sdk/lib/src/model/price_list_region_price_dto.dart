//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'price_list_region_price_dto.g.dart';

/// PriceListRegionPriceDto
///
/// Properties:
/// * [currency]
/// * [period]
/// * [unitMinor] - Per active student, integer minor units
/// * [minimumMinor] - Minimum per period, integer minor units
/// * [prepaid]
/// * [allModules]
/// * [setupFeeMinor]
/// * [smsPricing]
@BuiltValue()
abstract class PriceListRegionPriceDto
    implements Built<PriceListRegionPriceDto, PriceListRegionPriceDtoBuilder> {
  @BuiltValueField(wireName: r'currency')
  PriceListRegionPriceDtoCurrencyEnum get currency;
  // enum currencyEnum {  KES,  USD,  };

  @BuiltValueField(wireName: r'period')
  PriceListRegionPriceDtoPeriodEnum get period;
  // enum periodEnum {  term,  month,  };

  /// Per active student, integer minor units
  @BuiltValueField(wireName: r'unit_minor')
  String get unitMinor;

  /// Minimum per period, integer minor units
  @BuiltValueField(wireName: r'minimum_minor')
  String get minimumMinor;

  @BuiltValueField(wireName: r'prepaid')
  bool get prepaid;

  @BuiltValueField(wireName: r'all_modules')
  bool get allModules;

  @BuiltValueField(wireName: r'setup_fee_minor')
  PriceListRegionPriceDtoSetupFeeMinorEnum get setupFeeMinor;
  // enum setupFeeMinorEnum {  0,  };

  @BuiltValueField(wireName: r'sms_pricing')
  PriceListRegionPriceDtoSmsPricingEnum get smsPricing;
  // enum smsPricingEnum {  at_cost,  };

  PriceListRegionPriceDto._();

  factory PriceListRegionPriceDto(
          [void updates(PriceListRegionPriceDtoBuilder b)]) =
      _$PriceListRegionPriceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PriceListRegionPriceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PriceListRegionPriceDto> get serializer =>
      _$PriceListRegionPriceDtoSerializer();
}

class _$PriceListRegionPriceDtoSerializer
    implements PrimitiveSerializer<PriceListRegionPriceDto> {
  @override
  final Iterable<Type> types = const [
    PriceListRegionPriceDto,
    _$PriceListRegionPriceDto
  ];

  @override
  final String wireName = r'PriceListRegionPriceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PriceListRegionPriceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(PriceListRegionPriceDtoCurrencyEnum),
    );
    yield r'period';
    yield serializers.serialize(
      object.period,
      specifiedType: const FullType(PriceListRegionPriceDtoPeriodEnum),
    );
    yield r'unit_minor';
    yield serializers.serialize(
      object.unitMinor,
      specifiedType: const FullType(String),
    );
    yield r'minimum_minor';
    yield serializers.serialize(
      object.minimumMinor,
      specifiedType: const FullType(String),
    );
    yield r'prepaid';
    yield serializers.serialize(
      object.prepaid,
      specifiedType: const FullType(bool),
    );
    yield r'all_modules';
    yield serializers.serialize(
      object.allModules,
      specifiedType: const FullType(bool),
    );
    yield r'setup_fee_minor';
    yield serializers.serialize(
      object.setupFeeMinor,
      specifiedType: const FullType(PriceListRegionPriceDtoSetupFeeMinorEnum),
    );
    yield r'sms_pricing';
    yield serializers.serialize(
      object.smsPricing,
      specifiedType: const FullType(PriceListRegionPriceDtoSmsPricingEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PriceListRegionPriceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required PriceListRegionPriceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PriceListRegionPriceDtoCurrencyEnum),
          ) as PriceListRegionPriceDtoCurrencyEnum;
          result.currency = valueDes;
          break;
        case r'period':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PriceListRegionPriceDtoPeriodEnum),
          ) as PriceListRegionPriceDtoPeriodEnum;
          result.period = valueDes;
          break;
        case r'unit_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.unitMinor = valueDes;
          break;
        case r'minimum_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.minimumMinor = valueDes;
          break;
        case r'prepaid':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.prepaid = valueDes;
          break;
        case r'all_modules':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.allModules = valueDes;
          break;
        case r'setup_fee_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(PriceListRegionPriceDtoSetupFeeMinorEnum),
          ) as PriceListRegionPriceDtoSetupFeeMinorEnum;
          result.setupFeeMinor = valueDes;
          break;
        case r'sms_pricing':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(PriceListRegionPriceDtoSmsPricingEnum),
          ) as PriceListRegionPriceDtoSmsPricingEnum;
          result.smsPricing = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PriceListRegionPriceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PriceListRegionPriceDtoBuilder();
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

class PriceListRegionPriceDtoCurrencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'KES')
  static const PriceListRegionPriceDtoCurrencyEnum KES =
      _$priceListRegionPriceDtoCurrencyEnum_KES;
  @BuiltValueEnumConst(wireName: r'USD')
  static const PriceListRegionPriceDtoCurrencyEnum USD =
      _$priceListRegionPriceDtoCurrencyEnum_USD;

  static Serializer<PriceListRegionPriceDtoCurrencyEnum> get serializer =>
      _$priceListRegionPriceDtoCurrencyEnumSerializer;

  const PriceListRegionPriceDtoCurrencyEnum._(String name) : super(name);

  static BuiltSet<PriceListRegionPriceDtoCurrencyEnum> get values =>
      _$priceListRegionPriceDtoCurrencyEnumValues;
  static PriceListRegionPriceDtoCurrencyEnum valueOf(String name) =>
      _$priceListRegionPriceDtoCurrencyEnumValueOf(name);
}

class PriceListRegionPriceDtoPeriodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'term')
  static const PriceListRegionPriceDtoPeriodEnum term =
      _$priceListRegionPriceDtoPeriodEnum_term;
  @BuiltValueEnumConst(wireName: r'month')
  static const PriceListRegionPriceDtoPeriodEnum month =
      _$priceListRegionPriceDtoPeriodEnum_month;

  static Serializer<PriceListRegionPriceDtoPeriodEnum> get serializer =>
      _$priceListRegionPriceDtoPeriodEnumSerializer;

  const PriceListRegionPriceDtoPeriodEnum._(String name) : super(name);

  static BuiltSet<PriceListRegionPriceDtoPeriodEnum> get values =>
      _$priceListRegionPriceDtoPeriodEnumValues;
  static PriceListRegionPriceDtoPeriodEnum valueOf(String name) =>
      _$priceListRegionPriceDtoPeriodEnumValueOf(name);
}

class PriceListRegionPriceDtoSetupFeeMinorEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'0')
  static const PriceListRegionPriceDtoSetupFeeMinorEnum n0 =
      _$priceListRegionPriceDtoSetupFeeMinorEnum_n0;

  static Serializer<PriceListRegionPriceDtoSetupFeeMinorEnum> get serializer =>
      _$priceListRegionPriceDtoSetupFeeMinorEnumSerializer;

  const PriceListRegionPriceDtoSetupFeeMinorEnum._(String name) : super(name);

  static BuiltSet<PriceListRegionPriceDtoSetupFeeMinorEnum> get values =>
      _$priceListRegionPriceDtoSetupFeeMinorEnumValues;
  static PriceListRegionPriceDtoSetupFeeMinorEnum valueOf(String name) =>
      _$priceListRegionPriceDtoSetupFeeMinorEnumValueOf(name);
}

class PriceListRegionPriceDtoSmsPricingEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'at_cost')
  static const PriceListRegionPriceDtoSmsPricingEnum atCost =
      _$priceListRegionPriceDtoSmsPricingEnum_atCost;

  static Serializer<PriceListRegionPriceDtoSmsPricingEnum> get serializer =>
      _$priceListRegionPriceDtoSmsPricingEnumSerializer;

  const PriceListRegionPriceDtoSmsPricingEnum._(String name) : super(name);

  static BuiltSet<PriceListRegionPriceDtoSmsPricingEnum> get values =>
      _$priceListRegionPriceDtoSmsPricingEnumValues;
  static PriceListRegionPriceDtoSmsPricingEnum valueOf(String name) =>
      _$priceListRegionPriceDtoSmsPricingEnumValueOf(name);
}
