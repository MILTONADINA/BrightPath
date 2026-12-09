//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_count_row_dto.g.dart';

/// AssetStockCountRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [itemId]
/// * [intentId]
/// * [intentDigest]
/// * [countedQuantity] - Decimal(18,6) serialised as a JSON string
/// * [expectedOnHand] - Decimal(18,6) serialised as a JSON string
/// * [unit]
/// * [countedBy]
/// * [countedAt]
@BuiltValue()
abstract class AssetStockCountRowDto
    implements Built<AssetStockCountRowDto, AssetStockCountRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'intent_digest')
  String get intentDigest;

  /// Decimal(18,6) serialised as a JSON string
  @BuiltValueField(wireName: r'counted_quantity')
  String get countedQuantity;

  /// Decimal(18,6) serialised as a JSON string
  @BuiltValueField(wireName: r'expected_on_hand')
  String get expectedOnHand;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'counted_by')
  String get countedBy;

  @BuiltValueField(wireName: r'counted_at')
  DateTime get countedAt;

  AssetStockCountRowDto._();

  factory AssetStockCountRowDto([
    void updates(AssetStockCountRowDtoBuilder b),
  ]) = _$AssetStockCountRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockCountRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockCountRowDto> get serializer =>
      _$AssetStockCountRowDtoSerializer();
}

class _$AssetStockCountRowDtoSerializer
    implements PrimitiveSerializer<AssetStockCountRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockCountRowDto,
    _$AssetStockCountRowDto,
  ];

  @override
  final String wireName = r'AssetStockCountRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockCountRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'item_id';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'intent_digest';
    yield serializers.serialize(
      object.intentDigest,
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
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockCountRowDto object, {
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
    required AssetStockCountRowDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'item_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'intent_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentDigest = valueDes;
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
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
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
  AssetStockCountRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockCountRowDtoBuilder();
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
