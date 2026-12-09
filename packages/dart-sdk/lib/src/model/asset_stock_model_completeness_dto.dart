//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_completeness_dto.g.dart';

/// AssetStockModelCompletenessDto
///
/// Properties:
/// * [returned]
/// * [total]
@BuiltValue()
abstract class AssetStockModelCompletenessDto
    implements
        Built<
          AssetStockModelCompletenessDto,
          AssetStockModelCompletenessDtoBuilder
        > {
  @BuiltValueField(wireName: r'returned')
  num get returned;

  @BuiltValueField(wireName: r'total')
  num get total;

  AssetStockModelCompletenessDto._();

  factory AssetStockModelCompletenessDto([
    void updates(AssetStockModelCompletenessDtoBuilder b),
  ]) = _$AssetStockModelCompletenessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelCompletenessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelCompletenessDto> get serializer =>
      _$AssetStockModelCompletenessDtoSerializer();
}

class _$AssetStockModelCompletenessDtoSerializer
    implements PrimitiveSerializer<AssetStockModelCompletenessDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelCompletenessDto,
    _$AssetStockModelCompletenessDto,
  ];

  @override
  final String wireName = r'AssetStockModelCompletenessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelCompletenessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'returned';
    yield serializers.serialize(
      object.returned,
      specifiedType: const FullType(num),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelCompletenessDto object, {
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
    required AssetStockModelCompletenessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'returned':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.returned = valueDes;
          break;
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.total = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelCompletenessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelCompletenessDtoBuilder();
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
