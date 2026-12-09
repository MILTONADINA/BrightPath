//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_balance_dto.g.dart';

/// AssetStockBalanceDto
///
/// Properties:
/// * [itemId]
/// * [unit]
/// * [onHand]
/// * [inTransit]
/// * [quarantined]
/// * [committed] - Sum of HELD reservations
/// * [available] - on_hand minus committed
@BuiltValue()
abstract class AssetStockBalanceDto
    implements Built<AssetStockBalanceDto, AssetStockBalanceDtoBuilder> {
  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'on_hand')
  String get onHand;

  @BuiltValueField(wireName: r'in_transit')
  String get inTransit;

  @BuiltValueField(wireName: r'quarantined')
  String get quarantined;

  /// Sum of HELD reservations
  @BuiltValueField(wireName: r'committed')
  String get committed;

  /// on_hand minus committed
  @BuiltValueField(wireName: r'available')
  String get available;

  AssetStockBalanceDto._();

  factory AssetStockBalanceDto([void updates(AssetStockBalanceDtoBuilder b)]) =
      _$AssetStockBalanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockBalanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockBalanceDto> get serializer =>
      _$AssetStockBalanceDtoSerializer();
}

class _$AssetStockBalanceDtoSerializer
    implements PrimitiveSerializer<AssetStockBalanceDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockBalanceDto,
    _$AssetStockBalanceDto,
  ];

  @override
  final String wireName = r'AssetStockBalanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockBalanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'item_id';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    yield r'on_hand';
    yield serializers.serialize(
      object.onHand,
      specifiedType: const FullType(String),
    );
    yield r'in_transit';
    yield serializers.serialize(
      object.inTransit,
      specifiedType: const FullType(String),
    );
    yield r'quarantined';
    yield serializers.serialize(
      object.quarantined,
      specifiedType: const FullType(String),
    );
    yield r'committed';
    yield serializers.serialize(
      object.committed,
      specifiedType: const FullType(String),
    );
    yield r'available';
    yield serializers.serialize(
      object.available,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockBalanceDto object, {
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
    required AssetStockBalanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'item_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemId = valueDes;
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
        case r'on_hand':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.onHand = valueDes;
          break;
        case r'in_transit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.inTransit = valueDes;
          break;
        case r'quarantined':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quarantined = valueDes;
          break;
        case r'committed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.committed = valueDes;
          break;
        case r'available':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.available = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockBalanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockBalanceDtoBuilder();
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
