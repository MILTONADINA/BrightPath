//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_stock_lot_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_stock_open_variances_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_stock_row_dto.g.dart';

/// AssetJourneyStockRowDto
///
/// Properties:
/// * [itemId]
/// * [unit]
/// * [onHand] - Exact decimal
/// * [inTransit] - Exact decimal
/// * [quarantined] - Exact decimal
/// * [committed] - Exact decimal; reservations held at asOf
/// * [available] - Exact decimal; onHand - committed
/// * [lots]
/// * [openVariances]
@BuiltValue()
abstract class AssetJourneyStockRowDto
    implements Built<AssetJourneyStockRowDto, AssetJourneyStockRowDtoBuilder> {
  @BuiltValueField(wireName: r'itemId')
  String get itemId;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  /// Exact decimal
  @BuiltValueField(wireName: r'onHand')
  String get onHand;

  /// Exact decimal
  @BuiltValueField(wireName: r'inTransit')
  String get inTransit;

  /// Exact decimal
  @BuiltValueField(wireName: r'quarantined')
  String get quarantined;

  /// Exact decimal; reservations held at asOf
  @BuiltValueField(wireName: r'committed')
  String get committed;

  /// Exact decimal; onHand - committed
  @BuiltValueField(wireName: r'available')
  String get available;

  @BuiltValueField(wireName: r'lots')
  BuiltList<AssetJourneyStockLotDto> get lots;

  @BuiltValueField(wireName: r'openVariances')
  AssetJourneyStockOpenVariancesDto get openVariances;

  AssetJourneyStockRowDto._();

  factory AssetJourneyStockRowDto(
          [void updates(AssetJourneyStockRowDtoBuilder b)]) =
      _$AssetJourneyStockRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyStockRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyStockRowDto> get serializer =>
      _$AssetJourneyStockRowDtoSerializer();
}

class _$AssetJourneyStockRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyStockRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyStockRowDto,
    _$AssetJourneyStockRowDto
  ];

  @override
  final String wireName = r'AssetJourneyStockRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyStockRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'itemId';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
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
    yield r'committed';
    yield serializers.serialize(
      object.committed,
      specifiedType: const FullType(String),
    );
    yield r'available';
    yield serializers.serialize(
      object.available,
      specifiedType: const FullType(String),
    );
    yield r'lots';
    yield serializers.serialize(
      object.lots,
      specifiedType:
          const FullType(BuiltList, [FullType(AssetJourneyStockLotDto)]),
    );
    yield r'openVariances';
    yield serializers.serialize(
      object.openVariances,
      specifiedType: const FullType(AssetJourneyStockOpenVariancesDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyStockRowDto object, {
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
    required AssetJourneyStockRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'itemId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.itemId = valueDes;
          break;
        case r'unit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.unit = valueDes;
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
        case r'committed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.committed = valueDes;
          break;
        case r'available':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.available = valueDes;
          break;
        case r'lots':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AssetJourneyStockLotDto)]),
          ) as BuiltList<AssetJourneyStockLotDto>;
          result.lots.replace(valueDes);
          break;
        case r'openVariances':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssetJourneyStockOpenVariancesDto),
          ) as AssetJourneyStockOpenVariancesDto;
          result.openVariances.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyStockRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyStockRowDtoBuilder();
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
