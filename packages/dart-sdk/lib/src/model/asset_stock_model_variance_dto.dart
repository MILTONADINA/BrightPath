//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_variance_dto.g.dart';

/// AssetStockModelVarianceDto
///
/// Properties:
/// * [id]
/// * [countId]
/// * [varianceQuantity]
/// * [unit]
/// * [corrected]
/// * [createdAt]
@BuiltValue()
abstract class AssetStockModelVarianceDto
    implements
        Built<AssetStockModelVarianceDto, AssetStockModelVarianceDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'count_id')
  String get countId;

  @BuiltValueField(wireName: r'variance_quantity')
  String get varianceQuantity;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'corrected')
  bool get corrected;

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  AssetStockModelVarianceDto._();

  factory AssetStockModelVarianceDto([
    void updates(AssetStockModelVarianceDtoBuilder b),
  ]) = _$AssetStockModelVarianceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelVarianceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelVarianceDto> get serializer =>
      _$AssetStockModelVarianceDtoSerializer();
}

class _$AssetStockModelVarianceDtoSerializer
    implements PrimitiveSerializer<AssetStockModelVarianceDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelVarianceDto,
    _$AssetStockModelVarianceDto,
  ];

  @override
  final String wireName = r'AssetStockModelVarianceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelVarianceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield r'corrected';
    yield serializers.serialize(
      object.corrected,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelVarianceDto object, {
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
    required AssetStockModelVarianceDtoBuilder result,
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
        case r'corrected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.corrected = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  AssetStockModelVarianceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelVarianceDtoBuilder();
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
