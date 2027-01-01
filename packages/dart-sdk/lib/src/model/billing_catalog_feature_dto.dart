//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'billing_catalog_feature_dto.g.dart';

/// BillingCatalogFeatureDto
///
/// Properties:
/// * [key]
/// * [name]
/// * [priceMinor] - Integer minor units
/// * [currency]
@BuiltValue()
abstract class BillingCatalogFeatureDto
    implements
        Built<BillingCatalogFeatureDto, BillingCatalogFeatureDtoBuilder> {
  @BuiltValueField(wireName: r'key')
  String get key;

  @BuiltValueField(wireName: r'name')
  String get name;

  /// Integer minor units
  @BuiltValueField(wireName: r'price_minor')
  String get priceMinor;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  BillingCatalogFeatureDto._();

  factory BillingCatalogFeatureDto(
          [void updates(BillingCatalogFeatureDtoBuilder b)]) =
      _$BillingCatalogFeatureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BillingCatalogFeatureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BillingCatalogFeatureDto> get serializer =>
      _$BillingCatalogFeatureDtoSerializer();
}

class _$BillingCatalogFeatureDtoSerializer
    implements PrimitiveSerializer<BillingCatalogFeatureDto> {
  @override
  final Iterable<Type> types = const [
    BillingCatalogFeatureDto,
    _$BillingCatalogFeatureDto
  ];

  @override
  final String wireName = r'BillingCatalogFeatureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BillingCatalogFeatureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'price_minor';
    yield serializers.serialize(
      object.priceMinor,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BillingCatalogFeatureDto object, {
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
    required BillingCatalogFeatureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.key = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'price_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.priceMinor = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BillingCatalogFeatureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BillingCatalogFeatureDtoBuilder();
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
