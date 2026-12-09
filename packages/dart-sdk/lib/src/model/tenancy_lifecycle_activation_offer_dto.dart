//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_activation_offer_dto.g.dart';

/// TenancyLifecycleActivationOfferDto
///
/// Properties:
/// * [id]
/// * [offerKey]
/// * [version]
/// * [planCode]
/// * [eligibleTenantId] - The one addressed tenant
/// * [cohort] - Always null
/// * [countryCode]
/// * [currency]
/// * [priceAmount] - Exact decimal string; \"0\" is no-charge
/// * [billingPeriod]
/// * [taxCode]
/// * [taxRate] - Exact decimal string
/// * [entitlements]
/// * [trialDays]
/// * [trialConversion]
/// * [termsRef] - Written-terms record the offer cites
/// * [state]
/// * [authoredBy]
/// * [approvedBy]
/// * [approvedAt]
/// * [validFrom]
/// * [validTo]
/// * [entitlementEndsAt] - Entitlement end copied to the tenant subscription on activation (always set on a choice)
/// * [termsDigest] - sha256 terms digest to present unaltered on activation
@BuiltValue()
abstract class TenancyLifecycleActivationOfferDto
    implements
        Built<
          TenancyLifecycleActivationOfferDto,
          TenancyLifecycleActivationOfferDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'offer_key')
  String get offerKey;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'plan_code')
  String get planCode;

  /// The one addressed tenant
  @BuiltValueField(wireName: r'eligible_tenant_id')
  String get eligibleTenantId;

  /// Always null
  @BuiltValueField(wireName: r'cohort')
  String? get cohort;

  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Exact decimal string; \"0\" is no-charge
  @BuiltValueField(wireName: r'price_amount')
  String get priceAmount;

  @BuiltValueField(wireName: r'billing_period')
  TenancyLifecycleActivationOfferDtoBillingPeriodEnum get billingPeriod;
  // enum billingPeriodEnum {  agreement,  month,  year,  };

  @BuiltValueField(wireName: r'tax_code')
  String get taxCode;

  /// Exact decimal string
  @BuiltValueField(wireName: r'tax_rate')
  String get taxRate;

  @BuiltValueField(wireName: r'entitlements')
  JsonObject get entitlements;

  @BuiltValueField(wireName: r'trial_days')
  num? get trialDays;

  @BuiltValueField(wireName: r'trial_conversion')
  String? get trialConversion;

  /// Written-terms record the offer cites
  @BuiltValueField(wireName: r'terms_ref')
  String get termsRef;

  @BuiltValueField(wireName: r'state')
  TenancyLifecycleActivationOfferDtoStateEnum get state;
  // enum stateEnum {  approved,  };

  @BuiltValueField(wireName: r'authored_by')
  String get authoredBy;

  @BuiltValueField(wireName: r'approved_by')
  String get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime get approvedAt;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime get validTo;

  /// Entitlement end copied to the tenant subscription on activation (always set on a choice)
  @BuiltValueField(wireName: r'entitlement_ends_at')
  DateTime get entitlementEndsAt;

  /// sha256 terms digest to present unaltered on activation
  @BuiltValueField(wireName: r'terms_digest')
  String get termsDigest;

  TenancyLifecycleActivationOfferDto._();

  factory TenancyLifecycleActivationOfferDto([
    void updates(TenancyLifecycleActivationOfferDtoBuilder b),
  ]) = _$TenancyLifecycleActivationOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleActivationOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleActivationOfferDto> get serializer =>
      _$TenancyLifecycleActivationOfferDtoSerializer();
}

class _$TenancyLifecycleActivationOfferDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleActivationOfferDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleActivationOfferDto,
    _$TenancyLifecycleActivationOfferDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleActivationOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleActivationOfferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'offer_key';
    yield serializers.serialize(
      object.offerKey,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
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
    yield r'cohort';
    yield object.cohort == null
        ? null
        : serializers.serialize(
            object.cohort,
            specifiedType: const FullType.nullable(String),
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
        TenancyLifecycleActivationOfferDtoBillingPeriodEnum,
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
    yield r'trial_days';
    yield object.trialDays == null
        ? null
        : serializers.serialize(
            object.trialDays,
            specifiedType: const FullType.nullable(num),
          );
    yield r'trial_conversion';
    yield object.trialConversion == null
        ? null
        : serializers.serialize(
            object.trialConversion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'terms_ref';
    yield serializers.serialize(
      object.termsRef,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TenancyLifecycleActivationOfferDtoStateEnum,
      ),
    );
    yield r'authored_by';
    yield serializers.serialize(
      object.authoredBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_by';
    yield serializers.serialize(
      object.approvedBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_at';
    yield serializers.serialize(
      object.approvedAt,
      specifiedType: const FullType(DateTime),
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
    yield r'entitlement_ends_at';
    yield serializers.serialize(
      object.entitlementEndsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'terms_digest';
    yield serializers.serialize(
      object.termsDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleActivationOfferDto object, {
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
    required TenancyLifecycleActivationOfferDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'offer_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offerKey = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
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
        case r'cohort':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.cohort = valueDes;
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
                      TenancyLifecycleActivationOfferDtoBillingPeriodEnum,
                    ),
                  )
                  as TenancyLifecycleActivationOfferDtoBillingPeriodEnum;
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
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.trialDays = valueDes;
          break;
        case r'trial_conversion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleActivationOfferDtoStateEnum,
                    ),
                  )
                  as TenancyLifecycleActivationOfferDtoStateEnum;
          result.state = valueDes;
          break;
        case r'authored_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authoredBy = valueDes;
          break;
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.approvedAt = valueDes;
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
        case r'terms_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termsDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleActivationOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleActivationOfferDtoBuilder();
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

class TenancyLifecycleActivationOfferDtoBillingPeriodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'agreement')
  static const TenancyLifecycleActivationOfferDtoBillingPeriodEnum agreement =
      _$tenancyLifecycleActivationOfferDtoBillingPeriodEnum_agreement;
  @BuiltValueEnumConst(wireName: r'month')
  static const TenancyLifecycleActivationOfferDtoBillingPeriodEnum month =
      _$tenancyLifecycleActivationOfferDtoBillingPeriodEnum_month;
  @BuiltValueEnumConst(wireName: r'year')
  static const TenancyLifecycleActivationOfferDtoBillingPeriodEnum year =
      _$tenancyLifecycleActivationOfferDtoBillingPeriodEnum_year;

  static Serializer<TenancyLifecycleActivationOfferDtoBillingPeriodEnum>
  get serializer =>
      _$tenancyLifecycleActivationOfferDtoBillingPeriodEnumSerializer;

  const TenancyLifecycleActivationOfferDtoBillingPeriodEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleActivationOfferDtoBillingPeriodEnum>
  get values => _$tenancyLifecycleActivationOfferDtoBillingPeriodEnumValues;
  static TenancyLifecycleActivationOfferDtoBillingPeriodEnum valueOf(
    String name,
  ) => _$tenancyLifecycleActivationOfferDtoBillingPeriodEnumValueOf(name);
}

class TenancyLifecycleActivationOfferDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const TenancyLifecycleActivationOfferDtoStateEnum approved =
      _$tenancyLifecycleActivationOfferDtoStateEnum_approved;

  static Serializer<TenancyLifecycleActivationOfferDtoStateEnum>
  get serializer => _$tenancyLifecycleActivationOfferDtoStateEnumSerializer;

  const TenancyLifecycleActivationOfferDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleActivationOfferDtoStateEnum> get values =>
      _$tenancyLifecycleActivationOfferDtoStateEnumValues;
  static TenancyLifecycleActivationOfferDtoStateEnum valueOf(String name) =>
      _$tenancyLifecycleActivationOfferDtoStateEnumValueOf(name);
}
