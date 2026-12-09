//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_reservation_dto.g.dart';

/// AssetStockReservationDto
///
/// Properties:
/// * [intentId] - Stable operation id
/// * [action]
/// * [itemId] - Required for HOLD
/// * [quantity] - Required for HOLD
/// * [unit] - Required for HOLD
/// * [reason] - Required for HOLD
/// * [reservationId] - Required for RELEASE and CONSUME
/// * [expectedStateVersion] - state_version the caller observed (RELEASE and CONSUME)
@BuiltValue()
abstract class AssetStockReservationDto
    implements
        Built<AssetStockReservationDto, AssetStockReservationDtoBuilder> {
  /// Stable operation id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'action')
  AssetStockReservationDtoActionEnum get action;
  // enum actionEnum {  HOLD,  RELEASE,  CONSUME,  };

  /// Required for HOLD
  @BuiltValueField(wireName: r'itemId')
  String? get itemId;

  /// Required for HOLD
  @BuiltValueField(wireName: r'quantity')
  String? get quantity;

  /// Required for HOLD
  @BuiltValueField(wireName: r'unit')
  String? get unit;

  /// Required for HOLD
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Required for RELEASE and CONSUME
  @BuiltValueField(wireName: r'reservationId')
  String? get reservationId;

  /// state_version the caller observed (RELEASE and CONSUME)
  @BuiltValueField(wireName: r'expectedStateVersion')
  num? get expectedStateVersion;

  AssetStockReservationDto._();

  factory AssetStockReservationDto([
    void updates(AssetStockReservationDtoBuilder b),
  ]) = _$AssetStockReservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockReservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockReservationDto> get serializer =>
      _$AssetStockReservationDtoSerializer();
}

class _$AssetStockReservationDtoSerializer
    implements PrimitiveSerializer<AssetStockReservationDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockReservationDto,
    _$AssetStockReservationDto,
  ];

  @override
  final String wireName = r'AssetStockReservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockReservationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(AssetStockReservationDtoActionEnum),
    );
    if (object.itemId != null) {
      yield r'itemId';
      yield serializers.serialize(
        object.itemId,
        specifiedType: const FullType(String),
      );
    }
    if (object.quantity != null) {
      yield r'quantity';
      yield serializers.serialize(
        object.quantity,
        specifiedType: const FullType(String),
      );
    }
    if (object.unit != null) {
      yield r'unit';
      yield serializers.serialize(
        object.unit,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.reservationId != null) {
      yield r'reservationId';
      yield serializers.serialize(
        object.reservationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.expectedStateVersion != null) {
      yield r'expectedStateVersion';
      yield serializers.serialize(
        object.expectedStateVersion,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockReservationDto object, {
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
    required AssetStockReservationDtoBuilder result,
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
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockReservationDtoActionEnum,
                    ),
                  )
                  as AssetStockReservationDtoActionEnum;
          result.action = valueDes;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'reservationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        case r'expectedStateVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedStateVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockReservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockReservationDtoBuilder();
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

class AssetStockReservationDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'HOLD')
  static const AssetStockReservationDtoActionEnum HOLD =
      _$assetStockReservationDtoActionEnum_HOLD;
  @BuiltValueEnumConst(wireName: r'RELEASE')
  static const AssetStockReservationDtoActionEnum RELEASE =
      _$assetStockReservationDtoActionEnum_RELEASE;
  @BuiltValueEnumConst(wireName: r'CONSUME')
  static const AssetStockReservationDtoActionEnum CONSUME =
      _$assetStockReservationDtoActionEnum_CONSUME;

  static Serializer<AssetStockReservationDtoActionEnum> get serializer =>
      _$assetStockReservationDtoActionEnumSerializer;

  const AssetStockReservationDtoActionEnum._(String name) : super(name);

  static BuiltSet<AssetStockReservationDtoActionEnum> get values =>
      _$assetStockReservationDtoActionEnumValues;
  static AssetStockReservationDtoActionEnum valueOf(String name) =>
      _$assetStockReservationDtoActionEnumValueOf(name);
}
