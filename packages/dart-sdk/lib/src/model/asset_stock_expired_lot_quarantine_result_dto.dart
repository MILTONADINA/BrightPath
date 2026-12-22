//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_stock_movement_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_expired_lot_quarantine_result_dto.g.dart';

/// AssetStockExpiredLotQuarantineResultDto
///
/// Properties:
/// * [out_] - The ON_HAND TRANSFER_OUT leg
/// * [in_] - The QUARANTINED TRANSFER_IN leg
/// * [quantity] - Exact decimal moved, serialised as a JSON string
/// * [replayed] - True when an earlier intent_id was replayed
@BuiltValue()
abstract class AssetStockExpiredLotQuarantineResultDto
    implements
        Built<AssetStockExpiredLotQuarantineResultDto,
            AssetStockExpiredLotQuarantineResultDtoBuilder> {
  /// The ON_HAND TRANSFER_OUT leg
  @BuiltValueField(wireName: r'out')
  AssetStockMovementRowDto get out_;

  /// The QUARANTINED TRANSFER_IN leg
  @BuiltValueField(wireName: r'in')
  AssetStockMovementRowDto? get in_;

  /// Exact decimal moved, serialised as a JSON string
  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  /// True when an earlier intent_id was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetStockExpiredLotQuarantineResultDto._();

  factory AssetStockExpiredLotQuarantineResultDto(
          [void updates(AssetStockExpiredLotQuarantineResultDtoBuilder b)]) =
      _$AssetStockExpiredLotQuarantineResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockExpiredLotQuarantineResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockExpiredLotQuarantineResultDto> get serializer =>
      _$AssetStockExpiredLotQuarantineResultDtoSerializer();
}

class _$AssetStockExpiredLotQuarantineResultDtoSerializer
    implements PrimitiveSerializer<AssetStockExpiredLotQuarantineResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockExpiredLotQuarantineResultDto,
    _$AssetStockExpiredLotQuarantineResultDto
  ];

  @override
  final String wireName = r'AssetStockExpiredLotQuarantineResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockExpiredLotQuarantineResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'out';
    yield serializers.serialize(
      object.out_,
      specifiedType: const FullType(AssetStockMovementRowDto),
    );
    yield r'in';
    yield object.in_ == null
        ? null
        : serializers.serialize(
            object.in_,
            specifiedType: const FullType.nullable(AssetStockMovementRowDto),
          );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(String),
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
    AssetStockExpiredLotQuarantineResultDto object, {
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
    required AssetStockExpiredLotQuarantineResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'out':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssetStockMovementRowDto),
          ) as AssetStockMovementRowDto;
          result.out_.replace(valueDes);
          break;
        case r'in':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(AssetStockMovementRowDto),
          ) as AssetStockMovementRowDto?;
          if (valueDes == null) continue;
          result.in_.replace(valueDes);
          break;
        case r'quantity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.quantity = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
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
  AssetStockExpiredLotQuarantineResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockExpiredLotQuarantineResultDtoBuilder();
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
