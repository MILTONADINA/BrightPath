//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_stock_lot_dto.g.dart';

/// AssetJourneyStockLotDto
///
/// Properties:
/// * [lot]
/// * [expiry]
/// * [expired] - Expiry date is before the as-of UTC day
/// * [onHand] - Exact decimal
/// * [inTransit] - Exact decimal
/// * [quarantined] - Exact decimal
@BuiltValue()
abstract class AssetJourneyStockLotDto
    implements Built<AssetJourneyStockLotDto, AssetJourneyStockLotDtoBuilder> {
  @BuiltValueField(wireName: r'lot')
  String? get lot;

  @BuiltValueField(wireName: r'expiry')
  Date? get expiry;

  /// Expiry date is before the as-of UTC day
  @BuiltValueField(wireName: r'expired')
  bool get expired;

  /// Exact decimal
  @BuiltValueField(wireName: r'onHand')
  String get onHand;

  /// Exact decimal
  @BuiltValueField(wireName: r'inTransit')
  String get inTransit;

  /// Exact decimal
  @BuiltValueField(wireName: r'quarantined')
  String get quarantined;

  AssetJourneyStockLotDto._();

  factory AssetJourneyStockLotDto(
          [void updates(AssetJourneyStockLotDtoBuilder b)]) =
      _$AssetJourneyStockLotDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyStockLotDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyStockLotDto> get serializer =>
      _$AssetJourneyStockLotDtoSerializer();
}

class _$AssetJourneyStockLotDtoSerializer
    implements PrimitiveSerializer<AssetJourneyStockLotDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyStockLotDto,
    _$AssetJourneyStockLotDto
  ];

  @override
  final String wireName = r'AssetJourneyStockLotDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyStockLotDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'lot';
    yield object.lot == null
        ? null
        : serializers.serialize(
            object.lot,
            specifiedType: const FullType.nullable(String),
          );
    yield r'expiry';
    yield object.expiry == null
        ? null
        : serializers.serialize(
            object.expiry,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'expired';
    yield serializers.serialize(
      object.expired,
      specifiedType: const FullType(bool),
    );
    yield r'onHand';
    yield serializers.serialize(
      object.onHand,
      specifiedType: const FullType(String),
    );
    yield r'inTransit';
    yield serializers.serialize(
      object.inTransit,
      specifiedType: const FullType(String),
    );
    yield r'quarantined';
    yield serializers.serialize(
      object.quarantined,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyStockLotDto object, {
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
    required AssetJourneyStockLotDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'lot':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.lot = valueDes;
          break;
        case r'expiry':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.expiry = valueDes;
          break;
        case r'expired':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.expired = valueDes;
          break;
        case r'onHand':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.onHand = valueDes;
          break;
        case r'inTransit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.inTransit = valueDes;
          break;
        case r'quarantined':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.quarantined = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyStockLotDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyStockLotDtoBuilder();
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
