//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_currency_partition_dto.g.dart';

/// AssetJourneyCurrencyPartitionDto
///
/// Properties:
/// * [currency]
/// * [assetCount]
/// * [recordedCost] - Exact decimal, 4 places
@BuiltValue()
abstract class AssetJourneyCurrencyPartitionDto
    implements
        Built<
          AssetJourneyCurrencyPartitionDto,
          AssetJourneyCurrencyPartitionDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'assetCount')
  int get assetCount;

  /// Exact decimal, 4 places
  @BuiltValueField(wireName: r'recordedCost')
  String get recordedCost;

  AssetJourneyCurrencyPartitionDto._();

  factory AssetJourneyCurrencyPartitionDto([
    void updates(AssetJourneyCurrencyPartitionDtoBuilder b),
  ]) = _$AssetJourneyCurrencyPartitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyCurrencyPartitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyCurrencyPartitionDto> get serializer =>
      _$AssetJourneyCurrencyPartitionDtoSerializer();
}

class _$AssetJourneyCurrencyPartitionDtoSerializer
    implements PrimitiveSerializer<AssetJourneyCurrencyPartitionDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyCurrencyPartitionDto,
    _$AssetJourneyCurrencyPartitionDto,
  ];

  @override
  final String wireName = r'AssetJourneyCurrencyPartitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyCurrencyPartitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'assetCount';
    yield serializers.serialize(
      object.assetCount,
      specifiedType: const FullType(int),
    );
    yield r'recordedCost';
    yield serializers.serialize(
      object.recordedCost,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyCurrencyPartitionDto object, {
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
    required AssetJourneyCurrencyPartitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'assetCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.assetCount = valueDes;
          break;
        case r'recordedCost':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedCost = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyCurrencyPartitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyCurrencyPartitionDtoBuilder();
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
