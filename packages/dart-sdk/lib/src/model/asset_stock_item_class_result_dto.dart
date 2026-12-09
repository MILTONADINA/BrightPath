//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_item_class_result_dto.g.dart';

/// AssetStockItemClassResultDto
///
/// Properties:
/// * [itemId]
/// * [assetClassCode]
@BuiltValue()
abstract class AssetStockItemClassResultDto
    implements
        Built<
          AssetStockItemClassResultDto,
          AssetStockItemClassResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  @BuiltValueField(wireName: r'asset_class_code')
  String get assetClassCode;

  AssetStockItemClassResultDto._();

  factory AssetStockItemClassResultDto([
    void updates(AssetStockItemClassResultDtoBuilder b),
  ]) = _$AssetStockItemClassResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockItemClassResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockItemClassResultDto> get serializer =>
      _$AssetStockItemClassResultDtoSerializer();
}

class _$AssetStockItemClassResultDtoSerializer
    implements PrimitiveSerializer<AssetStockItemClassResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockItemClassResultDto,
    _$AssetStockItemClassResultDto,
  ];

  @override
  final String wireName = r'AssetStockItemClassResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockItemClassResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'item_id';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'asset_class_code';
    yield serializers.serialize(
      object.assetClassCode,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockItemClassResultDto object, {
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
    required AssetStockItemClassResultDtoBuilder result,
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
        case r'asset_class_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetClassCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockItemClassResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockItemClassResultDtoBuilder();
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
