//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_movement_dto.g.dart';

/// AssetStockModelMovementDto
///
/// Properties:
/// * [id]
/// * [movementType]
/// * [bucket]
/// * [quantity] - Signed exact decimal
/// * [unit]
/// * [lot]
/// * [serial]
/// * [expiry]
/// * [sourceRef]
/// * [destinationRef]
/// * [approvedBy]
/// * [reason]
/// * [occurredAt]
@BuiltValue()
abstract class AssetStockModelMovementDto
    implements
        Built<AssetStockModelMovementDto, AssetStockModelMovementDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'movement_type')
  String get movementType;

  @BuiltValueField(wireName: r'bucket')
  String get bucket;

  /// Signed exact decimal
  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'lot')
  String? get lot;

  @BuiltValueField(wireName: r'serial')
  String? get serial;

  @BuiltValueField(wireName: r'expiry')
  String? get expiry;

  @BuiltValueField(wireName: r'source_ref')
  String? get sourceRef;

  @BuiltValueField(wireName: r'destination_ref')
  String? get destinationRef;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'occurred_at')
  String get occurredAt;

  AssetStockModelMovementDto._();

  factory AssetStockModelMovementDto([
    void updates(AssetStockModelMovementDtoBuilder b),
  ]) = _$AssetStockModelMovementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelMovementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelMovementDto> get serializer =>
      _$AssetStockModelMovementDtoSerializer();
}

class _$AssetStockModelMovementDtoSerializer
    implements PrimitiveSerializer<AssetStockModelMovementDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelMovementDto,
    _$AssetStockModelMovementDto,
  ];

  @override
  final String wireName = r'AssetStockModelMovementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelMovementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'movement_type';
    yield serializers.serialize(
      object.movementType,
      specifiedType: const FullType(String),
    );
    yield r'bucket';
    yield serializers.serialize(
      object.bucket,
      specifiedType: const FullType(String),
    );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    yield r'lot';
    yield object.lot == null
        ? null
        : serializers.serialize(
            object.lot,
            specifiedType: const FullType.nullable(String),
          );
    yield r'serial';
    yield object.serial == null
        ? null
        : serializers.serialize(
            object.serial,
            specifiedType: const FullType.nullable(String),
          );
    yield r'expiry';
    yield object.expiry == null
        ? null
        : serializers.serialize(
            object.expiry,
            specifiedType: const FullType.nullable(String),
          );
    yield r'source_ref';
    yield object.sourceRef == null
        ? null
        : serializers.serialize(
            object.sourceRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'destination_ref';
    yield object.destinationRef == null
        ? null
        : serializers.serialize(
            object.destinationRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelMovementDto object, {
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
    required AssetStockModelMovementDtoBuilder result,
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
        case r'movement_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.movementType = valueDes;
          break;
        case r'bucket':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bucket = valueDes;
          break;
        case r'quantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quantity = valueDes;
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
        case r'lot':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.lot = valueDes;
          break;
        case r'serial':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.serial = valueDes;
          break;
        case r'expiry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.expiry = valueDes;
          break;
        case r'source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sourceRef = valueDes;
          break;
        case r'destination_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.destinationRef = valueDes;
          break;
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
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
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.occurredAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelMovementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelMovementDtoBuilder();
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
