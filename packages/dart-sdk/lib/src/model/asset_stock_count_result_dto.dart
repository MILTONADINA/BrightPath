//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_stock_count_variance_row_dto.dart';
import 'package:brightpath_api/src/model/asset_stock_count_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_count_result_dto.g.dart';

/// AssetStockCountResultDto
///
/// Properties:
/// * [count]
/// * [variance] - Null when the count matches the ledger
/// * [replayed] - True when an earlier intent_id was replayed
@BuiltValue()
abstract class AssetStockCountResultDto
    implements
        Built<AssetStockCountResultDto, AssetStockCountResultDtoBuilder> {
  @BuiltValueField(wireName: r'count')
  AssetStockCountRowDto get count;

  /// Null when the count matches the ledger
  @BuiltValueField(wireName: r'variance')
  AssetStockCountVarianceRowDto? get variance;

  /// True when an earlier intent_id was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetStockCountResultDto._();

  factory AssetStockCountResultDto([
    void updates(AssetStockCountResultDtoBuilder b),
  ]) = _$AssetStockCountResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockCountResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockCountResultDto> get serializer =>
      _$AssetStockCountResultDtoSerializer();
}

class _$AssetStockCountResultDtoSerializer
    implements PrimitiveSerializer<AssetStockCountResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockCountResultDto,
    _$AssetStockCountResultDto,
  ];

  @override
  final String wireName = r'AssetStockCountResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockCountResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(AssetStockCountRowDto),
    );
    yield r'variance';
    yield object.variance == null
        ? null
        : serializers.serialize(
            object.variance,
            specifiedType: const FullType.nullable(
              AssetStockCountVarianceRowDto,
            ),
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
    AssetStockCountResultDto object, {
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
    required AssetStockCountResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetStockCountRowDto),
                  )
                  as AssetStockCountRowDto;
          result.count.replace(valueDes);
          break;
        case r'variance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AssetStockCountVarianceRowDto,
                    ),
                  )
                  as AssetStockCountVarianceRowDto?;
          if (valueDes == null) continue;
          result.variance.replace(valueDes);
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
  AssetStockCountResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockCountResultDtoBuilder();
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
