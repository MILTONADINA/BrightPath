//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_stock_model_movement_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_movement_page_dto.g.dart';

/// AssetStockModelMovementPageDto
///
/// Properties:
/// * [itemId]
/// * [unit]
/// * [nextCursor]
/// * [items]
@BuiltValue()
abstract class AssetStockModelMovementPageDto
    implements
        Built<
          AssetStockModelMovementPageDto,
          AssetStockModelMovementPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'items')
  BuiltList<AssetStockModelMovementDto> get items;

  AssetStockModelMovementPageDto._();

  factory AssetStockModelMovementPageDto([
    void updates(AssetStockModelMovementPageDtoBuilder b),
  ]) = _$AssetStockModelMovementPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelMovementPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelMovementPageDto> get serializer =>
      _$AssetStockModelMovementPageDtoSerializer();
}

class _$AssetStockModelMovementPageDtoSerializer
    implements PrimitiveSerializer<AssetStockModelMovementPageDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelMovementPageDto,
    _$AssetStockModelMovementPageDto,
  ];

  @override
  final String wireName = r'AssetStockModelMovementPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelMovementPageDto object, {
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
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetStockModelMovementDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelMovementPageDto object, {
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
    required AssetStockModelMovementPageDtoBuilder result,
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
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetStockModelMovementDto),
                    ]),
                  )
                  as BuiltList<AssetStockModelMovementDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelMovementPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelMovementPageDtoBuilder();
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
