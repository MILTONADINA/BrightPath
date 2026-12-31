//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_offer_view_dto.g.dart';

/// SchoolOfferViewDto
///
/// Properties:
/// * [offerId]
/// * [offerKey]
/// * [version]
/// * [state]
/// * [tenantId]
/// * [schoolId]
/// * [countryCode]
/// * [currency]
/// * [priceAmount] - Exact decimal text
/// * [amountMinor] - Exact integer minor units as text
/// * [billingPeriod]
/// * [activeStudents] - Whole count as text
/// * [priceListVersionId]
/// * [regionMapVersionId]
/// * [trialTermsVersionId]
@BuiltValue()
abstract class SchoolOfferViewDto
    implements Built<SchoolOfferViewDto, SchoolOfferViewDtoBuilder> {
  @BuiltValueField(wireName: r'offer_id')
  String get offerId;

  @BuiltValueField(wireName: r'offer_key')
  String get offerKey;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  SchoolOfferViewDtoStateEnum get state;
  // enum stateEnum {  draft,  approved,  retired,  };

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Exact decimal text
  @BuiltValueField(wireName: r'price_amount')
  String get priceAmount;

  /// Exact integer minor units as text
  @BuiltValueField(wireName: r'amount_minor')
  String get amountMinor;

  @BuiltValueField(wireName: r'billing_period')
  SchoolOfferViewDtoBillingPeriodEnum get billingPeriod;
  // enum billingPeriodEnum {  term,  month,  };

  /// Whole count as text
  @BuiltValueField(wireName: r'active_students')
  String get activeStudents;

  @BuiltValueField(wireName: r'price_list_version_id')
  String get priceListVersionId;

  @BuiltValueField(wireName: r'region_map_version_id')
  String get regionMapVersionId;

  @BuiltValueField(wireName: r'trial_terms_version_id')
  String get trialTermsVersionId;

  SchoolOfferViewDto._();

  factory SchoolOfferViewDto([void updates(SchoolOfferViewDtoBuilder b)]) =
      _$SchoolOfferViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolOfferViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolOfferViewDto> get serializer =>
      _$SchoolOfferViewDtoSerializer();
}

class _$SchoolOfferViewDtoSerializer
    implements PrimitiveSerializer<SchoolOfferViewDto> {
  @override
  final Iterable<Type> types = const [SchoolOfferViewDto, _$SchoolOfferViewDto];

  @override
  final String wireName = r'SchoolOfferViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolOfferViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offer_id';
    yield serializers.serialize(
      object.offerId,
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
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(SchoolOfferViewDtoStateEnum),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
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
    yield r'amount_minor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(String),
    );
    yield r'billing_period';
    yield serializers.serialize(
      object.billingPeriod,
      specifiedType: const FullType(SchoolOfferViewDtoBillingPeriodEnum),
    );
    yield r'active_students';
    yield serializers.serialize(
      object.activeStudents,
      specifiedType: const FullType(String),
    );
    yield r'price_list_version_id';
    yield serializers.serialize(
      object.priceListVersionId,
      specifiedType: const FullType(String),
    );
    yield r'region_map_version_id';
    yield serializers.serialize(
      object.regionMapVersionId,
      specifiedType: const FullType(String),
    );
    yield r'trial_terms_version_id';
    yield serializers.serialize(
      object.trialTermsVersionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolOfferViewDto object, {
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
    required SchoolOfferViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offer_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.offerId = valueDes;
          break;
        case r'offer_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.offerKey = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SchoolOfferViewDtoStateEnum),
          ) as SchoolOfferViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'school_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'country_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.countryCode = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'price_amount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.priceAmount = valueDes;
          break;
        case r'amount_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.amountMinor = valueDes;
          break;
        case r'billing_period':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SchoolOfferViewDtoBillingPeriodEnum),
          ) as SchoolOfferViewDtoBillingPeriodEnum;
          result.billingPeriod = valueDes;
          break;
        case r'active_students':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.activeStudents = valueDes;
          break;
        case r'price_list_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.priceListVersionId = valueDes;
          break;
        case r'region_map_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.regionMapVersionId = valueDes;
          break;
        case r'trial_terms_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.trialTermsVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolOfferViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolOfferViewDtoBuilder();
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

class SchoolOfferViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const SchoolOfferViewDtoStateEnum draft =
      _$schoolOfferViewDtoStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'approved')
  static const SchoolOfferViewDtoStateEnum approved =
      _$schoolOfferViewDtoStateEnum_approved;
  @BuiltValueEnumConst(wireName: r'retired')
  static const SchoolOfferViewDtoStateEnum retired =
      _$schoolOfferViewDtoStateEnum_retired;

  static Serializer<SchoolOfferViewDtoStateEnum> get serializer =>
      _$schoolOfferViewDtoStateEnumSerializer;

  const SchoolOfferViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<SchoolOfferViewDtoStateEnum> get values =>
      _$schoolOfferViewDtoStateEnumValues;
  static SchoolOfferViewDtoStateEnum valueOf(String name) =>
      _$schoolOfferViewDtoStateEnumValueOf(name);
}

class SchoolOfferViewDtoBillingPeriodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'term')
  static const SchoolOfferViewDtoBillingPeriodEnum term =
      _$schoolOfferViewDtoBillingPeriodEnum_term;
  @BuiltValueEnumConst(wireName: r'month')
  static const SchoolOfferViewDtoBillingPeriodEnum month =
      _$schoolOfferViewDtoBillingPeriodEnum_month;

  static Serializer<SchoolOfferViewDtoBillingPeriodEnum> get serializer =>
      _$schoolOfferViewDtoBillingPeriodEnumSerializer;

  const SchoolOfferViewDtoBillingPeriodEnum._(String name) : super(name);

  static BuiltSet<SchoolOfferViewDtoBillingPeriodEnum> get values =>
      _$schoolOfferViewDtoBillingPeriodEnumValues;
  static SchoolOfferViewDtoBillingPeriodEnum valueOf(String name) =>
      _$schoolOfferViewDtoBillingPeriodEnumValueOf(name);
}
