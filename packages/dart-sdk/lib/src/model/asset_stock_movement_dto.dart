//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_movement_dto.g.dart';

/// AssetStockMovementDto
///
/// Properties:
/// * [intentId] - Stable operation id
/// * [itemId]
/// * [type]
/// * [quantity] - Signed exact decimal string
/// * [unit] - The item's exact unit
/// * [bucket]
/// * [lot]
/// * [serial]
/// * [expiry]
/// * [source_]
/// * [destination]
/// * [reason]
@BuiltValue()
abstract class AssetStockMovementDto
    implements Built<AssetStockMovementDto, AssetStockMovementDtoBuilder> {
  /// Stable operation id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'itemId')
  String get itemId;

  @BuiltValueField(wireName: r'type')
  AssetStockMovementDtoTypeEnum get type;
  // enum typeEnum {  RECEIPT,  RETURN,  ISSUE,  TRANSFER_IN,  TRANSFER_OUT,  DISPOSAL,  };

  /// Signed exact decimal string
  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  /// The item's exact unit
  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'bucket')
  AssetStockMovementDtoBucketEnum? get bucket;
  // enum bucketEnum {  ON_HAND,  IN_TRANSIT,  QUARANTINED,  };

  @BuiltValueField(wireName: r'lot')
  String? get lot;

  @BuiltValueField(wireName: r'serial')
  String? get serial;

  @BuiltValueField(wireName: r'expiry')
  String? get expiry;

  @BuiltValueField(wireName: r'source')
  String? get source_;

  @BuiltValueField(wireName: r'destination')
  String? get destination;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  AssetStockMovementDto._();

  factory AssetStockMovementDto([
    void updates(AssetStockMovementDtoBuilder b),
  ]) = _$AssetStockMovementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockMovementDtoBuilder b) =>
      b..bucket = AssetStockMovementDtoBucketEnum.valueOf('ON_HAND');

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockMovementDto> get serializer =>
      _$AssetStockMovementDtoSerializer();
}

class _$AssetStockMovementDtoSerializer
    implements PrimitiveSerializer<AssetStockMovementDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockMovementDto,
    _$AssetStockMovementDto,
  ];

  @override
  final String wireName = r'AssetStockMovementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockMovementDto object, {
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
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(AssetStockMovementDtoTypeEnum),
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
    if (object.bucket != null) {
      yield r'bucket';
      yield serializers.serialize(
        object.bucket,
        specifiedType: const FullType(AssetStockMovementDtoBucketEnum),
      );
    }
    if (object.lot != null) {
      yield r'lot';
      yield serializers.serialize(
        object.lot,
        specifiedType: const FullType(String),
      );
    }
    if (object.serial != null) {
      yield r'serial';
      yield serializers.serialize(
        object.serial,
        specifiedType: const FullType(String),
      );
    }
    if (object.expiry != null) {
      yield r'expiry';
      yield serializers.serialize(
        object.expiry,
        specifiedType: const FullType(String),
      );
    }
    if (object.source_ != null) {
      yield r'source';
      yield serializers.serialize(
        object.source_,
        specifiedType: const FullType(String),
      );
    }
    if (object.destination != null) {
      yield r'destination';
      yield serializers.serialize(
        object.destination,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockMovementDto object, {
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
    required AssetStockMovementDtoBuilder result,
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
        case r'itemId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemId = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockMovementDtoTypeEnum,
                    ),
                  )
                  as AssetStockMovementDtoTypeEnum;
          result.type = valueDes;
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
        case r'bucket':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockMovementDtoBucketEnum,
                    ),
                  )
                  as AssetStockMovementDtoBucketEnum;
          result.bucket = valueDes;
          break;
        case r'lot':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lot = valueDes;
          break;
        case r'serial':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.serial = valueDes;
          break;
        case r'expiry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiry = valueDes;
          break;
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.source_ = valueDes;
          break;
        case r'destination':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destination = valueDes;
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
  AssetStockMovementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockMovementDtoBuilder();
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

class AssetStockMovementDtoTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECEIPT')
  static const AssetStockMovementDtoTypeEnum RECEIPT =
      _$assetStockMovementDtoTypeEnum_RECEIPT;
  @BuiltValueEnumConst(wireName: r'RETURN')
  static const AssetStockMovementDtoTypeEnum RETURN =
      _$assetStockMovementDtoTypeEnum_RETURN;
  @BuiltValueEnumConst(wireName: r'ISSUE')
  static const AssetStockMovementDtoTypeEnum ISSUE =
      _$assetStockMovementDtoTypeEnum_ISSUE;
  @BuiltValueEnumConst(wireName: r'TRANSFER_IN')
  static const AssetStockMovementDtoTypeEnum TRANSFER_IN =
      _$assetStockMovementDtoTypeEnum_TRANSFER_IN;
  @BuiltValueEnumConst(wireName: r'TRANSFER_OUT')
  static const AssetStockMovementDtoTypeEnum TRANSFER_OUT =
      _$assetStockMovementDtoTypeEnum_TRANSFER_OUT;
  @BuiltValueEnumConst(wireName: r'DISPOSAL')
  static const AssetStockMovementDtoTypeEnum DISPOSAL =
      _$assetStockMovementDtoTypeEnum_DISPOSAL;

  static Serializer<AssetStockMovementDtoTypeEnum> get serializer =>
      _$assetStockMovementDtoTypeEnumSerializer;

  const AssetStockMovementDtoTypeEnum._(String name) : super(name);

  static BuiltSet<AssetStockMovementDtoTypeEnum> get values =>
      _$assetStockMovementDtoTypeEnumValues;
  static AssetStockMovementDtoTypeEnum valueOf(String name) =>
      _$assetStockMovementDtoTypeEnumValueOf(name);
}

class AssetStockMovementDtoBucketEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ON_HAND')
  static const AssetStockMovementDtoBucketEnum ON_HAND =
      _$assetStockMovementDtoBucketEnum_ON_HAND;
  @BuiltValueEnumConst(wireName: r'IN_TRANSIT')
  static const AssetStockMovementDtoBucketEnum IN_TRANSIT =
      _$assetStockMovementDtoBucketEnum_IN_TRANSIT;
  @BuiltValueEnumConst(wireName: r'QUARANTINED')
  static const AssetStockMovementDtoBucketEnum QUARANTINED =
      _$assetStockMovementDtoBucketEnum_QUARANTINED;

  static Serializer<AssetStockMovementDtoBucketEnum> get serializer =>
      _$assetStockMovementDtoBucketEnumSerializer;

  const AssetStockMovementDtoBucketEnum._(String name) : super(name);

  static BuiltSet<AssetStockMovementDtoBucketEnum> get values =>
      _$assetStockMovementDtoBucketEnumValues;
  static AssetStockMovementDtoBucketEnum valueOf(String name) =>
      _$assetStockMovementDtoBucketEnumValueOf(name);
}
