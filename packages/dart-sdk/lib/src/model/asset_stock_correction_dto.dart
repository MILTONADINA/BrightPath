//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_correction_dto.g.dart';

/// AssetStockCorrectionDto
///
/// Properties:
/// * [intentId] - Stable operation id
/// * [reason]
@BuiltValue()
abstract class AssetStockCorrectionDto
    implements Built<AssetStockCorrectionDto, AssetStockCorrectionDtoBuilder> {
  /// Stable operation id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  AssetStockCorrectionDto._();

  factory AssetStockCorrectionDto([
    void updates(AssetStockCorrectionDtoBuilder b),
  ]) = _$AssetStockCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockCorrectionDto> get serializer =>
      _$AssetStockCorrectionDtoSerializer();
}

class _$AssetStockCorrectionDtoSerializer
    implements PrimitiveSerializer<AssetStockCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockCorrectionDto,
    _$AssetStockCorrectionDto,
  ];

  @override
  final String wireName = r'AssetStockCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockCorrectionDto object, {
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
    required AssetStockCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockCorrectionDtoBuilder();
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
