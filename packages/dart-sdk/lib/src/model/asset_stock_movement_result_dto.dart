//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_stock_movement_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_movement_result_dto.g.dart';

/// AssetStockMovementResultDto
///
/// Properties:
/// * [movement]
/// * [replayed] - True when an earlier intent_id was replayed
@BuiltValue()
abstract class AssetStockMovementResultDto
    implements
        Built<AssetStockMovementResultDto, AssetStockMovementResultDtoBuilder> {
  @BuiltValueField(wireName: r'movement')
  AssetStockMovementRowDto get movement;

  /// True when an earlier intent_id was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetStockMovementResultDto._();

  factory AssetStockMovementResultDto([
    void updates(AssetStockMovementResultDtoBuilder b),
  ]) = _$AssetStockMovementResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockMovementResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockMovementResultDto> get serializer =>
      _$AssetStockMovementResultDtoSerializer();
}

class _$AssetStockMovementResultDtoSerializer
    implements PrimitiveSerializer<AssetStockMovementResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockMovementResultDto,
    _$AssetStockMovementResultDto,
  ];

  @override
  final String wireName = r'AssetStockMovementResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockMovementResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'movement';
    yield serializers.serialize(
      object.movement,
      specifiedType: const FullType(AssetStockMovementRowDto),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockMovementResultDto object, {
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
    required AssetStockMovementResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'movement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetStockMovementRowDto),
                  )
                  as AssetStockMovementRowDto;
          result.movement.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockMovementResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockMovementResultDtoBuilder();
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
