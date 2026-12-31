//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/price_list_regions_dto.dart';
import 'package:brightpath_api/src/model/price_list_trial_terms_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'price_list_draft_dto.g.dart';

/// PriceListDraftDto
///
/// Properties:
/// * [kind]
/// * [effectiveAt]
/// * [intentId] - Idempotency key; applied once
/// * [prices]
/// * [countries] - Country code to KENYA, AFRICA or WORLD
/// * [terms]
@BuiltValue()
abstract class PriceListDraftDto
    implements Built<PriceListDraftDto, PriceListDraftDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  PriceListDraftDtoKindEnum get kind;
  // enum kindEnum {  price_list,  region_map,  trial_terms,  };

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  /// Idempotency key; applied once
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'prices')
  PriceListRegionsDto? get prices;

  /// Country code to KENYA, AFRICA or WORLD
  @BuiltValueField(wireName: r'countries')
  JsonObject? get countries;

  @BuiltValueField(wireName: r'terms')
  PriceListTrialTermsDto? get terms;

  PriceListDraftDto._();

  factory PriceListDraftDto([void updates(PriceListDraftDtoBuilder b)]) =
      _$PriceListDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PriceListDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PriceListDraftDto> get serializer =>
      _$PriceListDraftDtoSerializer();
}

class _$PriceListDraftDtoSerializer
    implements PrimitiveSerializer<PriceListDraftDto> {
  @override
  final Iterable<Type> types = const [PriceListDraftDto, _$PriceListDraftDto];

  @override
  final String wireName = r'PriceListDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PriceListDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(PriceListDraftDtoKindEnum),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.prices != null) {
      yield r'prices';
      yield serializers.serialize(
        object.prices,
        specifiedType: const FullType(PriceListRegionsDto),
      );
    }
    if (object.countries != null) {
      yield r'countries';
      yield serializers.serialize(
        object.countries,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.terms != null) {
      yield r'terms';
      yield serializers.serialize(
        object.terms,
        specifiedType: const FullType(PriceListTrialTermsDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PriceListDraftDto object, {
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
    required PriceListDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PriceListDraftDtoKindEnum),
          ) as PriceListDraftDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'effective_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'prices':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PriceListRegionsDto),
          ) as PriceListRegionsDto;
          result.prices.replace(valueDes);
          break;
        case r'countries':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(JsonObject),
          ) as JsonObject;
          result.countries = valueDes;
          break;
        case r'terms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PriceListTrialTermsDto),
          ) as PriceListTrialTermsDto;
          result.terms.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PriceListDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PriceListDraftDtoBuilder();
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

class PriceListDraftDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'price_list')
  static const PriceListDraftDtoKindEnum priceList =
      _$priceListDraftDtoKindEnum_priceList;
  @BuiltValueEnumConst(wireName: r'region_map')
  static const PriceListDraftDtoKindEnum regionMap =
      _$priceListDraftDtoKindEnum_regionMap;
  @BuiltValueEnumConst(wireName: r'trial_terms')
  static const PriceListDraftDtoKindEnum trialTerms =
      _$priceListDraftDtoKindEnum_trialTerms;

  static Serializer<PriceListDraftDtoKindEnum> get serializer =>
      _$priceListDraftDtoKindEnumSerializer;

  const PriceListDraftDtoKindEnum._(String name) : super(name);

  static BuiltSet<PriceListDraftDtoKindEnum> get values =>
      _$priceListDraftDtoKindEnumValues;
  static PriceListDraftDtoKindEnum valueOf(String name) =>
      _$priceListDraftDtoKindEnumValueOf(name);
}
