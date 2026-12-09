//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_stock_correction_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_correction_result_dto.g.dart';

/// AssetStockCorrectionResultDto
///
/// Properties:
/// * [correction]
/// * [replayed] - True when an earlier intent_id was replayed
@BuiltValue()
abstract class AssetStockCorrectionResultDto
    implements
        Built<
          AssetStockCorrectionResultDto,
          AssetStockCorrectionResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'correction')
  AssetStockCorrectionRowDto get correction;

  /// True when an earlier intent_id was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetStockCorrectionResultDto._();

  factory AssetStockCorrectionResultDto([
    void updates(AssetStockCorrectionResultDtoBuilder b),
  ]) = _$AssetStockCorrectionResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockCorrectionResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockCorrectionResultDto> get serializer =>
      _$AssetStockCorrectionResultDtoSerializer();
}

class _$AssetStockCorrectionResultDtoSerializer
    implements PrimitiveSerializer<AssetStockCorrectionResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockCorrectionResultDto,
    _$AssetStockCorrectionResultDto,
  ];

  @override
  final String wireName = r'AssetStockCorrectionResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockCorrectionResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'correction';
    yield serializers.serialize(
      object.correction,
      specifiedType: const FullType(AssetStockCorrectionRowDto),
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
    AssetStockCorrectionResultDto object, {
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
    required AssetStockCorrectionResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'correction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetStockCorrectionRowDto),
                  )
                  as AssetStockCorrectionRowDto;
          result.correction.replace(valueDes);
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
  AssetStockCorrectionResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockCorrectionResultDtoBuilder();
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
