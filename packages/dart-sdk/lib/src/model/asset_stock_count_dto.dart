//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_count_dto.g.dart';

/// AssetStockCountDto
///
/// Properties:
/// * [intentId] - Stable operation id
/// * [itemId]
/// * [countedQuantity] - Counted quantity, exact decimal
/// * [unit] - The item's exact unit
@BuiltValue()
abstract class AssetStockCountDto
    implements Built<AssetStockCountDto, AssetStockCountDtoBuilder> {
  /// Stable operation id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'itemId')
  String get itemId;

  /// Counted quantity, exact decimal
  @BuiltValueField(wireName: r'countedQuantity')
  String get countedQuantity;

  /// The item's exact unit
  @BuiltValueField(wireName: r'unit')
  String get unit;

  AssetStockCountDto._();

  factory AssetStockCountDto([void updates(AssetStockCountDtoBuilder b)]) =
      _$AssetStockCountDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockCountDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockCountDto> get serializer =>
      _$AssetStockCountDtoSerializer();
}

class _$AssetStockCountDtoSerializer
    implements PrimitiveSerializer<AssetStockCountDto> {
  @override
  final Iterable<Type> types = const [AssetStockCountDto, _$AssetStockCountDto];

  @override
  final String wireName = r'AssetStockCountDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockCountDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'itemId';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'countedQuantity';
    yield serializers.serialize(
      object.countedQuantity,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockCountDto object, {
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
    required AssetStockCountDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'itemId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemId = valueDes;
          break;
        case r'countedQuantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countedQuantity = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockCountDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockCountDtoBuilder();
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
