//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_store_item_dto.g.dart';

/// UpdateStoreItemDto
///
/// Properties:
/// * [currentQuantity] - Refused: on-hand is a ledger projection (STOCK.PROJECTION.READ_ONLY)
/// * [currentStock] - Refused: on-hand is a ledger projection (STOCK.PROJECTION.READ_ONLY)
@BuiltValue()
abstract class UpdateStoreItemDto
    implements Built<UpdateStoreItemDto, UpdateStoreItemDtoBuilder> {
  /// Refused: on-hand is a ledger projection (STOCK.PROJECTION.READ_ONLY)
  @Deprecated('currentQuantity has been deprecated')
  @BuiltValueField(wireName: r'current_quantity')
  JsonObject? get currentQuantity;

  /// Refused: on-hand is a ledger projection (STOCK.PROJECTION.READ_ONLY)
  @Deprecated('currentStock has been deprecated')
  @BuiltValueField(wireName: r'current_stock')
  JsonObject? get currentStock;

  UpdateStoreItemDto._();

  factory UpdateStoreItemDto([void updates(UpdateStoreItemDtoBuilder b)]) =
      _$UpdateStoreItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateStoreItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateStoreItemDto> get serializer =>
      _$UpdateStoreItemDtoSerializer();
}

class _$UpdateStoreItemDtoSerializer
    implements PrimitiveSerializer<UpdateStoreItemDto> {
  @override
  final Iterable<Type> types = const [UpdateStoreItemDto, _$UpdateStoreItemDto];

  @override
  final String wireName = r'UpdateStoreItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateStoreItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.currentQuantity != null) {
      yield r'current_quantity';
      yield serializers.serialize(
        object.currentQuantity,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.currentStock != null) {
      yield r'current_stock';
      yield serializers.serialize(
        object.currentStock,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateStoreItemDto object, {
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
    required UpdateStoreItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'current_quantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.currentQuantity = valueDes;
          break;
        case r'current_stock':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.currentStock = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateStoreItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateStoreItemDtoBuilder();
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
