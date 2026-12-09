//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_purchase_cost_dto.g.dart';

/// AssetJourneyPurchaseCostDto
///
/// Properties:
/// * [amount] - Exact decimal, 4 places
/// * [currency]
@BuiltValue()
abstract class AssetJourneyPurchaseCostDto
    implements
        Built<AssetJourneyPurchaseCostDto, AssetJourneyPurchaseCostDtoBuilder> {
  /// Exact decimal, 4 places
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  AssetJourneyPurchaseCostDto._();

  factory AssetJourneyPurchaseCostDto([
    void updates(AssetJourneyPurchaseCostDtoBuilder b),
  ]) = _$AssetJourneyPurchaseCostDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyPurchaseCostDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyPurchaseCostDto> get serializer =>
      _$AssetJourneyPurchaseCostDtoSerializer();
}

class _$AssetJourneyPurchaseCostDtoSerializer
    implements PrimitiveSerializer<AssetJourneyPurchaseCostDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyPurchaseCostDto,
    _$AssetJourneyPurchaseCostDto,
  ];

  @override
  final String wireName = r'AssetJourneyPurchaseCostDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyPurchaseCostDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'amount';
    yield serializers.serialize(
      object.amount,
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
    AssetJourneyPurchaseCostDto object, {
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
    required AssetJourneyPurchaseCostDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyPurchaseCostDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyPurchaseCostDtoBuilder();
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
