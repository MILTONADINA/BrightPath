//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_inventory_item_dto.g.dart';

/// CreateInventoryItemDto
///
/// Properties:
/// * [organizationId] - School (organization) the item belongs to. Required unless the caller or tenant has exactly one school.
/// * [itemName] - Item name
/// * [itemCode] - Item code
/// * [category] - Category
/// * [quantity] - Quantity on hand
/// * [unit] - Unit of measure
/// * [unitPrice] - Exact decimal unit price
/// * [reorderLevel] - Reorder level
/// * [location] - Storage location
/// * [supplier] - Supplier
@BuiltValue()
abstract class CreateInventoryItemDto
    implements Built<CreateInventoryItemDto, CreateInventoryItemDtoBuilder> {
  /// School (organization) the item belongs to. Required unless the caller or tenant has exactly one school.
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Item name
  @BuiltValueField(wireName: r'item_name')
  String get itemName;

  /// Item code
  @BuiltValueField(wireName: r'item_code')
  String? get itemCode;

  /// Category
  @BuiltValueField(wireName: r'category')
  String? get category;

  /// Quantity on hand
  @BuiltValueField(wireName: r'quantity')
  num? get quantity;

  /// Unit of measure
  @BuiltValueField(wireName: r'unit')
  String? get unit;

  /// Exact decimal unit price
  @BuiltValueField(wireName: r'unit_price')
  String? get unitPrice;

  /// Reorder level
  @BuiltValueField(wireName: r'reorder_level')
  num? get reorderLevel;

  /// Storage location
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Supplier
  @BuiltValueField(wireName: r'supplier')
  String? get supplier;

  CreateInventoryItemDto._();

  factory CreateInventoryItemDto([
    void updates(CreateInventoryItemDtoBuilder b),
  ]) = _$CreateInventoryItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateInventoryItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateInventoryItemDto> get serializer =>
      _$CreateInventoryItemDtoSerializer();
}

class _$CreateInventoryItemDtoSerializer
    implements PrimitiveSerializer<CreateInventoryItemDto> {
  @override
  final Iterable<Type> types = const [
    CreateInventoryItemDto,
    _$CreateInventoryItemDto,
  ];

  @override
  final String wireName = r'CreateInventoryItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateInventoryItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'item_name';
    yield serializers.serialize(
      object.itemName,
      specifiedType: const FullType(String),
    );
    if (object.itemCode != null) {
      yield r'item_code';
      yield serializers.serialize(
        object.itemCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
    if (object.quantity != null) {
      yield r'quantity';
      yield serializers.serialize(
        object.quantity,
        specifiedType: const FullType(num),
      );
    }
    if (object.unit != null) {
      yield r'unit';
      yield serializers.serialize(
        object.unit,
        specifiedType: const FullType(String),
      );
    }
    if (object.unitPrice != null) {
      yield r'unit_price';
      yield serializers.serialize(
        object.unitPrice,
        specifiedType: const FullType(String),
      );
    }
    if (object.reorderLevel != null) {
      yield r'reorder_level';
      yield serializers.serialize(
        object.reorderLevel,
        specifiedType: const FullType(num),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.supplier != null) {
      yield r'supplier';
      yield serializers.serialize(
        object.supplier,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateInventoryItemDto object, {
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
    required CreateInventoryItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'item_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemName = valueDes;
          break;
        case r'item_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemCode = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'quantity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.quantity = valueDes;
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
        case r'unit_price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitPrice = valueDes;
          break;
        case r'reorder_level':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.reorderLevel = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'supplier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supplier = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateInventoryItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateInventoryItemDtoBuilder();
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
