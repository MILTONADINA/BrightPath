//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_reservation_dto.g.dart';

/// AssetStockModelReservationDto
///
/// Properties:
/// * [id]
/// * [quantity]
/// * [unit]
/// * [state]
/// * [stateVersion]
/// * [reason]
/// * [createdAt]
/// * [resolvedAt]
@BuiltValue()
abstract class AssetStockModelReservationDto
    implements
        Built<
          AssetStockModelReservationDto,
          AssetStockModelReservationDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'state')
  AssetStockModelReservationDtoStateEnum get state;
  // enum stateEnum {  HELD,  RELEASED,  CONSUMED,  };

  @BuiltValueField(wireName: r'state_version')
  num get stateVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  @BuiltValueField(wireName: r'resolved_at')
  String? get resolvedAt;

  AssetStockModelReservationDto._();

  factory AssetStockModelReservationDto([
    void updates(AssetStockModelReservationDtoBuilder b),
  ]) = _$AssetStockModelReservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelReservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelReservationDto> get serializer =>
      _$AssetStockModelReservationDtoSerializer();
}

class _$AssetStockModelReservationDtoSerializer
    implements PrimitiveSerializer<AssetStockModelReservationDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelReservationDto,
    _$AssetStockModelReservationDto,
  ];

  @override
  final String wireName = r'AssetStockModelReservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelReservationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AssetStockModelReservationDtoStateEnum),
    );
    yield r'state_version';
    yield serializers.serialize(
      object.stateVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
    yield r'resolved_at';
    yield object.resolvedAt == null
        ? null
        : serializers.serialize(
            object.resolvedAt,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelReservationDto object, {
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
    required AssetStockModelReservationDtoBuilder result,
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockModelReservationDtoStateEnum,
                    ),
                  )
                  as AssetStockModelReservationDtoStateEnum;
          result.state = valueDes;
          break;
        case r'state_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.stateVersion = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdAt = valueDes;
          break;
        case r'resolved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.resolvedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelReservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelReservationDtoBuilder();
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

class AssetStockModelReservationDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'HELD')
  static const AssetStockModelReservationDtoStateEnum HELD =
      _$assetStockModelReservationDtoStateEnum_HELD;
  @BuiltValueEnumConst(wireName: r'RELEASED')
  static const AssetStockModelReservationDtoStateEnum RELEASED =
      _$assetStockModelReservationDtoStateEnum_RELEASED;
  @BuiltValueEnumConst(wireName: r'CONSUMED')
  static const AssetStockModelReservationDtoStateEnum CONSUMED =
      _$assetStockModelReservationDtoStateEnum_CONSUMED;

  static Serializer<AssetStockModelReservationDtoStateEnum> get serializer =>
      _$assetStockModelReservationDtoStateEnumSerializer;

  const AssetStockModelReservationDtoStateEnum._(String name) : super(name);

  static BuiltSet<AssetStockModelReservationDtoStateEnum> get values =>
      _$assetStockModelReservationDtoStateEnumValues;
  static AssetStockModelReservationDtoStateEnum valueOf(String name) =>
      _$assetStockModelReservationDtoStateEnumValueOf(name);
}
