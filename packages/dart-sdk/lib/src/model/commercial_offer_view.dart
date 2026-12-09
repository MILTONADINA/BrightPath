//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'commercial_offer_view.g.dart';

/// CommercialOfferView
///
/// Properties:
/// * [id]
/// * [offerKey]
/// * [version]
/// * [planCode]
/// * [eligibleTenantId]
/// * [cohort]
/// * [countryCode]
/// * [currency]
/// * [priceAmount] - numeric(14,2) as a decimal string; null is unpriced
/// * [billingPeriod]
/// * [taxCode]
/// * [taxRate] - numeric(6,4) as a decimal string
/// * [entitlements]
/// * [trialDays]
/// * [trialConversion]
/// * [termsRef]
/// * [state]
/// * [authoredBy]
/// * [approvedBy]
/// * [approvedAt]
/// * [validFrom]
/// * [validTo]
/// * [entitlementEndsAt]
/// * [intentId]
/// * [requestDigest]
/// * [createdAt]
@BuiltValue()
abstract class CommercialOfferView
    implements Built<CommercialOfferView, CommercialOfferViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'offer_key')
  String get offerKey;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'plan_code')
  String get planCode;

  @BuiltValueField(wireName: r'eligible_tenant_id')
  String get eligibleTenantId;

  @BuiltValueField(wireName: r'cohort')
  String? get cohort;

  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// numeric(14,2) as a decimal string; null is unpriced
  @BuiltValueField(wireName: r'price_amount')
  String? get priceAmount;

  @BuiltValueField(wireName: r'billing_period')
  String get billingPeriod;

  @BuiltValueField(wireName: r'tax_code')
  String get taxCode;

  /// numeric(6,4) as a decimal string
  @BuiltValueField(wireName: r'tax_rate')
  String get taxRate;

  @BuiltValueField(wireName: r'entitlements')
  BuiltMap<String, JsonObject?> get entitlements;

  @BuiltValueField(wireName: r'trial_days')
  int? get trialDays;

  @BuiltValueField(wireName: r'trial_conversion')
  String? get trialConversion;

  @BuiltValueField(wireName: r'terms_ref')
  String get termsRef;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'authored_by')
  String get authoredBy;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime? get approvedAt;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime get validTo;

  @BuiltValueField(wireName: r'entitlement_ends_at')
  DateTime? get entitlementEndsAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  CommercialOfferView._();

  factory CommercialOfferView([void updates(CommercialOfferViewBuilder b)]) =
      _$CommercialOfferView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommercialOfferViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommercialOfferView> get serializer =>
      _$CommercialOfferViewSerializer();
}

class _$CommercialOfferViewSerializer
    implements PrimitiveSerializer<CommercialOfferView> {
  @override
  final Iterable<Type> types = const [
    CommercialOfferView,
    _$CommercialOfferView,
  ];

  @override
  final String wireName = r'CommercialOfferView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommercialOfferView object, {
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
      specifiedType: const FullType(int),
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
    yield object.priceAmount == null
        ? null
        : serializers.serialize(
            object.priceAmount,
            specifiedType: const FullType.nullable(String),
          );
    yield r'billing_period';
    yield serializers.serialize(
      object.billingPeriod,
      specifiedType: const FullType(String),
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
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'trial_days';
    yield object.trialDays == null
        ? null
        : serializers.serialize(
            object.trialDays,
            specifiedType: const FullType.nullable(int),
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
      specifiedType: const FullType(String),
    );
    yield r'authored_by';
    yield serializers.serialize(
      object.authoredBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_at';
    yield object.approvedAt == null
        ? null
        : serializers.serialize(
            object.approvedAt,
            specifiedType: const FullType.nullable(DateTime),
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
    yield object.entitlementEndsAt == null
        ? null
        : serializers.serialize(
            object.entitlementEndsAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommercialOfferView object, {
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
    required CommercialOfferViewBuilder result,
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
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.priceAmount = valueDes;
          break;
        case r'billing_period':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.entitlements.replace(valueDes);
          break;
        case r'trial_days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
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
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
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
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommercialOfferView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommercialOfferViewBuilder();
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
