//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_create_offer_dto.g.dart';

/// TenancyLifecycleCreateOfferDto
///
/// Properties:
/// * [offerKey] - Stable offer key; versions increment per key
/// * [planCode]
/// * [eligibleTenantId] - The single eligible tenant (no wildcard eligibility)
/// * [countryCode]
/// * [currency]
/// * [priceAmount] - Exact decimal string; 0 only for an approved no-charge agreement
/// * [billingPeriod]
/// * [taxCode]
/// * [taxRate] - Decimal rate string, e.g. 0.16
/// * [entitlements] - Operation entitlements granted by these terms
/// * [trialDays] - Approved trial length; absent means no trial
/// * [trialConversion]
/// * [termsRef] - OWNER-COMMERCIAL-001 written-terms record the offer cites
/// * [validFrom]
/// * [validTo]
/// * [entitlementEndsAt] - Entitlement end activation copies to the tenant subscription; an offer without one cannot be activated
/// * [intentId]
@BuiltValue()
abstract class TenancyLifecycleCreateOfferDto
    implements
        Built<
          TenancyLifecycleCreateOfferDto,
          TenancyLifecycleCreateOfferDtoBuilder
        > {
  /// Stable offer key; versions increment per key
  @BuiltValueField(wireName: r'offer_key')
  String get offerKey;

  @BuiltValueField(wireName: r'plan_code')
  String get planCode;

  /// The single eligible tenant (no wildcard eligibility)
  @BuiltValueField(wireName: r'eligible_tenant_id')
  String get eligibleTenantId;

  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Exact decimal string; 0 only for an approved no-charge agreement
  @BuiltValueField(wireName: r'price_amount')
  String get priceAmount;

  @BuiltValueField(wireName: r'billing_period')
  TenancyLifecycleCreateOfferDtoBillingPeriodEnum get billingPeriod;
  // enum billingPeriodEnum {  agreement,  month,  year,  };

  @BuiltValueField(wireName: r'tax_code')
  String get taxCode;

  /// Decimal rate string, e.g. 0.16
  @BuiltValueField(wireName: r'tax_rate')
  String get taxRate;

  /// Operation entitlements granted by these terms
  @BuiltValueField(wireName: r'entitlements')
  JsonObject get entitlements;

  /// Approved trial length; absent means no trial
  @BuiltValueField(wireName: r'trial_days')
  num? get trialDays;

  @BuiltValueField(wireName: r'trial_conversion')
  TenancyLifecycleCreateOfferDtoTrialConversionEnum? get trialConversion;
  // enum trialConversionEnum {  none,  };

  /// OWNER-COMMERCIAL-001 written-terms record the offer cites
  @BuiltValueField(wireName: r'terms_ref')
  String get termsRef;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime get validTo;

  /// Entitlement end activation copies to the tenant subscription; an offer without one cannot be activated
  @BuiltValueField(wireName: r'entitlement_ends_at')
  DateTime? get entitlementEndsAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleCreateOfferDto._();

  factory TenancyLifecycleCreateOfferDto([
    void updates(TenancyLifecycleCreateOfferDtoBuilder b),
  ]) = _$TenancyLifecycleCreateOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleCreateOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleCreateOfferDto> get serializer =>
      _$TenancyLifecycleCreateOfferDtoSerializer();
}

class _$TenancyLifecycleCreateOfferDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleCreateOfferDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleCreateOfferDto,
    _$TenancyLifecycleCreateOfferDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleCreateOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleCreateOfferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offer_key';
    yield serializers.serialize(
      object.offerKey,
      specifiedType: const FullType(String),
    );
    yield r'plan_code';
    yield serializers.serialize(
      object.planCode,
      specifiedType: const FullType(String),
    );
    yield r'eligible_tenant_id';
    yield serializers.serialize(
      object.eligibleTenantId,
      specifiedType: const FullType(String),
    );
    yield r'country_code';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'price_amount';
    yield serializers.serialize(
      object.priceAmount,
      specifiedType: const FullType(String),
    );
    yield r'billing_period';
    yield serializers.serialize(
      object.billingPeriod,
      specifiedType: const FullType(
        TenancyLifecycleCreateOfferDtoBillingPeriodEnum,
      ),
    );
    yield r'tax_code';
    yield serializers.serialize(
      object.taxCode,
      specifiedType: const FullType(String),
    );
    yield r'tax_rate';
    yield serializers.serialize(
      object.taxRate,
      specifiedType: const FullType(String),
    );
    yield r'entitlements';
    yield serializers.serialize(
      object.entitlements,
      specifiedType: const FullType(JsonObject),
    );
    if (object.trialDays != null) {
      yield r'trial_days';
      yield serializers.serialize(
        object.trialDays,
        specifiedType: const FullType(num),
      );
    }
    if (object.trialConversion != null) {
      yield r'trial_conversion';
      yield serializers.serialize(
        object.trialConversion,
        specifiedType: const FullType(
          TenancyLifecycleCreateOfferDtoTrialConversionEnum,
        ),
      );
    }
    yield r'terms_ref';
    yield serializers.serialize(
      object.termsRef,
      specifiedType: const FullType(String),
    );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield serializers.serialize(
      object.validTo,
      specifiedType: const FullType(DateTime),
    );
    if (object.entitlementEndsAt != null) {
      yield r'entitlement_ends_at';
      yield serializers.serialize(
        object.entitlementEndsAt,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleCreateOfferDto object, {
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
    required TenancyLifecycleCreateOfferDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offer_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offerKey = valueDes;
          break;
        case r'plan_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planCode = valueDes;
          break;
        case r'eligible_tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eligibleTenantId = valueDes;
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'price_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.priceAmount = valueDes;
          break;
        case r'billing_period':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleCreateOfferDtoBillingPeriodEnum,
                    ),
                  )
                  as TenancyLifecycleCreateOfferDtoBillingPeriodEnum;
          result.billingPeriod = valueDes;
          break;
        case r'tax_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.taxCode = valueDes;
          break;
        case r'tax_rate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.taxRate = valueDes;
          break;
        case r'entitlements':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.entitlements = valueDes;
          break;
        case r'trial_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.trialDays = valueDes;
          break;
        case r'trial_conversion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleCreateOfferDtoTrialConversionEnum,
                    ),
                  )
                  as TenancyLifecycleCreateOfferDtoTrialConversionEnum;
          result.trialConversion = valueDes;
          break;
        case r'terms_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termsRef = valueDes;
          break;
        case r'valid_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.validTo = valueDes;
          break;
        case r'entitlement_ends_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.entitlementEndsAt = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleCreateOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleCreateOfferDtoBuilder();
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

class TenancyLifecycleCreateOfferDtoBillingPeriodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'agreement')
  static const TenancyLifecycleCreateOfferDtoBillingPeriodEnum agreement =
      _$tenancyLifecycleCreateOfferDtoBillingPeriodEnum_agreement;
  @BuiltValueEnumConst(wireName: r'month')
  static const TenancyLifecycleCreateOfferDtoBillingPeriodEnum month =
      _$tenancyLifecycleCreateOfferDtoBillingPeriodEnum_month;
  @BuiltValueEnumConst(wireName: r'year')
  static const TenancyLifecycleCreateOfferDtoBillingPeriodEnum year =
      _$tenancyLifecycleCreateOfferDtoBillingPeriodEnum_year;

  static Serializer<TenancyLifecycleCreateOfferDtoBillingPeriodEnum>
  get serializer => _$tenancyLifecycleCreateOfferDtoBillingPeriodEnumSerializer;

  const TenancyLifecycleCreateOfferDtoBillingPeriodEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleCreateOfferDtoBillingPeriodEnum> get values =>
      _$tenancyLifecycleCreateOfferDtoBillingPeriodEnumValues;
  static TenancyLifecycleCreateOfferDtoBillingPeriodEnum valueOf(String name) =>
      _$tenancyLifecycleCreateOfferDtoBillingPeriodEnumValueOf(name);
}

class TenancyLifecycleCreateOfferDtoTrialConversionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const TenancyLifecycleCreateOfferDtoTrialConversionEnum none =
      _$tenancyLifecycleCreateOfferDtoTrialConversionEnum_none;

  static Serializer<TenancyLifecycleCreateOfferDtoTrialConversionEnum>
  get serializer =>
      _$tenancyLifecycleCreateOfferDtoTrialConversionEnumSerializer;

  const TenancyLifecycleCreateOfferDtoTrialConversionEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleCreateOfferDtoTrialConversionEnum>
  get values => _$tenancyLifecycleCreateOfferDtoTrialConversionEnumValues;
  static TenancyLifecycleCreateOfferDtoTrialConversionEnum valueOf(
    String name,
  ) => _$tenancyLifecycleCreateOfferDtoTrialConversionEnumValueOf(name);
}
