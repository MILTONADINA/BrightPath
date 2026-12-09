//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_count_variance_row_dto.g.dart';

/// AssetStockCountVarianceRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [itemId]
/// * [countId]
/// * [varianceQuantity] - Signed Decimal(18,6) serialised as a JSON string
/// * [unit]
/// * [openedBy]
/// * [createdAt]
@BuiltValue()
abstract class AssetStockCountVarianceRowDto
    implements
        Built<
          AssetStockCountVarianceRowDto,
          AssetStockCountVarianceRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  @BuiltValueField(wireName: r'count_id')
  String get countId;

  /// Signed Decimal(18,6) serialised as a JSON string
  @BuiltValueField(wireName: r'variance_quantity')
  String get varianceQuantity;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'opened_by')
  String get openedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetStockCountVarianceRowDto._();

  factory AssetStockCountVarianceRowDto([
    void updates(AssetStockCountVarianceRowDtoBuilder b),
  ]) = _$AssetStockCountVarianceRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockCountVarianceRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockCountVarianceRowDto> get serializer =>
      _$AssetStockCountVarianceRowDtoSerializer();
}

class _$AssetStockCountVarianceRowDtoSerializer
    implements PrimitiveSerializer<AssetStockCountVarianceRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockCountVarianceRowDto,
    _$AssetStockCountVarianceRowDto,
  ];

  @override
  final String wireName = r'AssetStockCountVarianceRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockCountVarianceRowDto object, {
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
    yield r'count_id';
    yield serializers.serialize(
      object.countId,
      specifiedType: const FullType(String),
    );
    yield r'variance_quantity';
    yield serializers.serialize(
      object.varianceQuantity,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    yield r'opened_by';
    yield serializers.serialize(
      object.openedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockCountVarianceRowDto object, {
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
    required AssetStockCountVarianceRowDtoBuilder result,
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
        case r'count_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countId = valueDes;
          break;
        case r'variance_quantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.varianceQuantity = valueDes;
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
        case r'opened_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.openedBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockCountVarianceRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockCountVarianceRowDtoBuilder();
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
