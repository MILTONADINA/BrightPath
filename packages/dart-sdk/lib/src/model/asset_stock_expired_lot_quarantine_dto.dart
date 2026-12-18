//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_expired_lot_quarantine_dto.g.dart';

/// AssetStockExpiredLotQuarantineDto
///
/// Properties:
/// * [intentId] - Stable operation id
/// * [itemId]
/// * [lot]
/// * [unit] - The item's exact unit
/// * [reason]
@BuiltValue()
abstract class AssetStockExpiredLotQuarantineDto
    implements
        Built<AssetStockExpiredLotQuarantineDto,
            AssetStockExpiredLotQuarantineDtoBuilder> {
  /// Stable operation id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'itemId')
  String get itemId;

  @BuiltValueField(wireName: r'lot')
  String get lot;

  /// The item's exact unit
  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  AssetStockExpiredLotQuarantineDto._();

  factory AssetStockExpiredLotQuarantineDto(
          [void updates(AssetStockExpiredLotQuarantineDtoBuilder b)]) =
      _$AssetStockExpiredLotQuarantineDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockExpiredLotQuarantineDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockExpiredLotQuarantineDto> get serializer =>
      _$AssetStockExpiredLotQuarantineDtoSerializer();
}

class _$AssetStockExpiredLotQuarantineDtoSerializer
    implements PrimitiveSerializer<AssetStockExpiredLotQuarantineDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockExpiredLotQuarantineDto,
    _$AssetStockExpiredLotQuarantineDto
  ];

  @override
  final String wireName = r'AssetStockExpiredLotQuarantineDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockExpiredLotQuarantineDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'itemId';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'lot';
    yield serializers.serialize(
      object.lot,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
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
    AssetStockExpiredLotQuarantineDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AssetStockExpiredLotQuarantineDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'itemId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.itemId = valueDes;
          break;
        case r'lot':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.lot = valueDes;
          break;
        case r'unit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.unit = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  AssetStockExpiredLotQuarantineDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockExpiredLotQuarantineDtoBuilder();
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
