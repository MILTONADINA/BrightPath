//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_count_dto.g.dart';

/// AssetStockModelCountDto
///
/// Properties:
/// * [id]
/// * [countedQuantity]
/// * [expectedOnHand]
/// * [unit]
/// * [countedBy]
/// * [countedAt]
@BuiltValue()
abstract class AssetStockModelCountDto
    implements Built<AssetStockModelCountDto, AssetStockModelCountDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'counted_quantity')
  String get countedQuantity;

  @BuiltValueField(wireName: r'expected_on_hand')
  String get expectedOnHand;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'counted_by')
  String get countedBy;

  @BuiltValueField(wireName: r'counted_at')
  String get countedAt;

  AssetStockModelCountDto._();

  factory AssetStockModelCountDto([
    void updates(AssetStockModelCountDtoBuilder b),
  ]) = _$AssetStockModelCountDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelCountDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelCountDto> get serializer =>
      _$AssetStockModelCountDtoSerializer();
}

class _$AssetStockModelCountDtoSerializer
    implements PrimitiveSerializer<AssetStockModelCountDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelCountDto,
    _$AssetStockModelCountDto,
  ];

  @override
  final String wireName = r'AssetStockModelCountDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelCountDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'counted_quantity';
    yield serializers.serialize(
      object.countedQuantity,
      specifiedType: const FullType(String),
    );
    yield r'expected_on_hand';
    yield serializers.serialize(
      object.expectedOnHand,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    yield r'counted_by';
    yield serializers.serialize(
      object.countedBy,
      specifiedType: const FullType(String),
    );
    yield r'counted_at';
    yield serializers.serialize(
      object.countedAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelCountDto object, {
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
    required AssetStockModelCountDtoBuilder result,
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
        case r'counted_quantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countedQuantity = valueDes;
          break;
        case r'expected_on_hand':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expectedOnHand = valueDes;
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
        case r'counted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countedBy = valueDes;
          break;
        case r'counted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelCountDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelCountDtoBuilder();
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
